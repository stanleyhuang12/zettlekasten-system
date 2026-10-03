import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import net from 'node:net';
import {fileURLToPath} from 'node:url';
// A small real PDF exercises canvas rendering and the selectable text layer offline.
function fixturePDF(){const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 6 0 R] /Count 2 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 400] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];const stream='BT /F1 18 Tf 20 350 Td (Highlight this paper text) Tj ET';objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 400] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>');let out='%PDF-1.4\n',offsets=[0];for(const [i,obj]of objects.entries()){offsets.push(out.length);out+=`${i+1} 0 obj\n${obj}\nendobj\n`;}const xref=out.length;out+=`xref\n0 7\n0000000000 65535 f \n${offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;return Buffer.from(out);}
const probe=net.createServer();probe.listen(0,'127.0.0.1');await once(probe,'listening');const port=probe.address().port;await new Promise(r=>probe.close(r));
const server=spawn(process.execPath,['server.js'],{cwd:fileURLToPath(new URL('..',import.meta.url)),env:{...process.env,PORT:String(port),ATHENS_WORKSPACE_FILE:`.local/test-workspaces/${process.pid}-${port}.json`},stdio:['ignore','pipe','inherit']});await once(server.stdout,'data');
let browser;try{
 browser=await (process.env.READER_BROWSER==='webkit'?webkit:chromium).launch();const page=await browser.newPage({viewport:{width:1280,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/logseq-import',r=>r.fulfill({status:404}));await page.route('**/api/pdf?*',r=>r.fulfill({contentType:'application/pdf',body:fixturePDF()}));
 await page.addInitScript(()=>{delete ReadableStream.prototype[Symbol.asyncIterator];delete ReadableStream.prototype.values;delete Map.prototype.getOrInsertComputed;delete WeakMap.prototype.getOrInsertComputed;if(!localStorage.getItem('athens.local.v1'))localStorage.setItem('athens.local.v1',JSON.stringify({version:1,pages:[{id:'today',title:new Date().toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}),blocks:[{id:'start',text:'--[[matryoshka attribution]]',depth:0}]},{id:'paper',title:'matryoshka attribution',article:{pdfURL:'https://arxiv.org/pdf/2609.25518'},blocks:[{id:'note',text:'My paper notes',depth:0}]}]}));});
 await page.clock.install();await page.goto('http://localhost:'+port);const articleLink=page.locator('[data-article]');
 await articleLink.click({button:'right'});
 const linkMenu=page.getByRole('menu',{name:'Article link options'});
 await linkMenu.waitFor({state:'visible',timeout:3000});
 assert.match(await linkMenu.getByRole('menuitem',{name:'Search Google Scholar'}).getAttribute('href'),/^https:\/\/scholar.google.com\/scholar\?q=/);
 assert.equal(await linkMenu.getByRole('menuitem',{name:'Open PDF in browser'}).getAttribute('href'),'https://arxiv.org/pdf/2609.25518');
 await page.context().route('https://scholar.google.com/**',r=>r.fulfill({body:'Scholar destination'}));
 const popupReady=page.waitForEvent('popup');await linkMenu.getByRole('menuitem',{name:'Search Google Scholar'}).click();const popup=await popupReady;await popup.waitForLoadState();assert.match(popup.url(),/^https:\/\/scholar.google.com/);await popup.close();
 await articleLink.click();assert.equal(page.context().pages().length,1);await page.locator('.textLayer span').first().waitFor();
 // The PDF has its own height control, independent of sidebar width and zoom.
 const pdfHandle=page.getByRole('separator',{name:'Resize PDF height'});
 const pdfHeight=()=>page.locator('[data-pdf-url]').evaluate(el=>el.getBoundingClientRect().height);
 const initialHeight=await pdfHeight(),grip=await pdfHandle.boundingBox();
 await page.mouse.move(grip.x+grip.width/2,grip.y+8);await page.mouse.down();await page.mouse.move(grip.x+grip.width/2,grip.y+108,{steps:8});await page.mouse.up();
 assert.equal(await pdfHeight(),initialHeight+100);
 assert.equal(await page.evaluate(()=>Number(localStorage.getItem('athens.pdf-height'))),initialHeight+100);
 await pdfHandle.focus();await page.keyboard.press('ArrowUp');assert.equal(await pdfHeight(),initialHeight+90);
 const resizedGrip=await pdfHandle.boundingBox();await page.mouse.move(resizedGrip.x+20,resizedGrip.y+8);await page.mouse.down();await page.mouse.move(resizedGrip.x+20,resizedGrip.y+58);await page.keyboard.press('Escape');await page.mouse.up();assert.equal(await pdfHeight(),initialHeight+90);
 await pdfHandle.focus();await page.keyboard.press('Home');assert.equal(await pdfHeight(),initialHeight);
 assert.equal(await page.locator('.pdf-link-settings').getAttribute('open'),null);
 await page.evaluate(()=>window.testReader=document.querySelector('[data-pdf-url]'));
 await page.keyboard.press('Meta+k');await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>window.testReader===document.querySelector('[data-pdf-url]')),true);
 // Open the same article in the main pane without replacing the reader.
 await page.keyboard.press('Meta+k');await page.locator('#query').fill('matryoshka attribution');await page.keyboard.press('Enter');
 const main=page.locator('.main-scroll [data-edit="note"]'),side=page.locator('.right-panel [data-edit="note"]');
 await main.click();await page.keyboard.press('Meta+a');await page.keyboard.type('Synced from main');await page.waitForFunction(()=>document.querySelector('.right-panel [data-edit="note"]').textContent.trim()==='Synced from main');
 await page.keyboard.press('Meta+k');await page.keyboard.press('Escape');await page.keyboard.type(' after search');assert.match(await page.locator('[data-rich-editor]').textContent(),/after search/);
 await side.click({position:{x:4,y:10}});await page.keyboard.press('Meta+a');await page.keyboard.type('Synced from sidebar [[Target]]');await page.waitForFunction(()=>document.querySelector('.main-scroll [data-edit="note"]').textContent.includes('Synced from sidebar'));
 await page.locator('.main-scroll h1').click();
 await page.locator('[data-zoom-in]').click();
 await page.waitForFunction(()=>document.querySelector('[data-pdf-url]').dataset.renderState==='ready');
 await page.locator('.textLayer span').first().scrollIntoViewIfNeeded();
 await page.locator('.pdf-scroll').evaluate(el=>el.scrollTop=40);
 const scrollPositions=()=>page.evaluate(()=>[...document.querySelectorAll('.main-scroll,.panel-body,.pdf-scroll')].map(el=>[el.scrollTop,el.scrollLeft]));
 const beforeHighlight=await scrollPositions();
 const textBox=await page.locator('.textLayer span').first().boundingBox();
 await page.mouse.move(textBox.x+2,textBox.y+textBox.height/2);await page.mouse.down();await page.mouse.move(textBox.x+textBox.width-2,textBox.y+textBox.height/2,{steps:12});await page.mouse.up();
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('athens.local.v1')).pages.find(p=>p.id==='paper').blocks.some(b=>b.pdfQuote));
 assert.equal(await page.locator('.right-panel [data-rich-editor]').count(),0);
 assert.deepEqual(await scrollPositions(),beforeHighlight);
 assert.equal(await page.evaluate(()=>window.testReader===document.querySelector('[data-pdf-url]')),true);
 // Repeating a highlight must also leave the reader in place and avoid duplicate quotes.
 await page.mouse.move(textBox.x+2,textBox.y+textBox.height/2);await page.mouse.down();await page.mouse.move(textBox.x+textBox.width-2,textBox.y+textBox.height/2,{steps:12});await page.mouse.up();await page.clock.runFor(50);
 assert.deepEqual(await scrollPositions(),beforeHighlight);
 assert.equal(await page.locator('.right-panel [data-pdf-reference]').count(),1);
 const newComment=await page.evaluate(()=>{const blocks=JSON.parse(localStorage.getItem('athens.local.v1')).pages.find(p=>p.id==='paper').blocks;return blocks[blocks.findIndex(b=>b.pdfQuote)+1].id;});
 await page.locator(`.right-panel [data-edit="${newComment}"]`).click();
 await page.keyboard.type('My thoughts on this passage');
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('athens.local.v1')).pages.find(p=>p.id==='paper').blocks.some(b=>b.text==='My thoughts on this passage'));
 assert.ok(await page.locator('.pdf-highlight').count());
 assert.equal(await page.locator('.main-scroll blockquote').count(),1);assert.equal(await page.locator('.right-panel blockquote').count(),1);
 const quote=await page.evaluate(()=>JSON.parse(localStorage.getItem('athens.local.v1')).pages.find(p=>p.id==='paper').blocks.find(b=>b.pdfQuote));assert.ok(quote.pdfQuote.rects.length);assert.equal(quote.pdfQuote.page,1);assert.equal(quote.pdfQuote.url,'https://arxiv.org/pdf/2609.25518');
 assert.equal(await page.evaluate(()=>window.testReader===document.querySelector('[data-pdf-url]')),true);
 // Source quotes have no editor or external URL, and reveal their exact passage in place.
 const source=page.locator('.main-scroll [data-pdf-reference]').first();
 assert.equal(await page.locator(`[data-edit="${quote.id}"]`).count(),0);
 assert.equal(await source.locator('a').count(),0);
 await page.locator('[data-next]').click();await page.waitForFunction(()=>document.querySelector('.pdf-controls').textContent.includes('Page 2 of 2')&&document.querySelector('[data-pdf-url]').dataset.renderState==='ready');
 await source.hover();await page.clock.runFor(400);assert.match(await page.locator('.pdf-controls').textContent(),/Page 2 of 2/);
 await source.focus();await page.clock.runFor(400);assert.match(await page.locator('.pdf-controls').textContent(),/Page 2 of 2/);
 await source.click();await page.waitForFunction(()=>document.querySelector('.pdf-controls').textContent.includes('Page 1 of 2')&&document.querySelector('.pdf-highlight-active'));
 await source.click();await page.keyboard.type('Cannot edit the source');
 assert.equal(await page.locator('[data-rich-editor]').count(),0);
 // Backspace at the comment boundary must not merge it into the locked quote.
 const commentId=await page.evaluate(()=>{const b=JSON.parse(localStorage.getItem('athens.local.v1')).pages.find(p=>p.id==='paper').blocks;return b[b.findIndex(b=>b.pdfQuote)+1].id;});
 await page.locator(`.main-scroll [data-edit="${commentId}"]`).click();
 await page.locator('[data-rich-editor]').evaluate(el=>el.athensEditor.commands.setTextSelection(1));await page.keyboard.press('Backspace');
 assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem('athens.local.v1')).pages.find(p=>p.id==='paper').blocks.find(b=>b.id===id).text,quote.id),quote.text);
 await main.click({position:{x:4,y:10}});await page.locator('[data-rich-editor]').evaluate(el=>el.athensEditor.commands.setTextSelection(el.athensEditor.state.doc.content.size-1));await page.keyboard.press('Delete');
 assert.equal(await page.locator('.main-scroll [data-pdf-reference]').count(),1);
 await page.locator('.main-scroll h1').click();
 // Reopen the original reader from a reference with the panel closed.
 await page.locator('#close-panel').click();await source.hover();await page.clock.runFor(400);assert.equal(await page.locator('.right-panel').count(),0);
 await source.focus();await page.clock.runFor(400);assert.equal(await page.locator('.right-panel').count(),0);
 await source.click();await page.waitForFunction(()=>document.querySelector('.right-panel .pdf-highlight-active'));
 await page.locator('.main-scroll [data-link="Target"]').click();
 await side.click({position:{x:4,y:10}});await page.keyboard.press('Meta+a');await page.keyboard.type('Updated linked reference [[Target]]');
 await page.waitForFunction(()=>document.querySelector('.main-scroll .reference-text')?.textContent.includes('Updated linked reference'));
 // Nested notes must appear live under the linked parent, without blur or a save timer.
 await page.keyboard.press('End');await page.keyboard.press('Enter');await page.keyboard.press('Tab');await page.keyboard.type('Child note updates live');
 await page.waitForFunction(()=>document.querySelector('.main-scroll .references')?.textContent.includes('Child note updates live'));
 await page.keyboard.press('Enter');await page.keyboard.press('Tab');await page.keyboard.type('Nested detail');
 await page.waitForFunction(()=>document.querySelector('.main-scroll .references')?.textContent.includes('Nested detail'));
 await page.keyboard.press('Meta+a');await page.keyboard.type('Changed nested detail');
 await page.waitForFunction(()=>document.querySelector('.main-scroll .references')?.textContent.includes('Changed nested detail'));
 await page.locator('#toggle-left').click();assert.equal(await page.locator('.sidebar').isVisible(),false);
 assert.equal(await page.locator('#toggle-left').getAttribute('aria-expanded'),'false');
 await page.locator('#toggle-left').click();assert.equal(await page.locator('.sidebar').isVisible(),true);
 assert.equal(await page.locator('#toggle-left').getAttribute('aria-expanded'),'true');
 await page.locator('#toggle-left').click();await page.reload();await page.locator('#toggle-left').waitFor();assert.equal(await page.locator('.sidebar').isVisible(),false);
 await page.locator('#toggle-left').click();assert.equal(await page.locator('.sidebar').isVisible(),true);
 await page.reload();await page.locator('#toggle-left').waitFor();assert.equal(await page.locator('.sidebar').isVisible(),true);

 // Save failures stay quiet until a minute has elapsed and clear on recovery.
 await page.evaluate(()=>{window.realSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='athens.local.v1')throw Error('full');return window.realSet.call(this,k,v);};});
 await page.locator('[data-edit="start"]').click();await page.keyboard.press('End');await page.keyboard.type(' unsaved');await page.clock.fastForward(59000);assert.equal(await page.locator('.save-state').isVisible(),false);await page.clock.fastForward(2000);assert.equal(await page.locator('.save-state').isVisible(),true);
 await page.evaluate(()=>Storage.prototype.setItem=window.realSet);await page.locator('.save-state').click();assert.equal(await page.locator('.save-state').isVisible(),false);
 assert.deepEqual(errors,[]);console.log('Passed read-only PDF references, click-only navigation and reader reopening, quote/comment boundary protection, selection-to-comment, note sync, search focus, sidebar and save-status checks.');
}finally{await browser?.close();server.kill();}
