import test from 'node:test';
import assert from 'node:assert/strict';
import {daySegments} from './mac-calendar.js';
import {calendarConfig, calendarHandler} from './calendar-server.js';

test('Mac calendar events use local dates and exclusive end times',()=>{
  const start=new Date(2026,2,7), next=new Date(2026,2,8), last=new Date(2026,2,9);
  const result=daySegments([
    {title:'Overnight',start:+new Date(2026,2,7,23,45)/1000,end:+new Date(2026,2,8,8)/1000,allDay:false},
    {title:'Sunday',start:+next/1000,end:+last/1000,allDay:true}
  ],[start,next,last]);
  assert.deepEqual(result.get(+start),[{title:'Overnight',from:1425,to:1440,allDay:false}]);
  assert.equal(result.get(+next)[0].to,480);
  assert.equal(result.get(+next)[1].allDay,true);
  assert.deepEqual(result.get(+last),[]);
});

test('Calendar API only allows local same-origin requests and bounded lookups',async()=>{
  const calls=[];
  const handler=calendarHandler({config:{mac:true},run:async args=>{calls.push(args);return {events:[]};}});
  const headers={host:'localhost:3000',origin:'http://localhost:3000','x-athens-calendar':'1'};
  const week={action:'week',id:'personal',start:0,end:604800};
  async function request(body,overrides={},method='POST'){
    let status;
    const req=Object.assign([JSON.stringify(body)],{headers:{...headers,...overrides},method});
    await handler(req,{writeHead(code,h){status=code;assert.equal(h['Cache-Control'],'no-store');},end(){}},'/api/calendar/mac');
    return status;
  }
  assert.equal(await request(week,{origin:'https://example.org'}),403);
  assert.equal(await request(week,{origin:undefined}),403);
  assert.equal(await request(week,{'x-athens-calendar':''}),403);
  assert.equal(await request(week,{host:'example.org',origin:'http://example.org'}),403);
  assert.equal(await request(week,{},'GET'),403);
  assert.equal(await request({...week,end:900000}),400);
  assert.equal(await request({...week,id:''}),400);
  assert.equal(await request({action:'write'}),400);
  assert.equal(await request({action:'list'}),200);
  assert.equal(await request(week),200);
  assert.deepEqual(calls,[['list'],['week','personal','0','604800']]);
});

test('only a public web client ID is exposed by Google setup',()=>{
  assert.equal(calendarConfig({ATHENS_GOOGLE_CLIENT_ID:'secret'}).clientId,'');
  const id='test-abc.apps.googleusercontent.com';
  assert.equal(calendarConfig({ATHENS_GOOGLE_CLIENT_ID:id}).clientId,id);
});
