import {chromium,webkit} from 'playwright';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import assert from 'node:assert/strict';

const dir=await mkdtemp(path.join(os.tmpdir(),'athens-calendar-test-'));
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
      const page=await browser.newPage(), errors=[], requests=[];
      page.setDefaultTimeout(5500);
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/api/logseq-import',r=>r.fulfill({status:404}));
      await page.route('**/api/calendar/config',r=>r.fulfill({json:{mac:true}}));
      let denied=true;
      await page.route('**/api/calendar/mac',r=>{
        const body=r.request().postDataJSON();
        requests.push(body);
        if(denied)return r.fulfill({status:403,json:{error:'Allow access first'}});
        if(body.action==='list')return r.fulfill({json:{calendars:[{id:'one',name:'My calendar',account:'Google'}]}});
        const {start}=body;
        return r.fulfill({json:{events:[
          {title:'Planning <meeting>',start:start+9*3600,end:start+10*3600,allDay:false},
          {title:'Day off',start,end:start+86400,allDay:true}
        ]}});
      });
      await page.goto('http://localhost:'+port);
      const click=selector=>page.locator(selector).click();
      const enter=()=>click('[data-view="calendar"]');
      await enter();
      await click('[data-cal="add"]');
      await page.locator('.cal-dialog [name="title"]').fill('Local only');
      await click('.cal-dialog [value="save"]');
      await click('[data-cal="sync"]');
      await page.locator('[data-list]').waitFor();
      assert.equal(requests.length,0);
      await click('[data-list]');
      await page.getByText('Allow access first').waitFor();
      denied=false;
      await click('[data-list]');
      await page.locator('[name=calendar]').selectOption('one');
      await click('[data-use]');
      await page.locator('.cal-allday').waitFor();
      assert.equal(requests.at(-1).id,'one');
      const first=requests.at(-1).start;
      assert.equal(await page.locator('.cal-remote').count(),2);
      await click('.cal-day-column .cal-remote');
      assert.equal(await page.locator('.cal-dialog h2').textContent(),'Planning <meeting>');
      await click('.cal-dialog [aria-label=Close]');
      await click('[data-cal=next]');
      await page.locator('.cal-allday').waitFor();
      assert.ok(requests.at(-1).start>first);
      await page.reload();
      await enter();
      await page.locator('.cal-allday').waitFor();
      assert.equal(requests.at(-1).start,first);
      assert.equal(requests.filter(r=>r.action==='list').length,2);
      await click('[data-cal=manage]');
      await click('[data-disconnect]');
      assert.equal(await page.locator('.cal-remote').count(),0);
      assert.equal(await page.evaluate(()=>localStorage.getItem('athens.calendar.mac')),null);
      assert.equal(await page.locator('[data-event]').count(),1);
      // The optional direct Google flow must not publish a local event on sign-in.
      const googleRequests=[];
      await page.route('https://accounts.google.com/gsi/client',r=>r.fulfill({
        contentType:'application/javascript',
        body:`window.google={accounts:{oauth2:{initTokenClient:opts=>({requestAccessToken:()=>opts.callback({scope:opts.scope,access_token:"fake"})})}}};`
      }));
      await page.route('https://www.googleapis.com/calendar/**',r=>{
        googleRequests.push(r.request().method());
        return r.fulfill({json:{items:[]}});
      });
      await click('[data-cal=sync]');
      await click('.cal-connect summary');
      await page.locator('.cal-google [name=client]').fill('test.apps.googleusercontent.com');
      const loaded=page.waitForResponse(r=>r.url().includes('www.googleapis.com/calendar/'));
      await click('.cal-google button');
      await loaded;
      await page.getByRole('button',{name:'Google Calendar ▾'}).waitFor();
      assert.deepEqual(googleRequests,['GET']);
      assert.deepEqual(errors,[]);
      console.log(engine.name(),'calendar passed');
    } finally {await browser.close();}
  }
} finally {
  server.kill();
  await rm(dir,{recursive:true,force:true});
}
