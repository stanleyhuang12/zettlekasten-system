import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mergeWorkspace} from './workspace-merge.js';
import {workspaceHandler} from './workspace-server.js';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
const page=(id,text)=>({id,title:id,blocks:[{id:id+'b',text,depth:0}]});
const workspace=(...pages)=>({version:1,pages});
test('separate edits merge, deletions propagate, conflicts preserve both versions',()=>{
 const base=workspace(page('a','a'),page('b','b'));
 const local=structuredClone(base),remote=structuredClone(base);
 local.pages[0].blocks[0].text='local';remote.pages[1].blocks[0].text='remote';
 assert.deepEqual(mergeWorkspace(base,local,remote).pages.map(p=>p.blocks[0].text),['local','remote']);
 remote.pages[0].blocks[0].text='other';
 const conflicted=mergeWorkspace(base,local,remote);
 assert.deepEqual(conflicted.pages.map(p=>p.blocks[0].text),['other','remote','local']);
 assert.deepEqual(mergeWorkspace(base,local,conflicted),conflicted,'Retrying after a lost response is idempotent');
 assert.equal(mergeWorkspace(base,workspace(base.pages[1]),base).pages.length,1);
 assert.equal(mergeWorkspace(base,local,workspace(base.pages[1])).pages.length,2);
});
test('independent daily notes preserve content and identical demo notes deduplicate',()=>{
 const a={...page('a','first'),daily:true,title:'October 3, 2026'},b={...page('b','second'),daily:true,title:a.title};
 assert.equal(mergeWorkspace(null,workspace(a),workspace(b)).pages.length,2);
 b.blocks[0].text='first';assert.equal(mergeWorkspace(null,workspace(a),workspace(b)).pages.length,1);
});
test('server persists and serializes competing browser updates',async()=>{
 const dir=await mkdtemp(path.join(os.tmpdir(),'athens-sync-')),file=path.join(dir,'workspace.json');
 const handler=workspaceHandler(file),server=http.createServer((req,res)=>handler(req,res,'/api/workspace'));
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url=`http://127.0.0.1:${server.address().port}`;
 const post=async(base,data)=>(await fetch(url,{method:'POST',headers:{'X-Athens-Workspace':'1'},body:JSON.stringify({base,data})})).json();
 try{
  assert.equal((await fetch(url)).status,403);
  const base=workspace(page('a','a'),page('b','b'));await post(null,base);
  const a=structuredClone(base),b=structuredClone(base);a.pages[0].blocks[0].text='Safari';b.pages[1].blocks[0].text='Brave';
  await Promise.all([post(base,a),post(base,b)]);
  const result=JSON.parse(await readFile(file,'utf8'));assert.deepEqual(result.pages.map(p=>p.blocks[0].text),['Safari','Brave']);
  const previous=JSON.parse(await readFile(`${file}.previous`,'utf8'));assert.equal(previous.pages.length,2);assert.notDeepEqual(previous,result);
  const saved=await (await fetch(url,{headers:{'X-Athens-Workspace':'1'}})).json();assert.deepEqual(saved.data,result);
 }finally{await new Promise(resolve=>server.close(resolve));await rm(dir,{recursive:true,force:true});}
});
