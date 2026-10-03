import {test} from 'node:test';
import assert from 'node:assert/strict';
import {panelWidths,panelLimits} from './resize.js';

test('sidebars can expand beyond the old fixed caps',()=>{
  assert.deepEqual(panelWidths(1800,{left:600,right:850},true),{left:600,right:850});
  assert.deepEqual(panelWidths(1280,{left:1000,right:380},false),{left:1000,right:0});
});
test('hidden navigation makes its space available to the right panel',()=>{
  const widths=panelWidths(1280,{left:500,right:1000},true,false);
  assert.deepEqual(widths,{left:0,right:1000});
  assert.deepEqual(panelLimits(1280,widths,'right'),{min:200,max:1000});
});
test('window contraction preserves space for the editor and both panels',()=>{
  const widths=panelWidths(701,{left:600,right:850},true);
  assert.deepEqual(widths,{left:221,right:200});
  assert.equal(701-widths.left-widths.right,280);
});
test('drag limits preserve the other panel’s current width',()=>{
  const widths=panelWidths(1280,{left:232,right:380},true);
  assert.deepEqual(panelLimits(1280,widths,'left'),{min:180,max:620});
  assert.deepEqual(panelLimits(1280,widths,'right'),{min:200,max:768});
});
