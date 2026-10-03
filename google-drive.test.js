import test from 'node:test';
import assert from 'node:assert/strict';
import {documentPage,createDriveClient,DRIVE_SCOPE} from './google-drive.js';
import {validData} from './model.js';
const paragraph=(text,style='NORMAL_TEXT',bullet)=>({paragraph:{elements:[{textRun:{content:text+'\n'}}],paragraphStyle:{namedStyleType:style},...(bullet?{bullet}:{})}});
test('imports nested tabs, headings, lists and table cells without losing text',()=>{
 const doc={documentId:'abc',title:'Notes',tabs:[{tabProperties:{title:'First'},documentTab:{body:{content:[paragraph('Heading','HEADING_1'),paragraph('Body'),paragraph('Nested','NORMAL_TEXT',{nestingLevel:2}),{table:{tableRows:[{tableCells:[{content:[paragraph('Cell')]}]}]}}]}},childTabs:[{tabProperties:{title:'Second'},documentTab:{body:{content:[paragraph('Child text')]}}}]}]};
 const p=documentPage(doc,[{title:'Notes'}]);assert.equal(p.title,'Notes (Google Docs 2)');assert.equal(p.source.id,'abc');assert.equal(p.source.url,'https://docs.google.com/document/d/abc/edit');
 assert.deepEqual(p.blocks.map(b=>b.text),['First','Heading','Body','Nested','Table','Row 1','Column 1','Cell','Second','Child text']);
 assert.ok(validData({version:1,pages:[p]}));p.blocks.forEach((b,i)=>assert.ok(b.depth<=(i?p.blocks[i-1].depth+1:0)));
});
test('legacy body, blank documents, links and image placeholders remain valid',()=>{
 const p=documentPage({documentId:'a',body:{content:[{paragraph:{elements:[{textRun:{content:'Link',textStyle:{link:{url:'https://example.com'}}}},{inlineObjectElement:{inlineObjectId:'i'}}]}}]}});
 assert.match(p.blocks[0].text,/https:\/\/example.com/);assert.match(p.blocks[0].text,/Image/);assert.equal(documentPage({documentId:'b'}).blocks.length,1);
});
test('search escapes Drive query syntax and paginates; credentials use headers only',async()=>{
 const calls=[];const c=createDriveClient(async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>({files:[],nextPageToken:'next'})};});
 c.authorize({access_token:'secret',scope:DRIVE_SCOPE,expires_in:3600});await c.list("O'Reilly\\notes",'cursor');await c.document('doc/id');
 const url=new URL(calls[0].url);assert.ok(url.searchParams.get('q').includes("O\\'Reilly\\\\notes"));assert.equal(url.searchParams.get('pageToken'),'cursor');assert.equal(calls[0].options.headers.Authorization,'Bearer secret');assert.ok(!calls[0].url.includes('secret'));assert.match(calls[1].url,/doc%2Fid\?includeTabsContent=true/);
 c.disconnect();assert.equal(c.connected,false);await assert.rejects(c.list(),/expired/);
});
test('denied scope and expired or unauthorized tokens cannot access documents',async()=>{
 const c=createDriveClient(async()=>({ok:false,status:401}));assert.throws(()=>c.authorize({access_token:'x',scope:'other'}),/not granted/);
 c.authorize({access_token:'x',scope:DRIVE_SCOPE,expires_in:3600});await assert.rejects(c.list(),/expired/);assert.equal(c.connected,false);
 c.authorize({access_token:'x',scope:DRIVE_SCOPE,expires_in:1});await assert.rejects(c.list(),/expired/);
});
test('permission and network failures are actionable',async()=>{
 for(const [fetcher,message] of [[async()=>({ok:false,status:403}),/APIs are enabled/],[async()=>{throw Error('network');},/connection/]]){
 const c=createDriveClient(fetcher);c.authorize({access_token:'x',scope:DRIVE_SCOPE,expires_in:3600});await assert.rejects(c.profile(),message);
 }
});
