import test from 'node:test';
import assert from 'node:assert/strict';
import {block,links,backlinks,indent,validData} from './model.js';
test('links and backlinks resolve exact page names',()=>{const b=block('See [[Ideas]] and [[Daily notes]].');assert.deepEqual(links(b.text),['Ideas','Daily notes']);const pages=[{id:'p',title:'Home',blocks:[b]}];assert.equal(backlinks(pages,'Ideas')[0].block,b);assert.equal(backlinks(pages,'Idea').length,0);});
test('indenting moves the complete subtree and respects the previous level',()=>{const b=[block('a'),block('b'),block('child',1),block('sibling')];indent(b,1,1);assert.deepEqual(b.map(x=>x.depth),[0,1,2,0]);indent(b,1,-1);assert.deepEqual(b.map(x=>x.depth),[0,0,1,0]);indent(b,0,1);assert.equal(b[0].depth,0);});
test('backup validation rejects broken structures',()=>{assert.ok(validData({version:1,pages:[{id:'p',title:'Home',blocks:[block('hello')]}]}));assert.ok(!validData({version:1,pages:[]}));assert.ok(!validData({version:1,pages:[{id:'p',title:'Home',blocks:[{id:'b',text:'x',depth:-1}]}]}));});
test('task markers do not become graph pages but ordinary links remain',()=>{assert.deepEqual(links('{{[[TODO]]}} Read [[Notes]]'),['Notes']);assert.deepEqual(links('{{[[DONE]]}} Read [[Notes]]'),['Notes']);});

test('daily feed orders calendar days, recognizes imports, and excludes future/non-journal pages',async()=>{
 const {dailyPages}=await import('./model.js');
 const pages=[
  {id:'old',title:'December 31, 2025',daily:true},
  {id:'normal',title:'2026',daily:false},
  {id:'future',title:'January 3, 2026',daily:true},
  {id:'today',title:'January 2, 2026'},
  {id:'import',title:'Custom journal title',sourceFile:'journals/2026_01_01.md'},
  {id:'invalid',title:'2025-02-30',daily:true},
  {id:'undated',title:'Thoughts',daily:true}
 ];
 assert.deepEqual(dailyPages(pages,new Date(2026,0,2)).map(p=>p.id),['today','import','old']);
 assert.deepEqual(pages.map(p=>p.id),['old','normal','future','today','import','invalid','undated']);
});

 test('page icons reflect the content type', async () => {
 const {pageIconName}=await import('./model.js');
 assert.equal(pageIconName({title:'Notes'}),'page');
 assert.equal(pageIconName({title:'Ada',kind:'person'}),'person');
 assert.equal(pageIconName({title:'People'}),'person');
 assert.equal(pageIconName({daily:true}),'calendar');
 assert.equal(pageIconName({sourceFile:'journals/2026_10_02.md'}),'calendar');
 assert.equal(pageIconName({article:{}}),'book');
 assert.equal(pageIconName({source:{type:'google-doc'}}),'pages');
 });
