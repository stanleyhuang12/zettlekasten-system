import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import net from 'node:net';
import assert from 'node:assert/strict';
const probe=net.createServer();probe.listen(0,'127.0.0.1');await once(probe,'listening');const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:String(port),ATHENS_WORKSPACE_FILE:`.local/test-workspaces/${process.pid}-${port}.json`},stdio:['ignore','pipe','inherit']});
let browser;
try{
  await once(server.stdout,'data');browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:1800,height:900}});
  await page.route('**/api/logseq-import',route=>route.fulfill({status:404,body:''}));
  await page.goto(`http://localhost:${port}`);
  async function drag(side,delta){
    const box=await page.locator(`[data-resize="${side}"]`).boundingBox();
    await page.mouse.move(box.x+box.width/2,box.y+100);await page.mouse.down();await page.mouse.move(box.x+box.width/2+delta,box.y+100,{steps:10});await page.mouse.up();
  }
  const width=selector=>page.locator(selector).evaluate(el=>el.getBoundingClientRect().width);
  await drag('left',368);assert.equal(await width('.sidebar'),600);
  await page.reload();await page.locator('#toggle-left').waitFor();assert.equal(await width('.sidebar'),600);
  await page.locator('#panel').click();
  await drag('right',-700);assert.equal(await width('.right-panel'),896);
  assert.equal(await width('.main-scroll'),280);
  await page.locator('#toggle-left').click();
  await page.waitForFunction(()=>document.querySelector('[data-resize="right"]').getAttribute('aria-valuemax')==='1496');
  await drag('right',-400);assert.equal(await width('.right-panel'),1296);
  await page.locator('#toggle-left').click();assert.equal(await width('.right-panel'),896);
  const handle=page.locator('[data-resize="right"]');await handle.focus();await page.keyboard.press('Home');assert.equal(await width('.right-panel'),380);
  await page.keyboard.press('ArrowLeft');assert.equal(await width('.right-panel'),390);
  const box=await handle.boundingBox();await page.mouse.move(box.x,100);await page.mouse.down();await page.mouse.move(box.x-100,100);await page.keyboard.press('Escape');await page.mouse.up();assert.equal(await width('.right-panel'),390);
  await page.setViewportSize({width:800,height:900});await page.waitForFunction(()=>document.querySelector('.main-scroll').getBoundingClientRect().width>=280);
  await page.setViewportSize({width:600,height:900});assert.equal(await handle.isVisible(),false);
  console.log('Sidebar browser checks passed: drag range, persistence, hidden navigation, keyboard, cancel, responsive layout.');
}finally{await browser?.close();server.kill();}
