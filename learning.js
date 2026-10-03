import {createLearningEditor} from './learning.bundle.js';
import {runExercise} from './learning-runner.js';
import {LANGUAGES,lessonLanguage,selectLanguage,validateLesson,validateConception} from './learning-model.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mounted=new Map();
export function mountInlineLearning(root,api){
  for(const [el,instance] of mounted)if(!el.isConnected){instance.dispose();mounted.delete(el);}
  for(const el of root.querySelectorAll('[data-inline-learning]')){
    const pageId=el.dataset.learningPage,blockId=el.dataset.inlineLearning;
    const read=()=>api.read(pageId,blockId);
    if(!read())continue;
    if(mounted.has(el)){mounted.get(el).refresh();continue;}
    mounted.set(el,createInline(el,{read,write:state=>api.write(pageId,blockId,state),context:()=>api.context(pageId,blockId),after:()=>api.after(pageId,blockId)}));
  }
}
function createInline(el,api){
  let state=structuredClone(api.read()),signature=JSON.stringify(state),editor,runner,request,disposed=false;
  state.sessions??=[];state.language??='python';
  let session=selectLanguage(state,state.language);
  const persist=()=>{signature=JSON.stringify(state);api.write(structuredClone(state));};
  const stop=()=>{request?.abort();runner?.cancel();};
  function refresh(){const context=el.querySelector('.inline-learn-context pre');if(context)context.textContent=api.context()||'Add notes above this block to give the tutor context.';const next=api.read();if(!next||JSON.stringify(next)===signature)return;stop();state=structuredClone(next);signature=JSON.stringify(next);session=selectLanguage(state,state.language||'javascript');render();}
  function dispose(){disposed=true;stop();editor?.destroy();}
  el.addEventListener('click',e=>e.stopPropagation());
  el.addEventListener('keydown',e=>{e.stopPropagation();if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();execute('run');}});
  const assessmentKey=()=>JSON.stringify([api.context(),state.goal||'',state.language]);
  function render(){
    editor?.destroy();const lang=LANGUAGES[state.language],sessions=state.sessions.filter(s=>lessonLanguage(s.lesson)===state.language);
    el.innerHTML=`<header class="inline-learn-header" title="Click the title to select this block; Delete to remove"><strong>${esc(session?.lesson.title||'Code practice')}</strong><select data-language aria-label="Programming language">${Object.entries(LANGUAGES).map(([id,l])=>`<option value="${id}" ${state.language===id?'selected':''}>${l.label}</option>`).join('')}</select><button data-collapse aria-label="${state.collapsed?'Expand':'Collapse'} code practice" aria-expanded="${!state.collapsed}">${state.collapsed?'▸':'▾'}</button></header>
    <div class="inline-learn-body" ${state.collapsed?'hidden':''}>
    ${session?`<p class="inline-learn-task">${esc(session.lesson.brief)}</p>`:`<form data-setup><input data-goal aria-label="Learning goal" placeholder="What would you like to practice?" maxlength="2000" value="${esc(state.goal||'')}"><button data-generate type="submit">${state.conception?.ready?'Generate scaffold':'Check my understanding'}</button></form>`}
    ${!session&&state.conception?`<section class="inline-learn-conception"><strong>Before you code</strong><p>${esc(state.conception.message)}</p>${state.conception.ready?'':`<form data-reasoning-form><textarea data-reasoning aria-label="My reasoning" placeholder="Explain your reasoning or revise your description…" maxlength="4000" required>${esc(state.reasoningDraft||'')}</textarea><button type="submit" data-assess>Check my reasoning</button></form>`}<details><summary>Reasoning so far</summary>${(state.reasoning||[]).map(t=>`<p><strong>${t.role==='learner'?'You':'Tutor'}:</strong> ${esc(t.text)}</p>`).join('')}</details></section>`:''}
    <details class="inline-learn-context"><summary>Section context & exercises</summary><pre>${esc(api.context()||'Add notes above this block to give the tutor context.')}</pre>${sessions.length?`<select data-session aria-label="Saved exercise">${session?'':'<option value="">Choose an exercise</option>'}${sessions.map(s=>`<option value="${s.id}" ${session?.id===s.id?'selected':''}>${esc(s.lesson.title)}</option>`).join('')}</select><button data-new>New attempt</button>`:''}<p>${esc(lang.scope)}</p></details>
    ${session?`<div class="inline-learn-file"><span>exercise.${lang.extension}</span><button data-find>Find</button><button data-download>↓ .${lang.extension}</button></div><div data-code></div><div class="inline-learn-actions"><button data-run="compile">Compile</button><button data-run="run" class="inline-primary">▷ Run</button><button data-run="check">Check behavior</button><button data-stop hidden>Stop</button><small data-cursor></small></div><details class="inline-learn-output" ${session.output?'open':''}><summary>Output <small data-stale>${session.outputCode!==session.code&&session.output?'· code changed':''}</small></summary><pre data-output role="status">${esc(session.output||'Run your code when you’re ready.')}</pre></details><details><summary>Checks & documentation</summary>${session.lesson.tests.map(t=>`<div class="inline-learn-test"><strong>${esc(t.name)}</strong><code>${esc(t.expression)}</code><code>Expected: ${esc(t.expected)}</code></div>`).join('')}${session.lesson.references.map(r=>`<a href="${esc(/^https:\/\//.test(r.url)?r.url:lang.guide)}" target="_blank" rel="noopener noreferrer">${esc(r.label)} ↗</a>`).join('')}</details><details class="inline-learn-help"><summary>Help when you need it</summary><div class="inline-learn-actions"><button data-coach="hint">One hint</button><button data-coach="review">Review my attempt</button></div><form data-question-form><input data-question aria-label="Concept to explain" placeholder="Ask about a concept or syntax…" maxlength="2000" required><button data-coach="explain" type="submit">Explain</button></form><div data-feedback>${(session.coaching||[]).slice(-3).map(c=>`<p>${esc(c.message)}</p>`).join('')}</div></details>`:''}
    <div data-status role="status"></div><button data-cancel hidden>Cancel</button><button data-after class="inline-learn-after">+ Continue notes below</button></div>`;
    el.querySelector('[data-collapse]').onclick=()=>{state.collapsed=!state.collapsed;persist();render();};
    el.querySelector('[data-language]').onchange=e=>{stop();state.language=e.target.value;session=selectLanguage(state,state.language);persist();render();};
    el.querySelector('[data-after]').onclick=api.after;
    el.querySelector('[data-setup]')?.addEventListener('submit',e=>{e.preventDefault();state.goal=el.querySelector('[data-goal]').value.trim();persist();void ask('scaffold');});
    el.querySelector('[data-goal]')?.addEventListener('input',e=>{state.goal=e.target.value;persist();});
    el.querySelector('[data-session]')?.addEventListener('change',e=>{stop();session=state.sessions.find(s=>s.id===e.target.value)||null;state.selected=session?.id||null;persist();render();});
    el.querySelector('[data-new]')?.addEventListener('click',()=>{stop();session=null;state.selected=null;persist();render();});
    el.querySelector('[data-reasoning]')?.addEventListener('input',e=>{state.reasoningDraft=e.target.value;persist();});
    el.querySelector('[data-reasoning-form]')?.addEventListener('submit',e=>{e.preventDefault();void ask('assess');});
    el.querySelector('[data-cancel]').onclick=()=>request?.abort();
    if(session){
      editor=createLearningEditor(el.querySelector('[data-code]'),session.code,code=>{session.code=code;el.querySelector('[data-stale]').textContent=session.output?'· code changed':'';persist();},{language:state.language,onCursor:({line,column})=>el.querySelector('[data-cursor]').textContent=`Ln ${line}, Col ${column}`});
      el.querySelector('[data-find]').onclick=()=>editor.find();
      el.querySelector('[data-download]').onclick=()=>{const url=URL.createObjectURL(new Blob([session.code],{type:'text/plain'}));const a=document.createElement('a');a.href=url;a.download='exercise.'+lang.extension;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
      el.querySelectorAll('[data-run]').forEach(b=>b.onclick=()=>execute(b.dataset.run));el.querySelector('[data-stop]').onclick=()=>runner?.cancel();
      el.querySelectorAll('[data-coach]:not([type=submit])').forEach(b=>b.onclick=()=>ask(b.dataset.coach));
      el.querySelector('[data-question-form]').onsubmit=e=>{e.preventDefault();void ask('explain');};
    }
  }
  function execute(mode){
    if(!session||runner)return;const target=session,output=el.querySelector('[data-output]');let lines=[];
    target.outputCode=target.code;el.querySelector('[data-stale]').textContent='';el.querySelector('.inline-learn-output').open=true;
    const buttons=[...el.querySelectorAll('[data-run]')];buttons.forEach(b=>b.disabled=true);el.querySelector('[data-stop]').hidden=false;
    runner=runExercise({language:lessonLanguage(target.lesson),code:target.code,tests:target.lesson.tests,mode,onEvent:event=>{
      if(event.type==='status'){output.textContent=event.text;return;}
      if(event.type==='log')lines.push(event.text);
      if(event.type==='test')lines.push(`${event.ok?'PASS':'FAIL'} ${event.name}${event.ok?'':'\n'+(event.error||`Expected: ${event.expected}\nReceived: ${event.actual}`)}`);
      if(event.type==='done')lines.push(event.text);
      target.output=lines.join('\n');output.textContent=target.output;persist();
    }});
    runner.done.finally(()=>{runner=null;if(!disposed){buttons.forEach(b=>b.disabled=false);const stopButton=el.querySelector('[data-stop]');if(stopButton)stopButton.hidden=true;}});
  }
  async function ask(action){
    if(request||(!session&&!['scaffold','assess'].includes(action)))return;
    if(action==='scaffold'&&(!state.conception?.ready||state.conceptionKey!==assessmentKey()))action='assess';
    if(action==='assess'){
      if(state.conceptionKey!==assessmentKey()){state.reasoning=[];state.conception=null;}
      const answer=(state.reasoningDraft||'').trim();
      state.reasoning??=[];
      if(answer){state.reasoning.push({role:'learner',text:answer});state.reasoningDraft='';}
      state.reasoning=state.reasoning.slice(-23);state.conceptionKey=assessmentKey();persist();
    }
    const context=api.context(),target=session,language=state.language;
    const goal=(state.goal||'Practice the topic in the surrounding section').slice(0,2000);
    const body=['scaffold','assess'].includes(action)?{action,language,goal,experience:state.experience||'some',context,reasoning:state.reasoning||[]}:{action,language,lesson:target.lesson,code:target.code,context,question:el.querySelector('[data-question]')?.value||'',history:(target.coaching||[]).slice(-6).map(c=>c.message)};
    const controller=new AbortController();request=controller;const timer=setTimeout(()=>controller.abort(),155000);
    const status=el.querySelector('[data-status]'),cancel=el.querySelector('[data-cancel]');
    const buttons=[...el.querySelectorAll('select[data-language],[data-coach],[data-generate],[data-session],[data-new],[data-collapse],[data-assess],[data-goal],[data-reasoning]')];buttons.forEach(b=>b.disabled=true);cancel.hidden=false;status.textContent=action==='assess'?'Checking your understanding…':action==='scaffold'?'Preparing a practice block from your notes…':'Thinking…';
    try{
      const response=await fetch('/api/learning/tutor',{method:'POST',headers:{'Content-Type':'application/json','X-Athens-Learning':'1'},body:JSON.stringify(body),signal:controller.signal});
      const result=await response.json();if(!response.ok)throw Error(result.error||'Tutor unavailable.');if(disposed)return;
      if(action==='assess'){state.conception=validateConception(result.assessment);state.reasoning.push({role:'tutor',text:state.conception.message});persist();render();}
      else if(action==='scaffold'){validateLesson(result.lesson);if(lessonLanguage(result.lesson)!==language)throw Error('Unexpected language. Try again.');session={id:crypto.randomUUID(),lesson:result.lesson,code:result.lesson.starterCode,coaching:[],output:''};state.sessions.push(session);state.selected=session.id;persist();render();}
      else{target.coaching??=[];target.coaching.push({action,message:result.message});persist();const feedback=el.querySelector('[data-feedback]');feedback.replaceChildren();for(const c of target.coaching.slice(-3)){const p=document.createElement('p');p.textContent=c.message;feedback.append(p);}status.textContent='';}
    }catch(error){if(!disposed)status.textContent=error.name==='AbortError'?'Stopped. Retry when ready.':error.message;}
    finally{clearTimeout(timer);request=null;buttons.forEach(b=>b.disabled=false);cancel.hidden=true;}
  }
  render();
  if(state.autoStart){state.autoStart=false;persist();queueMicrotask(()=>{if(!disposed)void ask('scaffold');});}
  return {dispose,refresh};
}
