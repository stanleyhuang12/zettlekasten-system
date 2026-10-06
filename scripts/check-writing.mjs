import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import net from 'node:net';
const probe=net.createServer();probe.listen(0,'127.0.0.1');await once(probe,'listening');const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:String(port),ATHENS_WORKSPACE_FILE:`.local/test-workspaces/writing-${process.pid}.json`},stdio:['ignore','pipe','inherit']});
await once(server.stdout,'data');
let browser;
try{
 browser=await chromium.launch();const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const data={version:1,pages:[{id:'today',daily:true,title:new Date().toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}),blocks:[{id:'writing',text:'',depth:0},...Array.from({length:30},(_,i)=>({id:`visible-${i}`,text:'Formula $x^2$ and [[Page 0]]',depth:0}))]},...Array.from({length:200},(_,i)=>({id:`p${i}`,title:`Page ${i}`,blocks:Array.from({length:50},(_,j)=>({id:`b${i}-${j}`,text:`Background note [[Page ${(i+1)%200}]]`,depth:0}))}))]};
 await page.route('**/api/**',async route=>{
  if(route.request().url().includes('/api/workspace')){const sent=route.request().postDataJSON();await route.fulfill({json:{data:sent?.data||data}});}
  else await route.fulfill({status:404,body:''});
 });
 if(process.env.WRITING_BASELINE){
  let source=await readFile(new URL('../app.js',import.meta.url),'utf8');
  const start=source.indexOf('function scheduleSave()'),end=source.indexOf('\nfunction save()',start);
  source=source.slice(0,start)+`function scheduleSave(){lastInputAt=Date.now();syncDirtySince??=lastInputAt;unsavedSince??=Date.now();syncViews();queueMicrotask(()=>void mountLearningBlocks());if(pendingSave!==null)return;pendingSave=setTimeout(()=>{pendingSave=null;save();},250);updateSaveStatus();}`+source.slice(end);
  await page.route('**/app.js?*',route=>route.fulfill({contentType:'text/javascript',body:source}));
 }
 await page.goto(`http://127.0.0.1:${port}`);await page.locator('[data-edit="writing"]').click();
 const input=page.locator('[data-rich-editor]');
 await page.keyboard.type('$m$');await input.locator('.katex').waitFor();
 assert.equal(await input.evaluate(el=>el.athensEditor.getJSON().content[0].content[0].attrs.formula),'m');
 await page.keyboard.type(' and $\\frac{a_1}{b}$');assert.equal(await input.locator('.katex').count(),2);
 await input.locator('[data-inline-math]').last().click();
 await page.keyboard.press('Escape');
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('athens.local.v1')).pages.find(p=>p.id==='today').blocks[0].text);
 assert.equal(saved,'$m$ and $\\frac{a_1}{b}$');
 await page.locator('[data-edit="writing"]').click();assert.equal(await input.locator('.katex').count(),2);
 await input.evaluate(el=>el.athensEditor.commands.focus('end'));
 const timing=await input.evaluate(el=>{
  const editor=el.athensEditor,times=[];
  for(let i=0;i<80;i++){const t=performance.now();editor.view.dispatch(editor.state.tr.insertText('x'));times.push(performance.now()-t);}
  times.sort((a,b)=>a-b);return {median:times[40],p95:times[76],max:times[79]};
 });
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('athens.local.v1')).pages.find(p=>p.id==='today').blocks[0].text.endsWith('x'.repeat(80)));
 assert.equal(await input.evaluate(el=>el===document.activeElement),true);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({mode:process.env.WRITING_BASELINE?'previous keystroke path':'updated',workspaceBlocks:10031,typingMs:timing,mathTypingEditingPersistenceAndFocus:'passed'}));
}finally{await browser?.close();server.kill();}
