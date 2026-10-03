import {readFile,mkdir,writeFile,rename,open} from 'node:fs/promises';
import path from 'node:path';
import {validData} from './model.js';
import {mergeWorkspace} from './workspace-merge.js';
async function durableReplace(file,body){
 const handle=await open(`${file}.tmp`,'w',0o600);
 try{await handle.writeFile(body);await handle.sync();}finally{await handle.close();}
 await rename(`${file}.tmp`,file);
 const directory=await open(path.dirname(file),'r');
 try{await directory.sync();}finally{await directory.close();}
 if(await readFile(file,'utf8')!==body)throw Error('Disk verification failed');
}
export function workspaceHandler(file){
 let queue=Promise.resolve();
 return async(req,res,pathname)=>{
  if(pathname!=='/api/workspace')return false;
  const reply=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body));};
  if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host||'')||req.headers['x-athens-workspace']!=='1'||(req.headers.origin&&req.headers.origin!==`http://${req.headers.host}`)){reply(403,{error:'Forbidden'});return true;}
  if(!['GET','POST'].includes(req.method)){reply(405,{error:'Method not allowed'});return true;}
  let input;
  try{if(req.method==='POST'){let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>20*1024*1024)throw Error('Too large');}input=JSON.parse(body);if(!validData(input.data)||(input.base!==null&&!validData(input.base)))throw Error('Invalid workspace');}}
  catch{reply(400,{error:'Invalid workspace'});return true;}
  const run=async()=>{
   let remote=null;try{remote=JSON.parse(await readFile(file,'utf8'));if(!validData(remote))throw Error('Invalid saved workspace');}catch(error){if(error.code!=='ENOENT')throw error;}
   if(input){const next=mergeWorkspace(input.base,input.data,remote);if(JSON.stringify(next)!==JSON.stringify(remote)){
    await mkdir(path.dirname(file),{recursive:true});
    // Keep a durable pre-migration snapshot for each browser's initial upload.
    if(input.base===null)await writeFile(`${file}.migration-${crypto.randomUUID()}.json`,JSON.stringify(input.data),{flag:'wx',mode:0o600});
    if(remote)await durableReplace(`${file}.previous`,JSON.stringify(remote));
    await durableReplace(file,JSON.stringify(next));
   }remote=next;}
   reply(200,{data:remote});
  };
  const pending=queue.then(run);queue=pending.catch(()=>{});
  try{await pending;}catch{reply(500,{error:'Workspace could not be saved'});}
  return true;
 };
}
