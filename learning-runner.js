import {pythonWorkerMain} from './learning-python.js';
// All learner code executes in a disposable worker inside an opaque-origin frame.
// The frame CSP is inherited by its data-URL worker. Python can load only its local runtime assets.
function workerMain(){
  const send=self.postMessage.bind(self);let count=0;
  const format=value=>{try{return typeof value==='string'?value:JSON.stringify(value)??String(value);}catch{return String(value);}};
  const log=(...values)=>{if(count++<100)send({type:'log',text:values.map(format).join(' ').slice(0,2000)});};
  const console={log,info:log,warn:log,error:log,debug:log};
  function equal(a,b){if(Object.is(a,b))return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));}
  self.onmessage=async({data:{code,tests,mode}})=>{
    try{
      if(mode==='compile'){new Function(code);send({type:'done',ok:true,text:'Syntax check passed. Your code has not been executed.'});return;}
      const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
      const evaluate=await new AsyncFunction('console',code+'\n;return async function(__athensExpression){ return eval(__athensExpression); };')(console);
      let passed=0;
      if(mode==='check')for(const test of tests){
        try{const actual=await evaluate(test.expression),ok=equal(actual,JSON.parse(test.expected));if(ok)passed++;send({type:'test',ok,name:test.name,actual:format(actual).slice(0,2000),expected:test.expected});}
        catch(error){send({type:'test',ok:false,name:test.name,error:String(error).slice(0,2000)});}
      }
      send({type:'done',ok:mode!=='check'||passed===tests.length,text:mode==='check'?`${passed}/${tests.length} checks passed.`:'Run complete.'});
    }catch(error){send({type:'done',ok:false,text:String(error).slice(0,4000)});}
  };
}
export function runExercise({code,tests=[],mode='run',language='javascript',onEvent=()=>{},timeout=4000,loadTimeout=60000}){
  const isPython=language==='python',runtimeURL=new URL('/runtime/pyodide/',location.origin).href;
  const token=crypto.randomUUID(),frame=document.createElement('iframe');
  frame.hidden=true;frame.setAttribute('sandbox','allow-scripts');frame.setAttribute('aria-hidden','true');
  let finished=false,timer,resolveDone;
  const done=new Promise(resolve=>resolveDone=resolve);
  const finish=event=>{if(finished)return;finished=true;clearTimeout(timer);window.removeEventListener('message',receive);frame.remove();if(event)onEvent(event);resolveDone(event);};
  const executionTimer=()=>{clearTimeout(timer);timer=setTimeout(()=>finish({type:'done',ok:false,text:`Stopped after ${timeout/1000} seconds. Check for an endless loop or an unfinished async operation.`}),timeout);};
  const receive=event=>{
    if(event.source!==frame.contentWindow||event.data?.token!==token)return;
    const message=event.data.event;
    if(message?.type==='ready'){frame.contentWindow.postMessage({token,code,tests,mode,runtimeURL},'*');return;}
    if(message?.type==='started'){executionTimer();return;}
    if(!['log','test','done','status'].includes(message?.type)||JSON.stringify(message).length>15000)return;
    if(message.type==='done')finish(message);else onEvent(message);
  };
  window.addEventListener('message',receive);
  // These interpolations contain only our own bootstrap, never learner code.
  const bootstrap=`const token=${JSON.stringify(token)};let worker;const send=event=>parent.postMessage({token,event},'*');onmessage=e=>{if(e.source!==parent||e.data.token!==token||worker)return;worker=new Worker('data:text/javascript,'+encodeURIComponent(${JSON.stringify('('+(isPython?pythonWorkerMain:workerMain).toString()+')()')}),{type:'module'});worker.onmessage=e=>send(e.data);worker.onerror=e=>send({type:'done',ok:false,text:'The local runner could not execute this code. '+(e.message||'Worker failed to load.')});worker.postMessage(e.data);};send({type:'ready'});`;
  frame.srcdoc=`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob: ${isPython?runtimeURL:''}; worker-src data:; connect-src ${isPython?runtimeURL:"'none'"}"><script>${bootstrap.replace(/<\/script/gi,'<\\/script')}<\/script>`;
  document.body.append(frame);
  if(isPython)timer=setTimeout(()=>finish({type:'done',ok:false,text:'Python took too long to load. Check your local Athens server and retry.'}),loadTimeout);else executionTimer();
  return {done,cancel:()=>finish({type:'done',ok:false,text:'Stopped. Your code is unchanged.'})};
}
