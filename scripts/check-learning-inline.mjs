import {chromium,webkit} from 'playwright';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import net from 'node:net';
import assert from 'node:assert/strict';
const probe=net.createServer();probe.listen(0,'127.0.0.1');await once(probe,'listening');const port=probe.address().port;await new Promise(r=>probe.close(r));
const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:String(port),ATHENS_WORKSPACE_FILE:`.local/test-workspaces/inline-${process.pid}.json`},stdio:['ignore','pipe','inherit']});
let browser;
const lesson={language:'python',title:'Practice bubble sort',brief:'Implement bubble_sort(values). Return a sorted copy of the numbers in ascending order, leaving the input unchanged.',goals:['Practice adjacent comparisons.'],starterCode:'def bubble_sort(values):\n    pass\n\nprint(bubble_sort([3, 1, 2]))',tests:[{name:'Sorts numbers',expression:'bubble_sort([3,1,2])',expected:'[1,2,3]'},{name:'Empty input',expression:'bubble_sort([])',expected:'[]'}],references:[{label:'Python lists',url:'https://docs.python.org/3/tutorial/datastructures.html'}]};
try{
 await once(server.stdout,'data');browser=await(process.env.LEARNING_BROWSER==='webkit'?webkit:chromium).launch();const page=await browser.newPage({viewport:{width:1400,height:1100}}),errors=[],requests=[];page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/logseq-import',r=>r.fulfill({status:404,body:''}));
 await page.route('**/api/learning/tutor',r=>{const body=r.request().postDataJSON();requests.push(body);return r.fulfill({json:body.action==='assess'?{assessment:{ready:!body.context.includes('Bubble sort')||body.reasoning.some(t=>t.role==='learner'&&t.text.includes('repeat')),message:body.reasoning.some(t=>t.role==='learner'&&t.text.includes('repeat'))?'Your revised reasoning addresses the stopping condition.':'Trace one pass on [3, 2, 1]. Is the whole list sorted?'}}:body.action==='scaffold'?{lesson:body.language==='python'?lesson:{...lesson,language:'javascript',starterCode:'function bubbleSort(values) {\n}\n',tests:[{name:'Sorts numbers',expression:'bubbleSort([3,1,2])',expected:'[1,2,3]'}]}}:{message:'What should you compare on one pass?'}});});
 await page.addInitScript(()=>{if(window!==top||localStorage.getItem('athens.local.v1'))return;localStorage.setItem('athens.local.v1',JSON.stringify({version:1,pages:[{id:'notes',title:new Date().toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}),daily:true,blocks:[{id:'private',text:'Unrelated private budget notes',depth:0},{id:'bubble',text:'# Bubble sort',depth:0},{id:'note',text:'Adjacent comparisons move larger values toward the end. One pass always sorts the list.',depth:1},{id:'practice',text:'',depth:1},{id:'other',text:'# Recursion',depth:0},{id:'second',text:'',depth:1}]}]}));});
 await page.goto(`http://127.0.0.1:${port}`);
 await page.locator('[data-edit="practice"]').click();await page.keyboard.type('/interactive-code-learn');await page.keyboard.press('Enter');
 const host=page.locator('[data-inline-learning="practice"]'),code=host.getByRole('textbox',{name:'Exercise code'}),output=host.locator('[data-output]');await host.locator('[data-reasoning]').waitFor();
 assert.equal(await code.count(),0);assert.equal(requests[0].action,'assess');
 await host.locator('[data-reasoning]').fill('One pass is enough.');await host.locator('[data-assess]').click();await host.locator('[data-assess]:enabled').waitFor();assert.equal(await code.count(),0);
 await page.reload();await host.locator('[data-reasoning]').waitFor();assert.equal(requests.length,2);
 await host.locator('[data-reasoning]').fill('I need to repeat passes until no swaps occur, because a pass only places the largest remaining value.');await host.locator('[data-assess]').click();await host.getByRole('button',{name:'Generate scaffold',exact:true}).waitFor();
 assert.equal(await code.count(),0);await host.locator('[data-generate]').click();await code.waitFor();assert.match(requests.at(-1).reasoning.find(t=>t.role==='learner'&&t.text.includes('repeat')).text,/repeat/);
 assert.equal(await page.locator('dialog').count(),0);assert.equal(requests.length,4);assert.match(requests[0].context,/Bubble sort/);assert.match(requests[0].context,/Adjacent comparisons/);assert.doesNotMatch(requests[0].context,/private budget|Recursion/);
 assert.equal(await host.locator('.inline-learn-help').getAttribute('open'),null);
 assert.equal(await host.evaluate(el=>el.closest('[data-block]').style.getPropertyValue('--depth')),'1');
 await host.locator('[data-run="compile"]').click();await output.filter({hasText:'Syntax check passed'}).waitFor({timeout:60000});assert.equal(requests.length,4);
 await host.locator('[data-run="check"]').click();await output.filter({hasText:'0/2 checks passed'}).waitFor({timeout:60000});assert.equal(requests.length,4);
 await code.click();await page.keyboard.press('ControlOrMeta+a');await page.keyboard.insertText('def bubble_sort(values):\n    return sorted(values)\n');
 await host.locator('[data-run="check"]').click();await output.filter({hasText:'2/2 checks passed'}).waitFor({timeout:60000});
 await host.locator('.inline-learn-help summary').click();await host.locator('[data-coach="hint"]').click();await host.locator('[data-feedback]').filter({hasText:'one pass'}).waitFor();assert.equal(requests.length,5);
 // Editing notes triggers whole-outline renders without discarding the embedded editor.
 await page.locator('[data-edit="note"]').click();await page.keyboard.press('End');await page.keyboard.press('Enter');await page.keyboard.type('One pass is not enough.');await page.keyboard.press('Escape');
 await code.waitFor();assert.match(await code.innerText(),/return sorted/);
 await code.click();await page.keyboard.press('ControlOrMeta+End');await page.keyboard.insertText('# my attempt');await page.keyboard.press('ControlOrMeta+z');assert.doesNotMatch(await code.innerText(),/my attempt/);
 await page.keyboard.press('Shift+ArrowUp');assert.equal(await page.locator('.block-selected').count(),0);
 await host.locator('[data-collapse]').click();assert.equal(await host.locator('[data-code]').isVisible(),false);await host.locator('[data-collapse]').click();await code.waitFor();
 // Separate section, separate practice block and context.
 await page.locator('[data-edit="second"]').click();await page.keyboard.type('/interactive-code-learn');await page.keyboard.press('Enter');await page.locator('[data-inline-learning="second"]').getByRole('button',{name:'Generate scaffold',exact:true}).click();await page.locator('[data-inline-learning="second"] [data-code]').waitFor();assert.match(requests.at(-1).context,/Recursion/);assert.doesNotMatch(requests.at(-1).context,/Bubble sort/);
 await host.locator('select[data-language]').selectOption('javascript');await host.locator('[data-generate]').click();await host.locator('[data-reasoning]').fill('I repeat passes until no swaps occur.');await host.locator('[data-assess]').click();await host.getByRole('button',{name:'Generate scaffold',exact:true}).click();await code.waitFor();assert.equal(requests.at(-1).language,'javascript');await host.locator('select[data-language]').selectOption('python');assert.match(await code.innerText(),/return sorted/);
 const callCount=requests.length;await page.reload();await code.waitFor();assert.match(await code.innerText(),/return sorted/);assert.equal(requests.length,callCount,'Reload never repeats automatic LLM generation');
 await host.locator('[data-after]').click();await page.keyboard.type('I can now explain a pass.');await page.keyboard.press('Home');await page.keyboard.press('Backspace');assert.equal(await page.locator('[data-inline-learning="practice"]').count(),1,'Backspace cannot merge away a session');await page.keyboard.press('Escape');
 await page.screenshot({path:'.local/learning-inline.png'});await page.setViewportSize({width:600,height:900});assert.ok(await host.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 await host.locator('.inline-learn-header strong').click();assert.equal(await page.locator('[data-block="practice"]').evaluate(el=>el.classList.contains('block-selected')),true);await page.keyboard.press('Delete');assert.equal(await host.count(),0);await page.keyboard.press('ControlOrMeta+z');await code.waitFor();assert.match(await code.innerText(),/return sorted/);
 await page.locator('[data-bullet="practice"]').click();await page.keyboard.press('Backspace');assert.equal(await host.count(),0);await page.keyboard.press('ControlOrMeta+z');await code.waitFor();assert.match(await code.innerText(),/return sorted/);
 await code.click();await page.keyboard.press('ControlOrMeta+End');await page.keyboard.insertText('# temporary');await page.keyboard.press('Backspace');assert.equal(await host.count(),1);
 assert.deepEqual(errors,[]);console.log('Inline learning passed: nested context, conception gate, rejected misconception, correction and transcript persistence, no popup, local Python checks, optional hints, surrounding editing, native undo/selection, independent sessions, language switching, persistence, merge protection, mobile.');
}finally{await browser?.close();server.kill();}
