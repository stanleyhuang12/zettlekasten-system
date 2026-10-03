import {chromium,webkit} from 'playwright';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import net from 'node:net';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const probe=net.createServer();probe.listen(0,'127.0.0.1');await once(probe,'listening');const port=probe.address().port;await new Promise(r=>probe.close(r));
const server=spawn(process.execPath,['server.js'],{cwd:fileURLToPath(new URL('..',import.meta.url)),env:{...process.env,PORT:String(port),ATHENS_WORKSPACE_FILE:`.local/test-workspaces/${process.pid}-${port}.json`},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');
let browser;try{
 browser=await (process.env.READER_BROWSER==='webkit'?webkit:chromium).launch();const page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(5000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/logseq-import',r=>r.fulfill({status:404}));
 await page.addInitScript(()=>{if(!localStorage.getItem('athens.local.v1'))localStorage.setItem('athens.local.v1',JSON.stringify({version:1,pages:[{id:'today',title:new Date().toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}),blocks:[{id:'parent',text:'Original [[Target]]',depth:0},{id:'child',text:'Child note',depth:1},{id:'blank',text:'',depth:2},{id:'other',text:'Other [[Target]]',depth:0}]},{id:'target',title:'Target',blocks:[{id:'empty',text:'',depth:0}]}]}));});
 await page.goto('http://localhost:'+port);
 await page.locator('.main-scroll [data-link="Target"]').first().click({modifiers:['Shift']});
 assert.equal(await page.locator('.main-scroll [data-block=blank]').count(),1);
 assert.equal(await page.locator('.right-panel .references [data-block=blank]').count(),0);
 assert.equal(await page.locator('.right-panel .references [data-block=child] .fold.has-child').count(),0);
 const source=id=>page.locator(`.main-scroll [data-edit="${id}"]`),ref=id=>page.locator(`.right-panel .references [data-edit="${id}"]`);
 await source('child').click();await page.keyboard.press('Meta+ArrowRight');await page.keyboard.type(' from source');
 assert.equal((await ref('child').textContent()).trim(),'Child note from source');
 await ref('child').click();await page.keyboard.press('Meta+ArrowRight');await page.keyboard.type(' from reference');
 assert.equal((await source('child').textContent()).trim(),'Child note from source from reference');
 assert.equal(await ref('child').locator('[data-rich-editor]').count(),1);
 // Refocusing an existing note preserves a mid-text caret and native selections.
 const editor=ref('child').locator('[data-rich-editor]');
 await editor.evaluate(el=>{el.athensEditor.commands.setTextSelection(4);el.blur();el.focus();});
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))));
 assert.equal(await editor.evaluate(el=>el.athensEditor.state.selection.from),4);
 assert.equal(await editor.evaluate(el=>document.activeElement===el&&el.contains(window.getSelection().anchorNode)),true);
 await editor.evaluate(el=>{el.athensEditor.commands.setTextSelection({from:2,to:5});el.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));});
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))));
 assert.equal(await editor.evaluate(el=>el.athensEditor.state.selection.to-el.athensEditor.state.selection.from),3);
 assert.equal(await editor.evaluate(()=>window.getSelection().isCollapsed),false);
 await editor.evaluate(el=>el.athensEditor.commands.setTextSelection(el.athensEditor.state.doc.content.size-1));

 await page.keyboard.press('Meta+k');await page.keyboard.press('Escape');await page.keyboard.type(' after search');
 assert.match((await source('child').textContent()).trim(),/after search/);assert.equal(await ref('child').locator('[data-rich-editor]').count(),1);
 // Structural changes from the reference remain in the reference when part of its subtree.
 await page.keyboard.press('Enter');
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 assert.equal(await page.locator('.right-panel .references [data-rich-editor]').evaluate(el=>document.activeElement===el&&window.getSelection().isCollapsed&&el.contains(window.getSelection().anchorNode)),true);
 await page.keyboard.type('Second child');
 assert.equal(await page.locator('.right-panel .references [data-rich-editor]').textContent(),'Second child');
 assert.match(await page.locator('.main-scroll .blocks').textContent(),/Second child/);
 await page.keyboard.press('Escape');
 // Removing a reference does not tear down its editor during typing; blur removes the excerpt.
 await ref('other').click();await page.keyboard.press('Meta+a');await page.keyboard.type('No longer linked');
 assert.equal((await source('other').textContent()).trim(),'No longer linked');
 assert.equal(await ref('other').locator('[data-rich-editor]').count(),1);
 await page.locator('.main-scroll h1').click();await ref('other').waitFor({state:'detached'});
 // Real clicks still toggle the navigation after a reference edit, and preferences survive reload.
 await page.locator('#toggle-left').click();assert.equal(await page.locator('.sidebar').isVisible(),false);
 await page.locator('#toggle-left').click();assert.equal(await page.locator('.sidebar').isVisible(),true);
 await page.locator('#toggle-left').click();await page.reload();await page.locator('#toggle-left').waitFor();assert.equal(await page.locator('.sidebar').isVisible(),false);
 await page.locator('#toggle-left').click();assert.equal(await page.locator('.sidebar').isVisible(),true);
 assert.deepEqual(errors,[]);console.log('Passed source/reference live editing, nested blocks, focus restoration, unlink cleanup and sidebar toggling.');
}finally{await browser?.close();server.kill();}
