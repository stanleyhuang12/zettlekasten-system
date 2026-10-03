import {createLearningEditor} from './learning.bundle.js';
import {runExercise} from './learning-runner.js';
import {EXAMPLE_LESSON,validateLesson} from './learning-model.js';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let active=null;
export function toggleLearning({pageId,pageTitle,read,write}){
  if(active){active.close();return;}
  const saved=read();
  let state=saved&&saved.version===1?structuredClone(saved):{version:1,goal:'',experience:'some',sessions:[],selected:null};
  state.sessions??=[];
  let editor=null,runner=null,request=null,disposed=false,tab='code';
  let session=state.sessions.find(s=>s.id===state.selected)||state.sessions.at(-1)||null;
  const returnFocus=document.activeElement,dialog=document.createElement('dialog');
  dialog.className='learn-dialog';dialog.setAttribute('aria-label','Interactive code learning');
  const persist=()=>{try{write(structuredClone(state));const label=dialog.querySelector('[data-save]');if(label)label.textContent='Saved with this page';}catch{const label=dialog.querySelector('[data-save]');if(label)label.textContent='Could not save. Download your code before leaving.';}};
  function close(){request?.abort();runner?.cancel();editor?.destroy();disposed=true;dialog.close();dialog.remove();active=null;if(returnFocus?.isConnected)returnFocus.focus();}
  active={close};
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  // Keep app-wide note shortcuts from stealing editor undo/search/selection.
  dialog.addEventListener('keydown',e=>{if(e.key!=='Escape')e.stopPropagation();if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();execute('run');}});
  function render(){
    editor?.destroy();editor=null;
    dialog.innerHTML=`<header class="learn-header"><div><span class="learn-mark">⌘</span><div><strong>Code studio</strong><small>${esc(pageTitle)}</small></div></div><div><span class="learn-mode">● Learning mode</span><button data-close aria-label="Return to notes">Back to notes ↗</button></div></header>
      <div class="learn-layout"><aside class="learn-brief"><div class="learn-eyebrow">YOUR PRACTICE SPACE</div><h2>${session?esc(session.lesson.title):'Make it click.'}</h2><p class="learn-intro">${session?'You own the implementation. Take it one step at a time.':'Choose something you want to understand. Get a starting point, then build it yourself.'}</p>
      <div class="learn-connection" role="status">Checking Codex…</div>
      ${state.sessions.length?`<label class="learn-label">Exercise<select data-session>${state.sessions.map(s=>`<option value="${esc(s.id)}" ${s.id===session?.id?'selected':''}>${esc(s.lesson.title)}</option>`).join('')}</select></label><button class="learn-text-button" data-new>+ New exercise</button>`:''}
      ${session?`<div class="learn-contract"><h3>The task</h3><p>${esc(session.lesson.brief)}</p><h3>What you’ll practice</h3><ul>${session.lesson.goals.map(g=>`<li>${esc(g)}</li>`).join('')}</ul></div>
      <details class="learn-reference"><summary>Syntax & documentation</summary><p>Look up the language without revealing your solution.</p>${session.lesson.references.map(r=>`<a href="${esc(/^https:\/\//.test(r.url)?r.url:'#')}" target="_blank" rel="noopener noreferrer">${esc(r.label)} ↗</a>`).join('')}<a href="https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide" target="_blank" rel="noopener noreferrer">JavaScript guide ↗</a><p>Use “Explain a concept” for an unrelated example.</p></details>`:
      `<form data-setup><label class="learn-label">What do you want to learn?<textarea data-goal placeholder="e.g. Search a list while learning array methods" required minlength="5" maxlength="2000">${esc(state.goal)}</textarea></label><label class="learn-label">Your experience<select data-experience><option value="new">I’m new to JavaScript</option><option value="some" ${state.experience==='some'?'selected':''}>I know the basics</option><option value="comfortable" ${state.experience==='comfortable'?'selected':''}>Comfortable; learning something new</option></select></label><button class="learn-primary" data-generate type="submit">Create my scaffold <span>↗</span></button><p class="learn-note">Uses your Codex subscription. No API key.</p></form><div class="learn-starter"><span>Want to try the workspace first?</span><button data-example>Start a reading-list exercise →</button><small>Ready-made · no AI request</small></div>`}
      <p class="learn-note learn-runtime">JavaScript · local runner<br>Functions and data. No packages, DOM, or network.</p></aside>
      <section class="learn-work"><div class="learn-filebar"><div><button data-tab="code" class="${tab==='code'?'selected':''}">exercise.js</button><button data-tab="tests" class="${tab==='tests'?'selected':''}" ${session?'':'disabled'}>Checks <span>${session?.lesson.tests.length||0}</span></button></div><span data-save>Saved with this page</span></div>
      <div class="learn-editor-wrap" ${tab==='code'?'':'hidden'}>${session?'<div data-code></div>':`<div class="learn-empty"><span>{ }</span><h3>A little structure.<br>A lot of your own thinking.</h3><p>Your scaffold will appear here.<br>The interesting parts are yours to write.</p><div><span>01 &nbsp; Write</span><span>02 &nbsp; Run</span><span>03 &nbsp; Reflect</span></div></div>`}</div>
      <div class="learn-tests" ${tab==='tests'?'':'hidden'}>${session?session.lesson.tests.map(t=>`<article><strong>${esc(t.name)}</strong><code>${esc(t.expression)}</code><small>Expected</small><code>${esc(t.expected)}</code></article>`).join(''):''}</div>
      <div class="learn-toolbar"><div><button data-execute="compile" ${session?'':'disabled'}>Compile</button><button class="learn-primary" data-execute="run" ${session?'':'disabled'}>▷ Run</button><button data-execute="check" ${session?'':'disabled'}>Check behavior</button><button data-stop hidden>Stop</button></div><button data-download ${session?'':'disabled'} aria-label="Download your JavaScript code">↓ .js</button></div>
      <section class="learn-console" aria-label="Execution output"><div><strong>OUTPUT</strong><span>Only runs when you ask</span></div><pre data-output role="status" aria-live="polite">${esc(session?.output||'Your output will appear here. No automatic checks or fixes.')}</pre></section></section>
      <aside class="learn-coach"><div class="learn-eyebrow">A LITTLE HELP, IF YOU WANT IT</div><h3>You’re in the driver’s seat.</h3><p>Try it, inspect the result, and take another pass. Your tutor is here when you ask.</p><div class="learn-coach-actions"><button data-coach="hint" ${session?'':'disabled'}>Give me one hint <span>↗</span></button><button data-coach="review" ${session?'':'disabled'}>Review my attempt <span>↗</span></button></div><details class="learn-reference"><summary>Explain a concept</summary><label class="learn-label">What’s unclear?<textarea data-question maxlength="2000" placeholder="e.g. How does a callback work?" ${session?'':'disabled'}></textarea></label><button data-coach="explain" ${session?'':'disabled'}>Explain with another example</button></details><div class="learn-feedback" aria-live="polite">${(session?.coaching||[]).map(c=>`<article><small>${esc(c.action)}</small><p>${esc(c.message)}</p></article>`).join('')}</div><div class="learn-request" role="status"></div><button data-cancel-request hidden>Cancel request</button>
      ${session?`<details class="learn-reference"><summary>Reflect on your approach</summary><label class="learn-label">What did you learn? What would you try next?<textarea data-reflection placeholder="Explain one decision in your own words…">${esc(session.reflection||'')}</textarea></label></details>`:''}<div class="learn-coach-footer">Help changes your understanding.<br>Your code changes when you edit it.</div></aside></div>`;
    dialog.querySelector('[data-close]').onclick=close;
    if(session){editor=createLearningEditor(dialog.querySelector('[data-code]'),session.code,code=>{session.code=code;persist();});}
    dialog.querySelectorAll('[data-tab]').forEach(button=>button.onclick=()=>{tab=button.dataset.tab;dialog.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('selected',b===button));dialog.querySelector('.learn-editor-wrap').hidden=tab!=='code';dialog.querySelector('.learn-tests').hidden=tab!=='tests';});
    dialog.querySelector('[data-session]')?.addEventListener('change',e=>{runner?.cancel();request?.abort();session=state.sessions.find(s=>s.id===e.target.value);state.selected=session.id;persist();render();});
    dialog.querySelector('[data-new]')?.addEventListener('click',()=>{runner?.cancel();request?.abort();session=null;tab='code';render();});
    dialog.querySelector('[data-goal]')?.addEventListener('input',e=>{state.goal=e.target.value;persist();});
    dialog.querySelector('[data-experience]')?.addEventListener('change',e=>{state.experience=e.target.value;persist();});
    dialog.querySelector('[data-reflection]')?.addEventListener('input',e=>{session.reflection=e.target.value;persist();});
    dialog.querySelector('[data-setup]')?.addEventListener('submit',e=>{e.preventDefault();ask('scaffold');});
    dialog.querySelector('[data-example]')?.addEventListener('click',()=>addLesson(structuredClone(EXAMPLE_LESSON)));
    dialog.querySelectorAll('[data-execute]').forEach(b=>b.onclick=()=>execute(b.dataset.execute));
    dialog.querySelectorAll('[data-coach]').forEach(b=>b.onclick=()=>ask(b.dataset.coach));
    dialog.querySelector('[data-stop]').onclick=()=>runner?.cancel();
    dialog.querySelector('[data-cancel-request]').onclick=()=>request?.abort();
    dialog.querySelector('[data-download]').onclick=()=>{if(!session)return;const url=URL.createObjectURL(new Blob([session.code],{type:'text/javascript'})),a=document.createElement('a');a.href=url;a.download='exercise.js';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
    void connection();
  }
  async function connection(){
    const el=dialog.querySelector('.learn-connection');
    try{const response=await fetch('/api/learning/status',{headers:{'X-Athens-Learning':'1'}});if(!response.ok)throw Error();const result=await response.json();if(el.isConnected){el.textContent=result.message;el.classList.toggle('unavailable',!result.available);}}
    catch{if(el.isConnected)el.textContent='Tutor unavailable. Local exercises still work.';}
  }
  function addLesson(lesson){validateLesson(lesson);session={id:crypto.randomUUID(),lesson,code:lesson.starterCode,coaching:[],reflection:'',output:''};state.sessions.push(session);state.selected=session.id;tab='code';persist();render();editor.focus();}
  function execute(mode){
    if(!session||runner)return;
    const target=session,output=dialog.querySelector('[data-output]');let lines=[];
    const actions=[...dialog.querySelectorAll('[data-execute]')];actions.forEach(b=>b.disabled=true);dialog.querySelector('[data-stop]').hidden=false;
    output.textContent=mode==='compile'?'Checking syntax…':'Running locally…';
    runner=runExercise({code:target.code,tests:target.lesson.tests,mode,onEvent:event=>{
      if(event.type==='log')lines.push(event.text);
      if(event.type==='test')lines.push(`${event.ok?'PASS':'FAIL'}  ${event.name}${event.ok?'':event.error?'\n  '+event.error:`\n  Expected: ${event.expected}\n  Received: ${event.actual}`}`);
      if(event.type==='done')lines.push(event.text);
      target.output=lines.join('\n');output.textContent=target.output;output.dataset.ok=String(event.type==='done'&&event.ok);persist();
    }});
    runner.done.finally(()=>{runner=null;if(!disposed){actions.forEach(b=>b.disabled=false);dialog.querySelector('[data-stop]').hidden=true;}});
  }
  async function ask(action){
    if(request||(!session&&action!=='scaffold'))return;
    const target=session,question=dialog.querySelector('[data-question]')?.value||'';
    const body=action==='scaffold'?{action,goal:state.goal,experience:state.experience}:{action,lesson:target.lesson,code:target.code,question,history:target.coaching.slice(-6).map(c=>`${c.action}: ${c.message}`)};
    if(action==='explain'&&!question.trim()){dialog.querySelector('[data-question]').focus();return;}
    const controller=new AbortController();request=controller;let timeout=setTimeout(()=>controller.abort(),155000);
    const status=dialog.querySelector('.learn-request'),cancel=dialog.querySelector('[data-cancel-request]');
    const buttons=[...dialog.querySelectorAll('[data-coach],[data-generate],[data-example],[data-new],[data-session]')];buttons.forEach(b=>b.disabled=true);cancel.hidden=false;
    status.textContent=action==='scaffold'?'Codex is preparing your scaffold…':'Codex is thinking. Keep working while you wait…';
    try{
      const response=await fetch('/api/learning/tutor',{method:'POST',headers:{'Content-Type':'application/json','X-Athens-Learning':'1'},body:JSON.stringify(body),signal:controller.signal});
      const result=await response.json();if(!response.ok)throw Error(result.error||'Tutor request failed.');
      if(disposed)return;
      if(action==='scaffold')addLesson(result.lesson);
      else{target.coaching.push({action,message:result.message});persist();if(target===session){const article=document.createElement('article'),label=document.createElement('small'),p=document.createElement('p');label.textContent=action;p.textContent=result.message;article.append(label,p);dialog.querySelector('.learn-feedback').append(article);article.scrollIntoView({block:'nearest'});}status.textContent='';}
    }catch(error){if(!disposed)status.textContent=error.name==='AbortError'?'Request stopped. Your work is saved.':error.message;}
    finally{clearTimeout(timeout);if(request===controller)request=null;buttons.forEach(b=>b.disabled=false);cancel.hidden=true;}
  }
  document.body.append(dialog);render();dialog.showModal();
}
