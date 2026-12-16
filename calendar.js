import {loadGoogle} from './google-drive.js';
import {savedMacCalendar,rememberCalendar,calendarPicker,readWeek} from './mac-calendar.js';
let macId=savedMacCalendar(), macDays=new Map(), generation=0, refreshing=false;
const STORE='athens.calendar.v1',OAUTH='athens.google.clientId',LEGACY_OAUTH='athens.calendar.google.clientId',SCOPE='https://www.googleapis.com/auth/calendar.events';
const savedClientId=()=>localStorage.getItem(OAUTH)||localStorage.getItem(LEGACY_OAUTH)||'';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0'),isoDate=date=>`${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`;
function monday(date){const d=new Date(date);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d;}
function load(){try{const value=JSON.parse(localStorage.getItem(STORE));if(value&&Array.isArray(value.events))return value;}catch{}return {events:[],tasks:[]};}
let state=load(),week=monday(new Date()),host=null,getTasks=()=>[],oauthToken=null,tokenExpiry=0;
state.scheduledTaskIds=state.scheduledTaskIds||[];
function persist(){localStorage.setItem(STORE,JSON.stringify(state));}
const weekDays=()=>Array.from({length:7},(_,i)=>{const d=new Date(week);d.setDate(d.getDate()+i);return d;});
const clock=(minutes)=>`${pad(Math.floor(minutes/60))}:${pad(minutes%60)}`;
const dateRange=()=>{const days=weekDays();return `${days[0].toLocaleDateString('en-US',{month:'long',day:'numeric'})} – ${days[6].toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})}`;};
function taskItems(){return [...state.tasks.map(t=>({...t,pageTitle:'My tasks'})),...getTasks().filter(t=>t.state!=='DONE'&&t.state!=='CANCELED')].filter(t=>!state.scheduledTaskIds.includes(t.id));}
function calendarButtons(){
  if(macId || oauthToken && Date.now()<tokenExpiry){
    return `<button data-cal="sync" title="Refresh the visible week" ${refreshing?'disabled':''}>${refreshing?'Refreshing…':'Refresh'}</button>
      <button data-cal="manage" title="Manage calendar connection">${macId?'Mac calendar':'Google Calendar'} ▾</button>`;
  }
  return '<button data-cal="sync">Connect Google Calendar</button>';
}

function grid(days,today){
  const startHour=macId?0:7, count=macId?24:14;
  const hours=Array.from({length:count},(_,i)=>startHour+i);
  const labels=days.map(d=>{
    const allDay=(macDays.get(+d)||[]).filter(e=>e.allDay);
    return `<div class="cal-day-head${isoDate(d)===today?' is-today':''}"><small>${d.toLocaleDateString('en-US',{weekday:'short'})}</small><strong>${d.getDate()}</strong>
      ${allDay.map(e=>macCard(e,true)).join('')}</div>`;
  }).join('');
  const columns=days.map(d=>{
    const local=state.events.filter(e=>e.date===isoDate(d)).map(e=>{
      const from=Number(e.time?.slice(0,2)||9)*60+Number(e.time?.slice(3,5)||0);
      return {...e,from,to:from+Number(e.duration||60)};
    });
    const remote=(macDays.get(+d)||[]).filter(e=>!e.allDay);
    const events=[...local,...remote].sort((a,b)=>a.from-b.from);
    // Share the column between overlapping local and connected events.
    let lanes=[], group=[];
    for(const event of events){
      const top=(event.from-startHour*60)*.8;
      const height=Math.max(24,Math.min((event.to-event.from)*.8,48*count-top));
      if(lanes.every(end=>end<=top)){lanes=[];group=[];}
      const free=lanes.findIndex(end=>end<=top);
      event.lane=free<0?lanes.length:free;
      lanes[event.lane]=top+height;
      event.box=`top:${top}px;height:${height}px`;
      group.push(event);
      for(const member of group)member.width=100/lanes.length;
    }
    return `<div class="cal-day-column${isoDate(d)===today?' is-today':''}" data-date="${isoDate(d)}" tabindex="0" aria-label="Schedule on ${d.toLocaleDateString('en-US',{dateStyle:'full'})}">
      ${hours.map(hour=>`<div class="cal-hour-line" data-hour="${hour}"></div>`).join('')}
      ${events.map(e=>{
        const style=`${e.box};left:calc(${e.lane*e.width}% + 2px);width:calc(${e.width}% - 4px)`;
        if(!e.id)return macCard(e,false,style);
        return `<article class="cal-event${e.taskId?' is-task':''}" data-event="${esc(e.id)}" style="${style}" title="${esc(e.title)} · ${esc(e.time)} (${e.duration} min)"><strong>${esc(e.title)}</strong><small>${esc(e.time)} · ${e.duration}m${e.attendees?.length?` · ${esc(e.attendees.join(', '))}`:''}</small><button class="cal-resize" data-resize="${esc(e.id)}" aria-label="Resize ${esc(e.title)}"></button></article>`;
      }).join('')}</div>`;
  }).join('');
  const times=hours.map(hour=>`<div class="cal-hour-label">${hour%12||12} ${hour<12?'AM':'PM'}</div>`).join('');
  return `<div class="cal-grid-head"><div></div>${labels}</div><div class="cal-grid-body" style="--cal-height:${count*48}px"><div class="cal-hours">${times}</div>${columns}</div>`;
}
function macCard(e,allDay,style=''){
  const time=allDay?'All day':clock(e.from)+' – '+clock(e.to);
  return `<button class="${allDay?'cal-allday':'cal-event'} cal-remote" style="${style}" data-cal="details" data-title="${esc(e.title)}" data-time="${time}" title="${esc(e.title)} · ${time}"><strong>${esc(e.title)}</strong>${allDay?'':'<small>'+time+'</small>'}</button>`;
}
function render(){if(!host)return;const days=weekDays(),tasks=taskItems(),today=isoDate(new Date());
 const previous=host.querySelector('.cal-grid[data-mac]')?.parentElement.scrollTop;
 host.innerHTML=`<section class="calendar-app"><div class="cal-toolbar"><div class="cal-title"><h1>Calendar</h1></div><div class="cal-nav"><button data-cal="previous" aria-label="Previous week">‹</button><button data-cal="today">Today</button><button data-cal="next" aria-label="Next week">›</button><strong>${dateRange()}</strong></div><div class="cal-actions"><div class="cal-connection">${calendarButtons()}</div><button class="cal-primary" data-cal="add">+ Create</button></div></div><div class="cal-layout"><section class="cal-schedule"><div class="cal-scroll"><div class="cal-grid" ${macId?'data-mac':''}>${grid(days,today)}</div></div></section><aside class="cal-tasks"><div class="cal-task-heading"><div><span>TO DOS</span><strong>${tasks.length}</strong></div><button data-cal="add-task" aria-label="Add a task">＋</button></div><form class="cal-task-form"><input name="task" placeholder="Add a task" aria-label="Add a task" required><button>Add</button></form><div class="cal-task-list">${tasks.length?tasks.map(t=>`<div class="cal-task" data-task="${esc(t.id)}"><span class="cal-task-grip">⠿</span><span><strong>${esc(t.title)}</strong><small>${esc(t.pageTitle)}</small></span></div>`).join(''):'<p class="cal-empty">Open Athens tasks appear here.</p>'}</div></aside></div></section>`;
 if(macId)host.querySelector('.cal-scroll').scrollTop=previous??7*48;
}
function dialog(event=null,slot=null){host.querySelector('.cal-dialog')?.remove();const now=new Date(),date=event?.date||slot?.date||isoDate(now),time=event?.time||slot?.time||`${pad(Math.max(7,Math.min(20,now.getHours())))}:00`;
 const d=document.createElement('dialog');d.className='cal-dialog';d.innerHTML=`<form method="dialog" class="cal-event-form"><div class="cal-dialog-title"><div><span>${event?'EDIT SESSION':'NEW SESSION'}</span><h2>${event?'Edit event':'Schedule an event'}</h2></div><button formnovalidate value="cancel" aria-label="Close">×</button></div><label>Title<input name="title" value="${esc(event?.title||'')}" placeholder="What are you planning?" required autofocus></label><div class="cal-form-row"><label>Date<input name="date" type="date" value="${date}" required></label><label>Start<input name="time" type="time" value="${time}" required></label><label>Length<select name="duration">${[15,30,45,60,90,120,180,240].map(n=>`<option value="${n}" ${(event?.duration||60)===n?'selected':''}>${n>=60?`${n/60} hr${n>60?'s':''}`:`${n} min`}</option>`).join('')}</select></label></div><label>People<input name="attendees" list="cal-people" value="${esc((event?.attendees||[]).join(', '))}" placeholder="Type names, separated by commas"><datalist id="cal-people">${[...new Set(state.events.flatMap(e=>e.attendees||[]))].map(name=>`<option value="${esc(name)}">`).join('')}</datalist><small>${oauthToken?'Email addresses will receive Google Calendar invitations.':'Saved in Athens only. No invitations will be sent.'}</small></label><label>Notes<textarea name="notes" rows="3" placeholder="Add a note">${esc(event?.notes||'')}</textarea></label><div class="cal-form-actions">${event?'<button type="button" data-cal="delete" class="cal-delete">Delete event</button>':''}<button formnovalidate value="cancel">Cancel</button><button value="save" class="cal-primary">Save event</button></div></form>`;
 d.querySelector('form').addEventListener('submit',e=>{if(e.submitter?.value!=='save')return;e.preventDefault();const f=new FormData(e.currentTarget),value={...(event||{}),id:event?.id||crypto.randomUUID(),title:String(f.get('title')).trim(),date:String(f.get('date')),time:String(f.get('time')),duration:Number(f.get('duration')),attendees:String(f.get('attendees')).split(',').map(x=>x.trim()).filter(Boolean),notes:String(f.get('notes')||'')};const index=state.events.findIndex(x=>x.id===value.id);if(index<0)state.events.push(value);else state.events[index]=value;persist();if(oauthToken)void syncEvent(value);d.close();render();});
 d.addEventListener('click',e=>{if(e.target===d)d.close();if(e.target.closest('[data-cal="delete"]')){e.preventDefault();state.events=state.events.filter(x=>x.id!==event.id);if(event.taskId)state.scheduledTaskIds=state.scheduledTaskIds.filter(id=>id!==event.taskId);persist();if(oauthToken&&event.googleId)void googleDelete(event.googleId);d.close();render();}});host.append(d);d.showModal();d.querySelector('[name=title]').focus();
}
function localEventAt(date,minutes,task){const snapped=Math.round(minutes/15)*15;return {id:crypto.randomUUID(),title:task?.title||'',date,time:clock(clampMinutes(snapped)),duration:60,attendees:[],notes:'',...(task?{taskId:task.id,pageId:task.pageId,blockId:task.blockId}:{})};}
let gesture=null;
const clampMinutes=n=>Math.max(macId?0:420,Math.min(macId?1425:1259,n));
function minuteAt(column,clientY,offset=0){const rect=column.getBoundingClientRect();return clampMinutes(Math.round(((macId?0:420)+(clientY-offset-rect.top)/.8)/15)*15);}
function startGesture(e){
 if(e.target.closest('.cal-remote'))return;
 const handle=e.target.closest('.cal-resize');
 if(handle){const event=state.events.find(x=>x.id===handle.dataset.resize);if(!event)return;e.preventDefault();e.stopPropagation();gesture={kind:'resize',id:event.id,y:e.clientY,duration:event.duration};return;}
 const eventCard=e.target.closest('.cal-event'),taskCard=e.target.closest('.cal-task');if(!eventCard&&!taskCard)return;
 const card=eventCard||taskCard;gesture={kind:eventCard?'event':'task',id:eventCard?.dataset.event||taskCard.dataset.task,x:e.clientX,y:e.clientY,offsetY:eventCard?e.clientY-card.getBoundingClientRect().top:0,moved:false,drop:null};
}
function moveGesture(e){if(!gesture||!host)return;
 if(gesture.kind==='resize'){const event=state.events.find(x=>x.id===gesture.id);if(!event)return;event.duration=Math.max(15,Math.min(720,Math.round((gesture.duration+(e.clientY-gesture.y)/.8)/15)*15));const card=host.querySelector(`[data-event="${CSS.escape(event.id)}"]`);if(card)card.style.height=`${Math.max(24,event.duration*.8)}px`;return;}
 if(!gesture.moved&&Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<5)return;
 gesture.moved=true;host.classList.add('cal-dragging');
 const column=document.elementFromPoint(e.clientX,e.clientY)?.closest('.cal-day-column');
 host.querySelector('.drop-active')?.classList.remove('drop-active');gesture.drop=column;
 if(column)column.classList.add('drop-active');
}
function endGesture(e){if(!gesture)return;const current=gesture;gesture=null;if(!host)return;host.classList.remove('cal-dragging');host.querySelector('.drop-active')?.classList.remove('drop-active');
 if(current.kind==='resize'){const event=state.events.find(x=>x.id===current.id);if(event){persist();if(oauthToken&&event.googleId)void syncEvent(event);render();}return;}
 if(!current.moved||!current.drop)return;
 const date=current.drop.dataset.date,minutes=minuteAt(current.drop,e.clientY,current.kind==='event'?current.offsetY:0);
 if(current.kind==='event'){const event=state.events.find(x=>x.id===current.id);if(!event)return;event.date=date;event.time=clock(minutes);persist();if(oauthToken&&event.googleId)void syncEvent(event);}
 else{const task=taskItems().find(x=>x.id===current.id);if(!task)return;state.events.push(localEventAt(date,minutes,task));state.scheduledTaskIds.push(task.id);persist();}
 render();
}
function action(e){const button=e.target.closest('[data-cal]');if(!button)return;const key=button.dataset.cal;
 if(key==='previous'||key==='next'){week.setDate(week.getDate()+(key==='next'?7:-7));changeWeek();}
 if(key==='today'){week=monday(new Date());changeWeek();}
 if(key==='add')dialog();
 if(key==='sync')void connectOrRefresh();
 if(key==='manage')manageConnection();
 if(key==='details')connectionDialog(button.dataset.title,`<p>${esc(button.dataset.time)} · Read only</p><a target="_blank" rel="noopener noreferrer" href="https://calendar.google.com/">Open Google Calendar ↗</a>`);
 if(key==='add-task'){host.querySelector('.cal-task-form input')?.focus();}
}
let config;
async function settings(){
  if(!config)config=await fetch('/api/calendar/config').then(r=>r.json()).catch(()=>({mac:false}));
  return config;
}
function connectionDialog(title,body){
  host.querySelector('.cal-dialog')?.remove();
  const d=document.createElement('dialog');
  d.className='cal-dialog cal-connect';
  d.innerHTML=`<div class="cal-event-form"><div class="cal-dialog-title"><div><span>CALENDAR</span><h2>${esc(title)}</h2></div><button aria-label="Close">×</button></div>${body}</div>`;
  d.querySelector('[aria-label="Close"]').onclick=()=>d.close();
  d.onkeydown=e=>e.stopPropagation();
  d.onclose=()=>d.remove();
  host.append(d);
  d.showModal();
  return d;
}
function disconnect(){
  generation++;
  macDays.clear();
  macId='';
  rememberCalendar('');
  oauthToken=null;
  tokenExpiry=0;
  refreshing=false;
  render();
}
function manageConnection(){
  const d=connectionDialog(macId?'Calendar on this Mac':'Google Calendar',`
    <p>${macId?'Athens reads events from your selected calendar. Add or edit Google events in Google Calendar. Disconnecting forgets your selection in this browser.':'Connected to your primary calendar for this session. Disconnecting ends this session. Previously imported events stay in Athens.'}</p>
    <div class="cal-form-actions"><button class="cal-delete" data-disconnect>Disconnect</button>${macId?'<button class="cal-primary" data-switch>Change calendar</button>':''}</div>`);
  d.querySelector('[data-disconnect]').onclick=disconnect;
  if(macId)d.querySelector('[data-switch]').onclick=()=>showSetup(true);
}
function showSetup(mac){
  const clientId=config?.clientId||savedClientId();
  const google=`<form class="cal-google">
    ${clientId?'':`<p>Direct sign-in requires a <a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noopener noreferrer">Google web client</a> with the Calendar API enabled. Add <code>${esc(location.origin)}</code> to its authorized JavaScript origins and enable the <code>calendar.events</code> scope.</p>`}
    <label ${clientId?'hidden':''}>Google OAuth client ID<input name="client" value="${esc(clientId)}" placeholder="…apps.googleusercontent.com" required></label>
    <p>View and edit your primary Google calendar for this session.</p>
    <div class="cal-form-actions"><button class="cal-primary">Continue with Google</button></div></form>`;
  const d=connectionDialog('Connect Google Calendar',mac?
    `<section class="cal-mac"></section><details><summary>Advanced · Direct Google sign-in</summary>${google}</details>`:google);
  if(mac)calendarPicker(d,id=>{
    disconnect();
    rememberCalendar(id);
    macId=id;
    render();
    refreshMac();
  });
  d.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    const input=e.target.elements.client;
    const id=input.value.trim();
    if(!/^[\w-]+\.apps\.googleusercontent\.com$/.test(id)){
      input.parentElement.hidden=false;
      input.setCustomValidity('Enter a valid Google web client ID.');
      input.reportValidity();
      input.oninput=()=>input.setCustomValidity('');
      return;
    }
    if(!config?.clientId)localStorage.setItem(OAUTH,id);
    d.close();
    connectGoogle(id);
  };
}
async function connectGoogle(clientId){
  try{
    await loadGoogle();
    google.accounts.oauth2.initTokenClient({
      client_id:clientId, scope:SCOPE, include_granted_scopes:false,
      error_callback:()=>toast('Google sign-in closed or blocked. Allow pop-ups and try again.'),
      callback:response=>{
        if(response.error||!response.access_token||!response.scope?.split(' ').includes(SCOPE)){
          toast('Google Calendar access was not granted.');return;
        }
        disconnect();
        oauthToken=response.access_token;
        tokenExpiry=Date.now()+Number(response.expires_in||3600)*1000;
        render();
        void syncVisibleWeek();
      }
    }).requestAccessToken({prompt:'select_account'});
  }catch(error){toast(error.message||'Google Calendar could not connect.');}
}
function updateControls(){
  const controls=host?.querySelector('.cal-connection');
  if(controls)controls.innerHTML=calendarButtons();
}
async function refreshMac(){
  const request=++generation;
  refreshing=true;
  updateControls();
  try{
    const days=await readWeek(macId,weekDays());
    if(request!==generation)return;
    macDays=days;
    const schedule=host?.querySelector('.cal-grid');
    if(schedule)schedule.innerHTML=grid(weekDays(),isoDate(new Date()));
  }catch(error){
    if(request===generation)toast(error.message);
  }finally{
    if(request===generation){refreshing=false;updateControls();}
  }
}
function changeWeek(){
  macDays.clear();
  render();
  if(macId)void refreshMac();
  else if(oauthToken&&Date.now()<tokenExpiry)void syncVisibleWeek();
}
async function connectOrRefresh(){
  if(macId)return refreshMac();
  if(oauthToken&&Date.now()<tokenExpiry)return syncVisibleWeek();
  const {mac,clientId}=await settings();
  if(!host?.isConnected)return;
  if(!mac && (clientId||savedClientId()))return connectGoogle(clientId||savedClientId());
  showSetup(mac);
}

async function gcal(path,options={}){if(!oauthToken||Date.now()>=tokenExpiry)throw Error('Google session expired. Connect again.');const response=await fetch(`https://www.googleapis.com/calendar/v3/${path}`,{...options,headers:{Authorization:`Bearer ${oauthToken}`,'Content-Type':'application/json',...(options.headers||{})}});if(response.status===401){oauthToken=null;throw Error('Google session expired. Connect again.');}if(!response.ok)throw Error(`Google Calendar request failed (${response.status}).`);return response.status===204?null:response.json();}
function eventDateTime(event,kind){const value=event[kind]?.dateTime;if(value){const d=new Date(value);return {date:isoDate(d),time:`${pad(d.getHours())}:${pad(d.getMinutes())}`};}return {date:event[kind]?.date||'',time:'09:00'};}
async function syncVisibleWeek(){try{const days=weekDays(),timeMin=new Date(days[0]).toISOString(),end=new Date(days[6]);end.setDate(end.getDate()+1);const result=await gcal(`calendars/primary/events?${new URLSearchParams({timeMin,timeMax:end.toISOString(),singleEvents:'true',orderBy:'startTime',maxResults:'250'})}`);for(const remote of result.items||[]){if(remote.status==='cancelled')continue;const start=eventDateTime(remote,'start'),finish=eventDateTime(remote,'end'),duration=Math.max(15,Math.round((new Date(remote.end?.dateTime||`${finish.date}T00:00:00`)-new Date(remote.start?.dateTime||`${start.date}T00:00:00`))/60000)||60),existing=state.events.find(x=>x.googleId===remote.id);const ev={id:existing?.id||crypto.randomUUID(),googleId:remote.id,title:remote.summary||'(No title)',date:start.date,time:start.time,duration,attendees:(remote.attendees||[]).map(x=>x.email||x.displayName).filter(Boolean),notes:remote.description||''};if(existing)Object.assign(existing,ev);else state.events.push(ev);}persist();render();}catch(error){toast(error.message);}}
function googlePayload(event){const start=new Date(`${event.date}T${event.time||'09:00'}:00`),end=new Date(start.getTime()+Number(event.duration||60)*60000);return {summary:event.title,description:event.notes||'',start:{dateTime:start.toISOString()},end:{dateTime:end.toISOString()},attendees:(event.attendees||[]).filter(x=>x.includes('@')).map(email=>({email}))};}
async function syncEvent(event){try{const payload=googlePayload(event);if(event.googleId)await gcal(`calendars/primary/events/${encodeURIComponent(event.googleId)}?sendUpdates=all`,{method:'PATCH',body:JSON.stringify(payload)});else{const created=await gcal('calendars/primary/events?sendUpdates=all',{method:'POST',body:JSON.stringify(payload)});event.googleId=created.id;persist();}}catch(error){toast(error.message);}}
async function googleDelete(id){try{await gcal(`calendars/primary/events/${encodeURIComponent(id)}?sendUpdates=all`,{method:'DELETE'});}catch(error){toast(error.message);}}
function toast(message){host?.querySelector('.cal-toast')?.remove();const el=document.createElement('div');el.className='cal-toast';el.textContent=message;host?.append(el);setTimeout(()=>el.remove(),4500);}
export function calendarHTML(tasks){getTasks=tasks;return '<div class="calendar-mount"></div>';}
export function mountCalendar(app){host=app.querySelector('.calendar-mount');if(!host)return;render();void settings();if(macId)void refreshMac();if(app.dataset.calendarBound)return;app.dataset.calendarBound='true';app.addEventListener('click',e=>{const card=e.target.closest('.calendar-mount [data-event]');if(card&&!e.target.closest('[data-resize]')){dialog(state.events.find(x=>x.id===card.dataset.event));return;}const column=e.target.closest('.calendar-mount .cal-day-column');if(column&&!e.target.closest('.cal-event')){dialog(null,{date:column.dataset.date,time:clock(minuteAt(column,e.clientY))});return;}if(e.target.closest('.calendar-mount'))action(e);});app.addEventListener('submit',e=>{if(!e.target.matches('.cal-task-form'))return;e.preventDefault();const input=e.target.elements.task,title=input.value.trim();if(!title)return;state.tasks.push({id:crypto.randomUUID(),title,createdAt:new Date().toISOString()});persist();render();});app.addEventListener('pointerdown',e=>{if(e.target.closest('.calendar-mount'))startGesture(e);});document.addEventListener('pointermove',moveGesture);document.addEventListener('pointerup',endGesture);}
