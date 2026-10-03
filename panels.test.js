import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PanelLayout} from './panels.js';
test('opening stacks newest first, deduplicates, and respects the source column',()=>{
 const layout=new PanelLayout();layout.open('a');layout.open('b');layout.open('a');
 assert.equal(layout.columns.length,1);assert.deepEqual(layout.pages,['b','a']);
 const first=layout.columns[0].id;layout.move('b',{columnId:first,newColumn:true});
 const second=layout.columnFor('b').id;layout.open('c',second);
 assert.deepEqual(layout.columns.map(c=>c.pages),[['a'],['c','b']]);
 layout.open('d');assert.deepEqual(layout.columns[0].pages,['d','a']);
});
test('moving between stacks removes empty columns and preserves page uniqueness',()=>{
 const layout=new PanelLayout();layout.open('a');layout.open('b');layout.open('c');
 const first=layout.columns[0].id;layout.move('b',{columnId:first,newColumn:true,edge:'left'});
 assert.deepEqual(layout.columns.map(c=>c.pages),[['b'],['c','a']]);
 layout.move('b',{columnId:first,before:'a'});
 assert.equal(layout.columns.length,1);assert.deepEqual(layout.pages,['c','b','a']);
 layout.move('a',{columnId:first,before:'c'});assert.deepEqual(layout.pages,['a','c','b']);
 layout.move('a',{columnId:first,before:'a'});assert.deepEqual(layout.pages,['a','c','b']);
 layout.prune(new Set(['a']));assert.deepEqual(layout.pages,['a']);
 layout.move('a',{columnId:first,newColumn:true});assert.equal(layout.columns.length,1);
 layout.remove('a');assert.equal(layout.columns.length,0);
});
