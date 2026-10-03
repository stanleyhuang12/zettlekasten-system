import {execFile} from 'node:child_process';
import {mkdtemp,readFile,writeFile,rm,readdir,access} from 'node:fs/promises';
import {tmpdir,homedir} from 'node:os';
import path from 'node:path';
import {LESSON_SCHEMA,COACH_SCHEMA,CONCEPTION_SCHEMA,validateConception,validateLesson,tutorPrompt,LANGUAGES,lessonLanguage} from './learning-model.js';

// Fixed binary/arguments only; browser input is JSON context passed over stdin.
async function findCodex(){
  if(process.env.ATHENS_CODEX_BIN)return process.env.ATHENS_CODEX_BIN;
  for(const dir of (process.env.PATH||'').split(path.delimiter)){const bin=path.join(dir,'codex');try{await access(bin);return bin;}catch{}}
  const extensions=path.join(homedir(),'.vscode/extensions');
  try{for(const name of (await readdir(extensions)).filter(n=>n.startsWith('openai.chatgpt-')).sort().reverse()){
    const bin=path.join(extensions,name,'bin',`${process.platform==='darwin'?'macos':process.platform}-${process.arch==='arm64'?'aarch64':process.arch}`,'codex');
    try{await access(bin);return bin;}catch{}
  }}catch{}
  throw Error('Codex CLI was not found. Install Codex, run codex login with ChatGPT, then retry.');
}
function codexEnv(){const env={...process.env};for(const key of ['OPENAI_API_KEY','CODEX_API_KEY','CODEX_ACCESS_TOKEN'])delete env[key];return env;}
function run(binary,args,{input,signal,timeout=150000,cwd}={}){
  return new Promise((resolve,reject)=>{
    const child=execFile(binary,args,{env:codexEnv(),cwd,timeout,signal,maxBuffer:2*1024*1024},(error,stdout,stderr)=>{
      if(error){error.detail=stderr;reject(error);}else resolve(stdout+'\n'+stderr);
    });
    child.stdin.on('error',()=>{});child.stdin.end(input||'');
  });
}
export function createTutor({locate=findCodex,execute=run}={}){
  let busy=false;
  async function status(){
    try{const bin=await locate();const output=await execute(bin,['login','status'],{timeout:10000});
      if(!/logged in using ChatGPT/i.test(output))return {available:false,message:'Sign in to Codex with ChatGPT (codex login). API-key billing is disabled for this workspace.'};
      return {available:true,message:'Codex · ChatGPT subscription'};
    }catch(error){return {available:false,message:error.code==='ENOENT'?'Codex CLI was not found. Install Codex and run codex login.':error.message.includes('not found')?error.message:'Codex is not signed in. Run codex login with your ChatGPT account, then retry.'};}
  }
  return {status,async request(request,{signal}={}){
    if(busy)throw Object.assign(Error('A tutor request is already running. Try again when it finishes.'),{status:409});
    busy=true;let dir;
    try{
      const connection=await status();if(!connection.available)throw Object.assign(Error(connection.message),{status:503});
      dir=await mkdtemp(path.join(tmpdir(),'athens-tutor-'));
      const schema=path.join(dir,'schema.json'),output=path.join(dir,'response.json');
      await writeFile(schema,JSON.stringify(request.action==='scaffold'?LESSON_SCHEMA:request.action==='assess'?CONCEPTION_SCHEMA:COACH_SCHEMA));
      const args=['exec','--ignore-user-config','--ephemeral','--skip-git-repo-check','--sandbox','read-only','-c','approval_policy="never"','-c','forced_login_method="chatgpt"','-c','features.shell_tool=false','--color','never','--output-schema',schema,'--output-last-message',output,'-'];
      await execute(await locate(),args,{input:tutorPrompt(request),signal,cwd:dir});
      const result=JSON.parse(await readFile(output,'utf8'));
      if(request.action==='assess')return {assessment:validateConception(result)};
      if(request.action==='scaffold'){validateLesson(result);if(lessonLanguage(result)!==(request.language||'javascript'))throw Error('The tutor returned the wrong language');return {lesson:result};}
      if(typeof result.message!=='string'||result.message.length>16000)throw Error('Invalid tutor response');
      return {message:result.message};
    }catch(error){
      if(error.status)throw error;
      if(signal?.aborted)throw Object.assign(Error('Tutor request cancelled.'),{status:499});
      const detail=String(error.detail||'');
      throw Object.assign(Error(/usage.limit|rate.limit|quota/i.test(detail)?'Your Codex usage limit was reached. You can keep coding locally and try coaching later.':error.killed?'The tutor took too long. Your code is saved; please retry.':'Codex could not complete this request. Check codex login status and your connection, then retry. Your code is unchanged.'),{status:502});
    }finally{try{if(dir)await rm(dir,{recursive:true,force:true});}finally{busy=false;}}
  }};
}
export function validateRequest(body){
  if(!body||!['assess','scaffold','hint','explain','review'].includes(body.action))throw Error('Choose a valid tutor action.');
  const context=body.context??'';if(typeof context!=='string'||context.length>6000)throw Error('Section context is too large.');
  const language=body.language||lessonLanguage(body.lesson);
  if(!Object.hasOwn(LANGUAGES,language))throw Error('Choose Python or JavaScript.');
  if(body.action==='scaffold'||body.action==='assess'){
    const reasoning=body.reasoning??[];
    if(!Array.isArray(reasoning)||reasoning.length>24||reasoning.some(turn=>!turn||!['learner','tutor'].includes(turn.role)||typeof turn.text!=='string'||!turn.text.trim()||turn.text.length>4000))throw Error('The reasoning conversation is too large or incomplete.');
    if(typeof body.goal!=='string'||body.goal.trim().length<5||body.goal.length>2000||!['new','some','comfortable'].includes(body.experience))throw Error('Describe a learning goal (5–2,000 characters) and choose your experience.');
    return {action:body.action,goal:body.goal,experience:body.experience,language,context,reasoning};
  }
  validateLesson(body.lesson);
  if(language!==lessonLanguage(body.lesson))throw Error('The coaching language must match the exercise.');
  if(typeof body.code!=='string'||body.code.length>50000||typeof body.question!=='string'||body.question.length>2000||!Array.isArray(body.history)||body.history.length>12||body.history.some(h=>typeof h!=='string'||h.length>16000))throw Error('The coaching request is too large or incomplete.');
  return {action:body.action,language,context,lesson:body.lesson,code:body.code,question:body.question,history:body.history};
}
export function learningHandler(tutor=createTutor()){
  return async(req,res,pathname)=>{
    if(!pathname.startsWith('/api/learning/'))return false;
    const json=(status,body)=>{if(!res.destroyed){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body));}};
    const origin=req.headers.origin;
    if(req.headers['x-athens-learning']!=='1'||(origin&&origin!==`http://${req.headers.host}`)||!/^127\.0\.0\.1:\d+$/.test(req.headers.host||'' )&&!/^localhost:\d+$/.test(req.headers.host||'')) {json(403,{error:'Only the local Athens app can access the tutor.'});return true;}
    if(pathname==='/api/learning/status'&&req.method==='GET'){json(200,await tutor.status());return true;}
    if(pathname!=='/api/learning/tutor'||req.method!=='POST'){json(405,{error:'Unsupported tutor request.'});return true;}
    const controller=new AbortController();const cancel=()=>{if(!res.writableEnded)controller.abort();};res.on('close',cancel);
    try{
      const chunks=[];let bytes=0;for await(const chunk of req){bytes+=chunk.length;if(bytes>250000)throw Object.assign(Error('Exercise is too large.'),{status:413});chunks.push(chunk);}const raw=Buffer.concat(chunks).toString('utf8');
      let request;try{request=validateRequest(JSON.parse(raw));}catch(error){throw Object.assign(error,{status:400});}
      json(200,await tutor.request(request,{signal:controller.signal}));
    }catch(error){json(error.status||500,{error:error.status?error.message:'The tutor is unavailable. Please retry.'});}
    finally{res.off('close',cancel);}return true;
  };
}
