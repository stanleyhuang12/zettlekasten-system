import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {MANIFEST_PATH,PAGE_LIMIT,pageJSON} from './github-format.js';
import {validData} from './model.js';
const exec=promisify(execFile);
export const REPOSITORY='stanleyhuang12/personal-digital-notes';
export const BRANCH='main';
export const SNAPSHOT_PATH='athens/workspace.json';
const hash=value=>createHash('sha256').update(value).digest('hex');
const pagePath=id=>'athens/notes/pages/'+hash(id)+'.json';
const validManifest=m=>m?.format==='athens-notes-v1'&&Array.isArray(m.pages)&&m.pages.every(p=>typeof p.id==='string'&&typeof p.title==='string'&&/^[a-f0-9]{64}$/.test(p.hash)&&p.path===pagePath(p.id))&&new Set(m.pages.map(p=>p.id)).size===m.pages.length;
const REMOTE=`https://github.com/${REPOSITORY}.git`;

// The browser cannot supply a remote, branch, path, command, or credentials.
export function createLocalGitHub({remote=REMOTE}={}) {
  let connection=null,busy=false;
  async function git(dir,args,input) {
    // No shell, interactive credentials, repository hooks, or signing prompts.
    const options={cwd:dir,timeout:45000,maxBuffer:8*1024*1024,env:{...process.env,GIT_TERMINAL_PROMPT:'0',GIT_ASKPASS:'/usr/bin/false',GIT_EDITOR:'true'}};
    const command=['-c','core.hooksPath=/dev/null','-c','commit.gpgsign=false',...args];
    if(input===undefined)return (await exec('git',command,options)).stdout.trim();
    return new Promise((resolve,reject)=>{
      const child=execFile('git',command,options,(error,stdout)=>error?reject(error):resolve(stdout.trim()));
      child.stdin.on('error',()=>{});child.stdin.end(input);
    });
  }
  async function exclusive(work){
    if(busy)throw Error('A GitHub operation is already in progress.');
    busy=true;try{return await work();}finally{busy=false;}
  }
  async function clear(){if(connection){const old=connection;connection=null;await rm(old.dir,{recursive:true,force:true});}}
  function gitError(error){
    const detail=String(error.stderr||'');
    if(/non-fast-forward|fetch first|stale info|rejected/.test(detail))return Error('GitHub rejected the push. The branch may have changed or be protected. Disconnect and reconnect before trying again.');
    return Error('GitHub access failed using this computer’s Git login. Sign in to GitHub with your Git credential manager, confirm write access to stanleyhuang12/personal-digital-notes, then reconnect.');
  }
  return {
    connect:()=>exclusive(async()=>{
      await clear();const dir=await mkdtemp(path.join(tmpdir(),'athens-github-'));
      try {
        await git(dir,['init','--bare']);
        await git(dir,['fetch','--depth=1',remote,`refs/heads/${BRANCH}`]);
        const base=await git(dir,['rev-parse','FETCH_HEAD']);
        const entry=await git(dir,['ls-tree',base,'--',MANIFEST_PATH]);
        let manifest={format:'athens-notes-v1',pages:[]};
        if(entry){
          if(!/^100644 blob /.test(entry))throw Error('The notes index is not a regular Athens file. It will not be overwritten.');
          try{manifest=JSON.parse(await git(dir,['show',`${base}:${MANIFEST_PATH}`]));}catch{throw Error('The notes index is not an Athens backup.');}
          if(!validManifest(manifest))throw Error('The notes index is not an Athens backup.');
          const entries=new Map((await git(dir,['ls-tree','-r',base,'--','athens/notes/pages/'])).split('\n').map(line=>[line.split('\t')[1],line]));
          for(const p of manifest.pages){
            const existing=entries.get(p.path)||'';
            if(!/^100644 blob /.test(existing))throw Error('An indexed note is missing or is not a regular file. Repair the repository before pushing.');
          }
        }
        // Receive-pack authentication only: does not create or update any remote ref.
        await git(dir,['push','--dry-run',remote,`${base}:refs/heads/${BRANCH}`]);
        connection={dir,base,manifest,transaction:null};
        return {repository:REPOSITORY,branch:BRANCH,exists:!!entry,hashes:Object.fromEntries(manifest.pages.map(p=>[p.id,p.hash]))};
      }catch(error){await rm(dir,{recursive:true,force:true});if(error.stderr!==undefined)throw gitError(error);throw error;}
    }),
    disconnect:()=>exclusive(clear),
    plan:items=>exclusive(async()=>{
      if(!connection)throw Error('Connect the repository first.');
      if(!Array.isArray(items)||!items.length||items.length>50000||items.some(p=>typeof p.id!=='string'||!p.id||typeof p.hash!=='string'||!/^[a-f0-9]{64}$/.test(p.hash))||new Set(items.map(p=>p.id)).size!==items.length)throw Error('Invalid note selection.');
      const {dir,base,manifest}=connection;
      connection.transaction=null;
      const known=new Map(manifest.pages.map(p=>[p.id,p]));const needed=[];
      const entries=new Map((await git(dir,['ls-tree','-r',base,'--','athens/notes/pages/'])).split('\n').map(line=>[line.split('\t')[1],line]));
      for(const item of items){
        if(known.get(item.id)?.hash===item.hash)continue;
        const existing=entries.get(pagePath(item.id));
        if(existing&&!known.has(item.id))throw Error('A destination note file is not managed by Athens. It will not be overwritten.');
        needed.push(item.id);
      }
      await git(dir,['read-tree',base]);
      const transaction=randomUUID();connection.transaction={id:transaction,items:new Map(items.map(p=>[p.id,p.hash])),needed:new Set(needed),uploaded:new Map()};
      return {transaction,needed};
    }),
    upload:({transaction,page,pages=page?[page]:[]}={})=>exclusive(async()=>{
      const tx=connection?.transaction;
      if(!tx||tx.id!==transaction)throw Error('The upload session expired. Start the push again.');
      if(!Array.isArray(pages)||!pages.length||pages.length>100)throw Error('Invalid note batch.');
      const prepared=pages.map(page=>{
        if(!validData({version:1,pages:[page]}))throw Error('This note is not a valid Athens page.');
        const content=pageJSON(page),checksum=hash(content);
        if(Buffer.byteLength(content)>PAGE_LIMIT)throw Error('This individual note exceeds 16 MB. Split it into smaller pages before pushing.');
        if(!tx.needed.has(page.id)||tx.items.get(page.id)!==checksum)throw Error('The note differs from the planned upload. Start the push again.');
        return {page,content,checksum,file:pagePath(page.id)};
      });
      const {dir}=connection;const entries=[];
      // Object writes are independent; update the index once per batch.
      for(let i=0;i<prepared.length;i+=8){
        const results=await Promise.allSettled(prepared.slice(i,i+8).map(async item=>({...item,blob:await git(dir,['hash-object','-w','--stdin'],item.content)})));
        const failure=results.find(r=>r.status==='rejected');if(failure)throw failure.reason;
        entries.push(...results.map(r=>r.value));
      }
      await git(dir,['update-index','--add','--index-info'],entries.map(e=>`100644 ${e.blob}\t${e.file}\n`).join(''));
      for(const e of entries)tx.uploaded.set(e.page.id,{id:e.page.id,title:e.page.title,hash:e.checksum,path:e.file});
      return {ok:true};
    }),
    finish:({transaction}={})=>exclusive(async()=>{
      const tx=connection?.transaction;
      if(!tx||tx.id!==transaction)throw Error('The upload session expired. Start the push again.');
      if(tx.uploaded.size!==tx.needed.size)throw Error('Some notes have not finished uploading. Retry the push.');
      const {dir,base,manifest}=connection;
      if(!tx.needed.size){connection.transaction=null;return {unchanged:true,changed:0,url:`https://github.com/${REPOSITORY}/commit/${base}`};}
      try{
        const pages=new Map(manifest.pages.map(p=>[p.id,p]));for(const [id,p] of tx.uploaded)pages.set(id,p);
        const next={format:'athens-notes-v1',pages:[...pages.values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)};
        const blob=await git(dir,['hash-object','-w','--stdin'],JSON.stringify(next,null,2)+'\n');
        await git(dir,['update-index','--add','--cacheinfo',`100644,${blob},${MANIFEST_PATH}`]);
        const tree=await git(dir,['write-tree']);
        const commit=await git(dir,['-c','user.name=Athens Local','-c','user.email=athens@localhost','commit-tree',tree,'-p',base],`Update Athens notes (${tx.needed.size} changed pages)\n`);
        await git(dir,['push',remote,`${commit}:refs/heads/${BRANCH}`]);
        connection.base=commit;connection.manifest=next;connection.transaction=null;
        return {changed:tx.needed.size,url:`https://github.com/${REPOSITORY}/commit/${commit}`};
      }catch(error){if(error.stderr!==undefined)throw gitError(error);throw error;}
    })
  };
}

export function githubRequestAllowed(req){
  const host=req.headers.host;
  return /^(localhost|127\.0\.0\.1):\d+$/.test(host||'') &&
    req.headers['x-athens-github']==='1' &&
    (!req.headers.origin||req.headers.origin===`http://${host}`) &&
    (!req.headers['sec-fetch-site']||req.headers['sec-fetch-site']==='same-origin');
}
export function githubHandler(client=createLocalGitHub()){
  return async(req,res,pathname)=>{
    if(!pathname.startsWith('/api/github/'))return false;
    res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');
    if(req.method!=='POST'||!githubRequestAllowed(req)){res.writeHead(403);res.end(JSON.stringify({error:'Only requests from the local Athens app are allowed.'}));return true;}
    try{
      let size=0;const chunks=[];
      for await(const chunk of req){size+=chunk.length;if(size>20*1024*1024)throw Error('This request exceeds 20 MB. Split the oversized note into smaller pages.');chunks.push(chunk);}
      let result;
      if(pathname==='/api/github/connect')result=await client.connect();
      else if(pathname==='/api/github/disconnect'){await client.disconnect();result={};}
      else if(['plan','upload','finish'].some(action=>pathname==='/api/github/'+action))result=await client[pathname.split('/').pop()](JSON.parse(Buffer.concat(chunks).toString()));
      else{res.writeHead(404);res.end(JSON.stringify({error:'Unknown GitHub action.'}));return true;}
      res.end(JSON.stringify(result));
    }catch(error){res.writeHead(400);res.end(JSON.stringify({error:error.message}));}
    return true;
  };
}
