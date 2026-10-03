import {chromium,webkit} from 'playwright';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import net from 'node:net';
import assert from 'node:assert/strict';
import {dailyTitle} from '../model.js';
const probe=net.createServer();probe.listen(0,'127.0.0.1');await once(probe,'listening');const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:String(port),ATHENS_WORKSPACE_FILE:`.local/test-workspaces/${process.pid}-${port}.json`},stdio:['ignore','pipe','inherit']});
let browser;
try{
  await once(server.stdout,'data');browser=await (process.env.PANEL_BROWSER==='webkit'?webkit:chromium).launch();
  const page=await browser.newPage({viewport:{width:1800,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/logseq-import',route=>route.fulfill({status:404,body:''}));
  await page.addInitScript(title=>localStorage.setItem('athens.local.v1',JSON.stringify({version:1,pages:[
    {id:'daily',title,daily:true,blocks:[{id:'links',text:'[[Connected thinking]] and [[Small rituals]]',depth:0}]},
    {id:'connected',title:'Connected thinking',blocks:[{id:'ritual-link',text:'[[Small rituals]]',depth:0},...Array.from({length:40},(_,i)=>({id:'long-'+i,text:'A thought to explore '+i,depth:0}))]},
    {id:'rituals',title:'Small rituals',blocks:[{id:'ritual',text:'A small daily practice.',depth:0}]}
  ]})),dailyTitle());
  await page.goto(`http://localhost:${port}`);
  const main=page.locator('.main-scroll'),panels=page.locator('.page-panel'),columns=page.locator('.panel-column');
  const panel=id=>page.locator(`[data-page-panel="${id}"]`),toggle=id=>page.locator(`[data-toggle-panel="${id}"]`);
  const columnOf=id=>panel(id).evaluate(el=>el.closest('[data-panel-column]').dataset.panelColumn);
  const columnWidth=()=>columns.first().evaluate(el=>el.getBoundingClientRect().width);
  async function beginDrag(id){
    await toggle(id).scrollIntoViewIfNeeded();const r=await toggle(id).boundingBox();
    await page.mouse.move(r.x+40,r.y+r.height/2);await page.mouse.down();await page.mouse.move(r.x+50,r.y+r.height/2,{steps:3});
  }
  await main.locator('[data-link="Connected thinking"]').first().click({modifiers:['Shift']});
  const initialWidth=await columnWidth();assert.equal(initialWidth,380);
  await main.locator('[data-link="Small rituals"]').first().click({modifiers:['Shift']});
  assert.equal(await columns.count(),1,'Shift-click stacks without creating a column');
  assert.equal(await columnWidth(),initialWidth,'Shift-click does not widen the stack');
  assert.deepEqual(await panels.evaluateAll(els=>els.map(el=>el.dataset.pagePanel)),['rituals','connected']);
  const boxes=await panels.evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,bottom:r.bottom};}));
  assert.equal(boxes[0].x,boxes[1].x);assert.ok(boxes[1].y>=boxes[0].bottom);
  // Resize a stack horizontally with the mouse, then adjust its row split.
  const boundary=page.locator('[data-resize="right"]');let edge=await boundary.boundingBox();
  await page.mouse.move(edge.x+edge.width/2,edge.y+200);await page.mouse.down();await page.mouse.move(edge.x+edge.width/2-90,edge.y+200,{steps:8});assert.equal(await columnWidth(),470,'Width changes while pointer is held');await page.mouse.up();
  assert.equal(await columnWidth(),470,'Stacked column responds to pointer resizing');
  await boundary.focus();await page.keyboard.press('Home');
  const divider=page.locator('[data-resize-stack]');
  const heights=()=>panels.evaluateAll(els=>els.map(el=>el.getBoundingClientRect().height));
  const before=await heights();edge=await divider.boundingBox();assert.equal(edge.height,12,'Horizontal divider has a real grab area');assert.equal(await divider.getAttribute('title'),null);
  await page.mouse.move(edge.x+80,edge.y);await page.mouse.down();await page.mouse.move(edge.x+80,edge.y+75,{steps:8});assert.ok(Math.abs((await heights())[0]-before[0]-75)<2,'Height changes while pointer is held');await page.mouse.up();
  const after=await heights();assert.ok(Math.abs(after[0]-before[0]-75)<2);assert.ok(Math.abs(after[1]-before[1]+75)<2);
  assert.equal(await columnWidth(),380,'Vertical resizing preserves width');
  await toggle('connected').click();await toggle('connected').click();
  assert.ok(Math.abs((await heights())[0]-after[0])<2,'Height ratios survive collapse and reopening');
  await divider.focus();await page.keyboard.press('Home');
  const restored=await heights();assert.ok(Math.abs(restored[0]-restored[1])<2);
  edge=await divider.boundingBox();await page.mouse.move(edge.x+80,edge.y);await page.mouse.down();await page.mouse.move(edge.x+80,edge.y-50,{steps:5});await page.keyboard.press('Escape');await page.mouse.up();
  assert.ok(Math.abs((await heights())[0]-restored[0])<2,'Escape cancels vertical resizing');
  await panel('connected').locator('.panel-body').evaluate(el=>el.scrollTop=100);
  await panel('rituals').locator('.document>.blocks [data-edit]').first().click();
  await page.keyboard.press('End');await page.keyboard.press('Enter');await page.keyboard.type('Stacked editing');
  assert.equal(await page.locator('[data-rich-editor]').evaluate(el=>el.closest('[data-page-panel]').dataset.pagePanel),'rituals');
  await page.keyboard.press('Escape');
  assert.equal(await panel('connected').locator('.panel-body').evaluate(el=>el.scrollTop),100);
  // Explicitly split a page by dropping it onto the column edge.
  await beginDrag('rituals');let target=await columns.first().boundingBox();
  await page.mouse.move(target.x+target.width-8,target.y+120,{steps:8});
  assert.equal(await page.locator('.panel-drop-label').count(),0);assert.equal(await page.locator('.panel-drop-line').isVisible(),true);
  await page.mouse.up();assert.equal(await columns.count(),2);
  assert.notEqual(await columnOf('connected'),await columnOf('rituals'));
  const connectedColumn=await columnOf('connected'),ritualsColumn=await columnOf('rituals');
  // The divider between two columns redistributes space, including when stacks are present.
  const innerBoundary=page.locator(`[data-resize="${ritualsColumn}"]`);
  let middle=await innerBoundary.boundingBox();
  await page.mouse.move(middle.x+middle.width/2,middle.y+180);await page.mouse.down();await page.mouse.move(middle.x+middle.width/2+40,middle.y+180,{steps:8});await page.mouse.up();
  assert.equal(await columnWidth(),420);assert.equal(await columns.last().evaluate(el=>el.getBoundingClientRect().width),340);
  middle=await innerBoundary.boundingBox();await page.mouse.move(middle.x+middle.width/2,middle.y+180);await page.mouse.down();await page.mouse.move(middle.x+middle.width/2-40,middle.y+180,{steps:8});await page.mouse.up();
  assert.equal(await columnWidth(),380);assert.equal(await columns.last().evaluate(el=>el.getBoundingClientRect().width),380);
  const firstHandle=page.locator('[data-resize="right"]');await firstHandle.focus();await page.keyboard.press('ArrowLeft');
  assert.equal(await columnWidth(),390);
  assert.equal(await columns.last().evaluate(el=>el.getBoundingClientRect().width),380,'Column widths are independent');
  await page.keyboard.press('Home');
  await main.locator('[data-link="Small rituals"]').first().click({modifiers:['Shift']});
  assert.equal(await panels.count(),2,'Reopening a detached page reuses its panel');
  assert.equal(await columnOf('rituals'),ritualsColumn);
  // Shift-click from a detached column stacks into that same column.
  await panel('rituals').locator('[data-open="daily"]').first().click({modifiers:['Shift']});
  assert.equal(await columns.count(),2);assert.equal(await columnOf('daily'),ritualsColumn);
  assert.equal(await page.locator(`[data-panel-column="${ritualsColumn}"] .page-panel`).first().getAttribute('data-page-panel'),'daily');
  await toggle('daily').click();assert.equal(await toggle('daily').locator('svg rect').count(),1);
  assert.equal(await toggle('daily').getAttribute('aria-expanded'),'false');
  assert.equal(await panel('daily').evaluate(el=>el.getBoundingClientRect().height),48);
  // Move a detached page back into the original stack.
  await beginDrag('rituals');target=await columns.first().boundingBox();
  await page.mouse.move(target.x+target.width/2,target.y+60,{steps:8});
  assert.equal(await page.locator('.panel-drop-label').count(),0);assert.equal(await page.locator('.panel-drop-line').isVisible(),true);
  await page.mouse.up();assert.equal(await columnOf('rituals'),connectedColumn);
  await page.locator('[data-close-panel="daily"]').click();assert.equal(await columns.count(),1,'Empty columns disappear');
  await beginDrag('rituals');await page.mouse.move(100,100,{steps:4});await page.mouse.up();assert.equal(await columns.count(),1);
  await beginDrag('rituals');await page.keyboard.press('Escape');await page.mouse.up();assert.equal(await columns.count(),1);
  assert.equal(await page.locator('.panel-drop-line').count(),0);
  // Keyboard controls expose the same split/stack actions.
  await toggle('rituals').focus();await page.locator('[data-split-panel="rituals"]').click();assert.equal(await columns.count(),2);
  await toggle('rituals').focus();await page.locator('[data-stack-panel="rituals"]').click();assert.equal(await columns.count(),1);
  await toggle('rituals').focus();await page.getByRole('button',{name:'Move Small rituals panel down',exact:true}).click();
  assert.deepEqual(await panels.evaluateAll(els=>els.map(el=>el.dataset.pagePanel)),['connected','rituals']);
  await page.locator('#panel').click();assert.equal(await columnWidth(),48);
  assert.equal(await toggle('connected').locator('.panel-title').innerText(),'Connected thinking');
  await toggle('connected').focus();await page.keyboard.press('Enter');assert.equal(await columnWidth(),380);
  if(process.env.PANEL_SCREENSHOT)await page.screenshot({path:process.env.PANEL_SCREENSHOT});
  await page.setViewportSize({width:600,height:900});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.ok(await columnWidth()<=380);
  await toggle('rituals').click();assert.equal(await columns.count(),1);
  await page.locator('[data-close-panel="rituals"]').click();await page.locator('[data-close-panel="connected"]').click();assert.equal(await columns.count(),0);
  assert.deepEqual(errors,[]);
  console.log('Panel checks passed: top-down Shift-click stacks, mouse column resizing, vertical resizing/reset/cancel, split and restack dragging, editing, scroll preservation, deduplication, keyboard, collapse icons, mobile.');
}finally{await browser?.close();server.kill();}
