import {chromium,webkit} from 'playwright';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import assert from 'node:assert/strict';

const dir=await mkdtemp(path.join(os.tmpdir(),'athens-deletion-'));
const probe=net.createServer().listen(0,'127.0.0.1');
await once(probe,'listening');
const port=probe.address().port;
await new Promise(resolve=>probe.close(resolve));
const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:String(port),ATHENS_WORKSPACE_FILE:path.join(dir,'workspace.json')},stdio:['ignore','pipe','inherit']});
try{
  await once(server.stdout,'data');
  for(const engine of [chromium,webkit]){
    const browser=await engine.launch();
    try{
      const page=await browser.newPage(), errors=[];
      page.setDefaultTimeout(5000);
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/api/logseq-import',r=>r.fulfill({status:404}));
      await page.route('**/api/workspace',r=>r.fulfill({status:503}));
      await page.addInitScript(()=>{
        const blocks=[['root',0],['blank',1],['child',2],['before',1],['parent',0],['after',1],['deep',2],['last',0]]
          .map(([id,depth])=>({id,depth,text:id==='blank'?'':id}));
        const title=new Date().toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});
        localStorage.setItem('athens.local.v1',JSON.stringify({version:1,pages:[{id:'today',daily:true,title,blocks}]}));
      });
      const open=()=>page.goto('http://localhost:'+port);
      const row=id=>page.locator('[data-edit="'+id+'"]');
      const position=async id=>(await row(id).boundingBox()).x;
      const depths=()=>page.locator('[data-page=today][data-block]').evaluateAll(rows=>rows.map(r=>Number(r.style.getPropertyValue('--depth'))));
      const original=[0,1,2,1,0,1,2,0];
      for(const writer of [false,true]){
        await open();
        await row('root').waitFor();
        if(writer)await page.locator('#focus-mode').click();
        const editStart=async id=>{
          await row(id).click();
          if(writer)await row(id).locator('.ProseMirror').evaluate(el=>el.athensEditor.commands.setTextSelection(1));
          else await row(id).locator('textarea').evaluate(el=>el.setSelectionRange(0,0));
        };
        await editStart('blank');
        const childX=await position('child');
        await page.keyboard.press('Backspace');
        await row('blank').waitFor({state:'detached'});
        assert.deepEqual(await depths(),[0,2,1,0,1,2,0]);
        assert.equal(await position('child'),childX);
        await page.keyboard.press('ControlOrMeta+z');
        await row('blank').waitFor();
        assert.deepEqual(await depths(),original);
        await editStart('parent');
        const afterX=await position('after');
        await page.keyboard.press('Backspace');
        await row('parent').waitFor({state:'detached'});
        assert.deepEqual(await depths(),[0,1,2,1,1,2,0]);
        assert.equal(await position('after'),afterX);
        await page.keyboard.press('ControlOrMeta+z');
        await row('parent').waitFor();
        assert.deepEqual(await depths(),original);
      }
      await page.keyboard.press('Escape');
      async function selectRange(){
        const a=await row('before').boundingBox(), b=await row('parent').boundingBox();
        await page.mouse.move(a.x+4,a.y+a.height/2);
        await page.mouse.down();
        await page.mouse.move(b.x+18,b.y+b.height/2,{steps:10});
        await page.mouse.up();
        assert.equal(await page.locator('.block-selected').count(),2);
      }
      await selectRange();
      await page.keyboard.press('Delete');
      assert.deepEqual(await depths(),[0,1,2,1,2,0]);
      await page.keyboard.press('ControlOrMeta+z');
      await row('parent').waitFor();
      await page.keyboard.press('Escape');
      await selectRange();
      await page.evaluate(()=>{
        const data=new DataTransfer();
        data.setData('text/plain','Replacement');
        document.activeElement.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:data}));
      });
      assert.deepEqual(await depths(),[0,1,2,1,1,2,0]);
      await row('after').waitFor();
      await row('deep').waitFor();
      assert.deepEqual(errors,[]);
      console.log(engine.name(),'line deletion, indentation and undo passed');
    }finally{await browser.close();}
  }
}finally{
  server.kill();
  await rm(dir,{recursive:true,force:true});
}
