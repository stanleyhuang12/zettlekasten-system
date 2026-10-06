import test from 'node:test';
import assert from 'node:assert/strict';
import {blockDrop} from './block-drag.js';
const tree=()=>[{id:'a',depth:0},{id:'b',depth:1},{id:'c',depth:0},{id:'d',depth:1}];
test('move a tree after the entire target tree',()=>{const blocks=tree();blockDrop(blocks,'a',blocks,'c',true)();assert.deepEqual(blocks.map(b=>b.id),['c','d','a','b']);});
test('reject self, descendants and unchanged position',()=>{const blocks=tree();for(const id of ['a','b'])assert.equal(blockDrop(blocks,'a',blocks,id,true),null);assert.equal(blockDrop(blocks,'a',blocks,'c',false),null);});
test('move across pages preserving relative depth and metadata',()=>{const source=tree(),destination=[{id:'x',depth:0},{id:'y',depth:1}];source[0].text='**Keep formatting**';blockDrop(source,'a',destination,'y',false)();assert.deepEqual(source.map(b=>b.id),['c','d']);assert.deepEqual(destination.map(b=>[b.id,b.depth]),[['x',0],['a',1],['b',2],['y',1]]);assert.equal(destination[1].text,'**Keep formatting**');});
