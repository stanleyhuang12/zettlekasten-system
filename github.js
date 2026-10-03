import {pageHash,PAGE_LIMIT,defaultNoteSelection,prepareNote,noteBatches,noteStatus} from './github-format.js';
export function createGitHubClient(fetcher=fetch){
  async function request(action,data){
    let response;
    try{response=await fetcher('/api/github/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-Athens-GitHub':'1'},body:JSON.stringify(data||{}),signal:AbortSignal.timeout(150000)});}catch{throw Error('Cannot reach the local Athens server. Restart it with npm start and try again.');}
    let result;try{result=await response.json();}catch{throw Error('The Athens server needs restarting. Restart it with npm start, then refresh this page.');}
    if(!response.ok)throw Error(result.error||'GitHub connection failed.');
    return result;
  }
  return {connect:()=>request('connect'),disconnect:()=>request('disconnect'),async push(data,onProgress=()=>{}){
    const pages=data.pages;
    if(!pages?.length)throw Error('Select at least one note to push.');
    const items=[];
    for(const page of pages){if(new TextEncoder().encode(JSON.stringify(page)+'\n').length>PAGE_LIMIT)throw Error(`“${page.title}” exceeds the 16 MB per-note limit. Split it into smaller pages.`);items.push({id:page.id,hash:await pageHash(page)});}
    onProgress('Checking which selected notes changed…');
    const plan=await request('plan',items),needed=new Set(plan.needed);let uploaded=0;
    const batches=noteBatches(pages.filter(page=>needed.has(page.id)));
    for(const batch of batches){onProgress(`Uploading batch ${++uploaded} of ${batches.length} (${needed.size} changed notes)…`);await request('upload',{transaction:plan.transaction,pages:batch});}
    onProgress('Finishing GitHub push…');return request('finish',{transaction:plan.transaction});
  }};
}
const client=createGitHubClient();
let connected=null,lastPush=null;
export function openGitHub(getData,onState=()=>{}){
  if(document.querySelector('.github-overlay'))return;
  const previousFocus=document.activeElement;previousFocus?.blur();
  const overlay=document.createElement('div');overlay.className='modal-backdrop github-overlay';
  overlay.innerHTML=`<section class="github-dialog" role="dialog" aria-modal="true" aria-labelledby="github-title"><div class="github-heading"><h2 id="github-title">GitHub backup</h2><button type="button" class="github-close" aria-label="Close GitHub settings">×</button></div><form id="github-form"><p class="github-destination">stanleyhuang12/personal-digital-notes · main</p><p class="github-help">Uses this computer’s existing Git login. No personal access token to paste. Athens is locked to this repository and branch.</p><p class="github-help">Connecting checks repository access without uploading notes.</p><button class="github-primary" type="submit">Connect repository</button></form><div class="github-connected" hidden><div class="github-destination"></div><p class="github-snapshot"></p><p class="github-help">Edited notes are selected automatically. Unchanged notes are skipped. New notes are optional: select them for their first backup. Updates are sent in batches and published in one commit. Demo pages are excluded by default. Starter daily-note text is omitted. Unchecked notes already on GitHub are retained. Attachments and app code are not uploaded.</p><div class="github-note-tools"><button id="github-own">Select edited notes</button><button id="github-new">Include new notes</button><button id="github-none">Clear selection</button></div><div class="github-notes" aria-label="Notes to back up"></div><div class="github-actions"><button class="github-primary" id="github-push">Push notes</button><button id="github-disconnect">Disconnect</button></div></div><p class="github-status" role="status" aria-live="polite"></p></section>`;
  document.body.append(overlay);
  const form=overlay.querySelector('form'),status=overlay.querySelector('.github-status'),pushButton=overlay.querySelector('#github-push');let pending=false;
  const pages=structuredClone(getData().pages).map(prepareNote);
  const choices=new Map(pages.map(p=>[p.id,false])),hashes=new Map(),states=new Map();
  async function compare(){
    for(const page of pages){const hash=await pageHash(page);hashes.set(page.id,hash);const state=noteStatus(hash,connected?.hashes?.[page.id]);states.set(page.id,state);choices.set(page.id,state==='edited'&&defaultNoteSelection(page));}
    drawNotes();
  }
  function drawNotes(){const list=overlay.querySelector('.github-notes');list.replaceChildren();for(const page of pages){if(states.get(page.id)==='unchanged')continue;const label=document.createElement('label'),input=document.createElement('input'),text=document.createElement('span');input.type='checkbox';input.checked=choices.get(page.id);input.disabled=pending;text.textContent=page.title+' · '+(states.get(page.id)==='edited'?'Edited':'New — never backed up');input.onchange=()=>{choices.set(page.id,input.checked);summary();};label.append(input,text);list.append(label);}summary();}
  function summary(){const count=[...choices.values()].filter(Boolean).length;overlay.querySelector('.github-snapshot').textContent=`${count} selected · ${[...states.values()].filter(s=>s==='edited').length} edited · ${[...states.values()].filter(s=>s==='new').length} new · ${[...states.values()].filter(s=>s==='unchanged').length} unchanged (skipped)`;pushButton.disabled=pending||!count;}
  overlay.querySelector('#github-own').onclick=()=>{for(const p of pages)choices.set(p.id,states.get(p.id)==='edited'&&defaultNoteSelection(p));drawNotes();};
  overlay.querySelector('#github-new').onclick=()=>{for(const p of pages)if(states.get(p.id)==='new'&&defaultNoteSelection(p))choices.set(p.id,true);drawNotes();};
  overlay.querySelector('#github-none').onclick=()=>{for(const p of pages)choices.set(p.id,false);drawNotes();};

  function show(){form.hidden=!!connected;overlay.querySelector('.github-connected').hidden=!connected;if(connected){overlay.querySelector('.github-connected .github-destination').textContent=`${connected.repository} · ${connected.branch} · Uses this computer’s Git login`;summary();}if(lastPush){status.replaceChildren(document.createTextNode('Notes pushed. '));const link=document.createElement('a');link.href=lastPush;link.target='_blank';link.rel='noopener noreferrer';link.textContent='View commit ↗';status.append(link);}}
  function setBusy(value){pending=value;overlay.querySelectorAll('button').forEach(b=>b.disabled=value);overlay.querySelectorAll('input').forEach(input=>input.disabled=value);summary();}
  function close(){if(pending)return;overlay.remove();previousFocus?.focus();}
  overlay.querySelector('.github-close').onclick=close;
  overlay.onclick=e=>{if(e.target===overlay)close();};
  overlay.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close();}if(e.key==='Tab'){const controls=[...overlay.querySelectorAll('button:not(:disabled),input:not(:disabled),a[href]')].filter(el=>el.getClientRects().length);if(!controls.length){e.preventDefault();return;}const index=controls.indexOf(document.activeElement);if((e.shiftKey&&index<=0)||(!e.shiftKey&&index===controls.length-1)){e.preventDefault();controls[e.shiftKey?controls.length-1:0].focus();}}};
  form.onsubmit=async e=>{e.preventDefault();setBusy(true);status.textContent='Checking repository and Git login…';try{connected=await client.connect();await compare();lastPush=null;status.textContent='Connected. Ready to push.';show();onState(true);}catch(error){status.textContent=error.message;}finally{setBusy(false);if(connected)pushButton.focus();}};
  pushButton.onclick=async()=>{setBusy(true);status.textContent='Pushing notes…';try{const selected=pages.filter(p=>choices.get(p.id));const result=await client.push({version:1,pages:selected},message=>{status.textContent=message;});lastPush=result.url;connected.exists=true;connected.hashes??={};for(const p of selected)connected.hashes[p.id]=hashes.get(p.id);await compare();show();if(result.unchanged)status.textContent='Selected notes are already up to date. Nothing uploaded.';}catch(error){status.textContent=error.message;}finally{setBusy(false);}};
  overlay.querySelector('#github-disconnect').onclick=async()=>{setBusy(true);try{await client.disconnect();connected=null;lastPush=null;status.textContent='Disconnected.';show();onState(false);}catch(error){status.textContent=error.message;}finally{setBusy(false);form.querySelector('button').focus();}};
  drawNotes();show();if(connected){setBusy(true);compare().catch(error=>{status.textContent=error.message;}).finally(()=>setBusy(false));}(connected?pushButton:form.querySelector('button')).focus();
}
