// Exercise the real browser runtimes independently of the inline UI.
import {chromium,webkit} from 'playwright';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import net from 'node:net';
import assert from 'node:assert/strict';
const probe=net.createServer();probe.listen(0,'127.0.0.1');await once(probe,'listening');const port=probe.address().port;await new Promise(r=>probe.close(r));
const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:String(port),ATHENS_WORKSPACE_FILE:`.local/test-workspaces/runtime-${process.pid}.json`},stdio:['ignore','pipe','inherit']});let browser;
try{
 await once(server.stdout,'data');browser=await(process.env.LEARNING_BROWSER==='webkit'?webkit:chromium).launch();const page=await browser.newPage();let probes=0;
 await page.route('**/api/private-probe',r=>{probes++;return r.fulfill({body:'private'});});
 await page.goto(`http://127.0.0.1:${port}/learning-model.js`);
 const run=options=>page.evaluate(async options=>{const {runExercise}=await import('/learning-runner.js');const events=[];await runExercise({...options,onEvent:e=>events.push(e)}).done;return events;},options);
 for(const language of ['javascript','python']){
  const py=language==='python';
  let events=await run({language,mode:'compile',code:py?'print("do not run")':'console.log("do not run")'});assert.equal(events.at(-1).ok,true);assert.equal(events.filter(e=>e.type==='log').length,0);
  events=await run({language,mode:'compile',code:py?'if True print(1)':'function bad( {'});assert.match(events.at(-1).text,/SyntaxError/);
  events=await run({language,mode:'check',code:py?'def double(x):\n    return x * 2':'function double(x) { return x * 2; }',tests:[{name:'double',expression:'double(3)',expected:'6'}]});assert.equal(events.at(-1).ok,true);
  events=await run({language,code:py?'while True:\n    pass':'while(true){}',timeout:500});assert.match(events.at(-1).text,/Stopped after/);
 }
 const result=await run({language:'python',code:'from collections import Counter\nimport math\nprint(Counter("banana")["a"], math.factorial(5))'});assert.equal(result.at(-1).ok,true);assert.equal(result.find(e=>e.type==='log').text,'3 120');
 const blocked=await run({language:'python',code:`from js import XMLHttpRequest\ntry:\n    r = XMLHttpRequest.new()\n    r.open("GET", "http://127.0.0.1:${port}/api/private-probe", False)\n    r.send()\nexcept Exception:\n    print("blocked")`});assert.equal(probes,0);assert.equal(blocked.find(e=>e.type==='log').text,'blocked');
 console.log('JavaScript and Pyodide passed: compile without execution, syntax errors, checks, timeouts, Python standard library and private endpoint isolation.');
}finally{await browser?.close();server.kill();}
