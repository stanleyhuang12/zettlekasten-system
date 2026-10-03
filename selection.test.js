import test from 'node:test';
import assert from 'node:assert/strict';
import {selectedSubtrees,removeSelected} from './selection.js';
const blocks=[{id:'a',depth:0},{id:'b',depth:1},{id:'c',depth:2},{id:'d',depth:1},{id:'e',depth:0},{id:'f',depth:0}];
test('selection includes collapsed descendants and deduplicates overlapping subtrees',()=>{
  assert.deepEqual([...selectedSubtrees(blocks,new Set(['a','b']))],['a','b','c','d']);
});
test('nonadjacent subtree deletion preserves unselected siblings and source data',()=>{
  const remaining=removeSelected(blocks,new Set(['b','f']));
  assert.deepEqual(remaining.map(b=>b.id),['a','d','e']);
  assert.deepEqual(remaining.map(b=>b.depth),[0,1,0]);assert.equal(blocks.length,6);
});
test('empty, stale and all-block selections are safe',()=>{
  assert.deepEqual(removeSelected(blocks,new Set(['missing'])),blocks);
  assert.deepEqual(removeSelected(blocks,new Set(blocks.map(b=>b.id))),[]);
});
