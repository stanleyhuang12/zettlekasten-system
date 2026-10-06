import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import net from 'node:net';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const probe=net.createServer();probe.listen(0,'127.0.0.1');await once(probe,'listening');const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
const server=spawn(process.execPath,['server.js'],{cwd:fileURLToPath(new URL('..',import.meta.url)),env:{...process.env,PORT:String(port),ATHENS_WORKSPACE_FILE:`.local/test-workspaces/${process.pid}-${port}.json`},stdio:['ignore','pipe','inherit']});
await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Test server failed to start');})]);
let browser;try{browser=await chromium.launch();const page=await browser.newPage({viewport:{width:1280,height:900}});
const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});
await page.route('**/api/logseq-import',route=>route.fulfill({status:404,body:''}));
await page.addInitScript(()=>localStorage.getItem('athens.local.v1')||localStorage.setItem('athens.local.v1',JSON.stringify({version:1,pages:[{id:'test',title:new Date().toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}),daily:true,blocks:[{id:'a',text:'First **bold** block',depth:0},{id:'b',text:'Child\nsecond line',depth:1},{id:'c',text:'Third block',depth:0},{id:'d',text:'',depth:0}]}]})));
page.setDefaultTimeout(5000);await page.goto('http://localhost:'+port);await page.locator('[data-edit="a"]').waitFor();
const input=page.locator('[data-rich-editor]');
const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('athens.local.v1')).pages[0].blocks);
async function drag(from,to){const a=await page.locator(from).boundingBox(),b=await page.locator(to).boundingBox();await page.mouse.move(a.x+10,a.y+10);await page.mouse.down();await page.mouse.move(b.x+70,b.y+10,{steps:12});await page.mouse.up();}
async function clip(type,data={},target='[data-rich-editor]'){return page.locator(target).evaluate((el,{type,data})=>{const dt=new DataTransfer();for(const [k,v]of Object.entries(data))dt.setData(k,v);el.dispatchEvent(new ClipboardEvent(type,{clipboardData:dt,bubbles:true,cancelable:true}));return Object.fromEntries([...dt.types].map(k=>[k,dt.getData(k)]));},{type,data});}
// Every part of a row activates a focused editor, including its bottom padding.
for(const id of ['a','c','d','a']){
  const row=page.locator(`[data-edit="${id}"]`),rect=await row.boundingBox();
  await page.mouse.click(rect.x+rect.width-5,rect.y+rect.height-1);
  assert.equal(await input.evaluate(el=>el===document.activeElement),true);
  assert.equal(await input.evaluate(el=>el.closest('[data-block]').dataset.block),id);
  // Clicking the same padding again must restore the caret, not leave wrapper focus.
  await page.mouse.click(rect.x+rect.width-5,rect.y+rect.height-1);
  assert.equal(await input.evaluate(el=>el===document.activeElement),true);
  assert.equal(await input.evaluate(el=>el.athensEditor.state.selection.empty),true);
}
// A selection in one block cannot swallow a click on a different bullet.
await page.keyboard.press('Meta+a');
await page.locator('[data-bullet="c"]').click();
assert.equal(await input.evaluate(el=>el.closest('[data-block]').dataset.block),'c');
assert.equal(await input.evaluate(el=>el===document.activeElement),true);
await page.keyboard.press('Escape');
// Bullet handles move complete trees, while text drags still select below.
const beforeDrag=await state();
const handle=await page.locator('[data-bullet="a"]').boundingBox();
const drop=await page.locator('[data-block="c"]').boundingBox();
await page.mouse.move(handle.x+handle.width/2,handle.y+handle.height/2);
await page.mouse.down();await page.mouse.move(drop.x+70,drop.y+drop.height-2,{steps:12});
assert.equal(await page.locator('.block-drop-line').isVisible(),true);
await page.mouse.up();
assert.deepEqual((await state()).map(b=>b.id),['c','a','b','d']);
await page.keyboard.press('Meta+z');assert.deepEqual(await state(),beforeDrag);
// Copy collapsed descendants, cut, undo, paste with new IDs and exact source Markdown.
await page.locator('[data-fold="a"]').click();await drag('[data-edit="a"]','[data-edit="c"]');
let data=await clip('copy',{},'[data-edit="c"]');assert.ok(data['application/x-athens-blocks+json']);assert.match(data['text/plain'],/  - Child\n    second line/);
const original=await state();await clip('cut',{},'[data-edit="c"]');assert.equal((await state()).length,1);await page.keyboard.press('Meta+z');assert.deepEqual(await state(),original);
await page.locator('[data-edit="d"]').click();await clip('paste',data);let pasted=await state();assert.equal(pasted.length,6);assert.deepEqual(pasted.slice(3).map(({text,depth})=>({text,depth})),original.slice(0,3).map(({text,depth})=>({text,depth})));assert.notEqual(pasted[3].id,'a');
await page.keyboard.press('Meta+z');assert.deepEqual(await state(),original);
// Formatted native inline copy, cut, and paste.
await page.locator('[data-edit="c"]').click();await page.keyboard.press('Meta+a');await page.keyboard.press('Meta+b');assert.equal(await input.locator('strong').textContent(),'Third block');
data=await clip('copy');assert.match(data['text/html'],/<strong>/);await clip('cut');assert.equal(await input.textContent(),'');await clip('paste',data);assert.equal(await input.locator('strong').textContent(),'Third block');
// HTML paragraphs and nested lists become outline rows retaining formatting.
await page.keyboard.press('Meta+a');await clip('paste',{'text/plain':'Title\nParent\nChild','text/html':'<h2>Title</h2><ul><li><strong>Parent</strong><ul><li><em>Child</em></li></ul></li></ul>'});
pasted=await state();assert.deepEqual(pasted.slice(2,5).map(({text,depth})=>({text,depth})),[{text:'## Title',depth:0},{text:'**Parent**',depth:0},{text:'*Child*',depth:1}]);
await page.keyboard.press('Meta+z');
// Markdown and wiki autocomplete remain usable in the rich editor.
await page.locator('[data-edit="d"]').click();await page.keyboard.type('[[New page');await page.keyboard.press('Enter');assert.match(await input.textContent(),/\[\[New page\]\]/);assert.ok((await state()).at(-1).text.includes('[[New page]]'));
await page.keyboard.press('Enter');await page.keyboard.type('^^Highlighted^^ and `code`');assert.equal(await input.locator('mark').textContent(),'Highlighted');assert.equal(await input.locator('code').textContent(),'code');
// Native text highlighting activates rich editing and retains the selection for cut/format.
await page.keyboard.press('Escape');await page.locator('h1').first().click();
const box=await page.locator('[data-edit="a"]').boundingBox();await page.mouse.move(box.x+1,box.y+10);await page.mouse.down();await page.mouse.move(box.x+32,box.y+10,{steps:8});await page.mouse.up();assert.equal(await input.count(),1);assert.ok(await input.evaluate(el=>!el.athensEditor.state.selection.empty));
await page.keyboard.press('Meta+i');assert.ok(await input.locator('em').count());

// Replacing a highlighted range is one undoable operation.
await drag('[data-edit="a"]','[data-edit="c"]');const beforeReplace=await state();
await clip('paste',{'text/plain':'- Replacement\n  - Nested'},'[data-edit="c"]');
assert.deepEqual((await state()).slice(0,2).map(({text,depth})=>({text,depth})),[{text:'Replacement',depth:0},{text:'Nested',depth:1}]);
await page.keyboard.press('Meta+z');assert.deepEqual(await state(),beforeReplace);
// Headings render immediately; soft breaks and code pastes remain in one block.
await page.locator('[data-add]').first().click();await page.keyboard.type('# Live heading');assert.equal(await input.locator('h1').textContent(),'Live heading');
await page.keyboard.press('Enter');await page.keyboard.type('line one');const softCount=(await state()).length;await page.keyboard.press('Shift+Enter');await page.keyboard.type('line two');assert.equal((await state()).length,softCount);assert.equal(await input.locator('br').count(),1);
await page.keyboard.press('Enter');await page.keyboard.type('/code');await page.keyboard.press('Enter');
await clip('paste',{'text/plain':'**literal**\nconst n = 1;'});assert.equal(await input.locator('code').textContent(),'**literal**\nconst n = 1;');
// Blank space is clickable across its width and reuses the empty trailing row.
await page.keyboard.press('Escape');
const beforeBlank=await state();
async function clickBlank(){const area=await page.locator('.main-scroll [data-add]').boundingBox();assert.ok(area.width>500&&area.height>=140);await page.mouse.click(area.x+area.width-25,area.y+area.height-25);}
await clickBlank();assert.equal(await input.count(),1);assert.equal((await state()).length,beforeBlank.length+1);
const emptyId=(await state()).at(-1).id;
await clickBlank();assert.equal((await state()).length,beforeBlank.length+1);assert.equal(await input.evaluate(el=>el.closest('[data-block]').dataset.block),emptyId);
await page.keyboard.type('Written from the blank area');await page.keyboard.press('Escape');assert.equal((await state()).at(-1).text,'Written from the blank area');
await clickBlank();assert.equal((await state()).length,beforeBlank.length+2);
await page.keyboard.press('Escape');await page.keyboard.press('Meta+z');assert.equal((await state()).length,beforeBlank.length+1);
// Typing a language fence must create code without splitting the outline.
await clickBlank();const codeCount=(await state()).length;
await page.keyboard.type('```py');await page.keyboard.press('Enter');
assert.equal(await input.locator('pre code.language-py').count(),1);
assert.equal((await state()).length,codeCount);
await page.keyboard.type('def greet():');await page.keyboard.press('Enter');await page.keyboard.press('Tab');
await page.keyboard.type('return "[[literal]]"');
assert.equal(await input.locator('code').textContent(),'def greet():\n  return "[[literal]]"');
assert.equal(await page.locator('.completion').count(),0);
assert.ok(await input.locator('.hljs-keyword').count());
await page.keyboard.press('Shift+Tab');
assert.equal(await input.locator('code').textContent(),'def greet():\nreturn "[[literal]]"');
const codeId=await input.evaluate(el=>el.closest('[data-block]').dataset.block);
await page.keyboard.press('Escape');
assert.ok(await page.locator(`[data-edit="${codeId}"] .hljs-keyword`).count());
if(process.env.CODE_SCREENSHOT)await page.screenshot({path:process.env.CODE_SCREENSHOT});
await page.reload();await page.locator(`[data-edit="${codeId}"]`).click();
assert.equal(await input.locator('code.language-py').textContent(),'def greet():\nreturn "[[literal]]"');
// Embedded fences and HTML survive serialization without executing or truncating.
await page.keyboard.press('Meta+a');
await clip('paste',{'text/plain':'print("<script>")\n```\n[[literal]]'});
await page.keyboard.press('Escape');
assert.match((await state()).find(b=>b.id===codeId).text,/^````py\n/);
await page.locator(`[data-edit="${codeId}"]`).click();
assert.equal(await input.locator('code').textContent(),'print("<script>")\n```\n[[literal]]');
assert.deepEqual(errors,[]);console.log('Passed rich editor, clipboard, selection, code fences, syntax highlighting, and code round-trip checks.');

}finally{await browser?.close();server.kill();}
