import test from 'node:test';
import assert from 'node:assert/strict';
import {graphData,neighborhood,tick,layoutNodes,visibleLabels} from './graph.js';
const page=(title,...texts)=>({title,blocks:texts.map(text=>({text}))});

test('graph counts unique relationships and includes unresolved and isolated pages',()=>{
  const g=graphData([page('A','[[B]] [[B]] [[A]] {{[[TODO]]}}','[[Missing]]'),page('B','[[A]]'),page('Isolated')]);
  assert.equal(g.edges.length,2);
  assert.deepEqual(g.nodes.map(n=>[n.title,n.exists,n.degree]),[['A',true,2],['B',true,1],['Isolated',true,0],['Missing',false,1]]);
});
test('neighborhood follows incoming and outgoing connections to the selected depth',()=>{
  const g=graphData([page('A','[[B]]'),page('B','[[C]]'),page('C'),page('D')]);
  assert.deepEqual([...neighborhood(g,'C',1)].sort(),['B','C']);
  assert.deepEqual([...neighborhood(g,'C',2)].sort(),['A','B','C']);
  assert.deepEqual([...neighborhood(g,'D',2)],['D']);
});
test('force layout separates coincident nodes and keeps dragged nodes fixed',()=>{
  const a={x:0,y:0,vx:0,vy:0,fixed:true},b={x:0,y:0,vx:0,vy:0};
  for(let i=0;i<300;i++)tick([a,b],[{a,b}]);
  assert.equal(a.x,0);assert.equal(a.y,0);
  assert.ok(Number.isFinite(b.x)&&Number.isFinite(b.y));
  assert.ok(Math.hypot(b.x,b.y)>50);
  tick([],[]);
});

test('many pages share one hub, with no duplicated spokes',()=>{
  const g=graphData(Array.from({length:12},(_,i)=>page(`Page ${i}`,'[[Shared]] [[Shared]]')));
  assert.equal(g.nodes.filter(n=>n.title==='Shared').length,1);
  assert.equal(g.edges.length,12);
  const nodes=layoutNodes(g),hub=nodes.find(n=>n.title==='Shared');
  assert.equal(hub.degree,12);
  assert.ok(Math.hypot(hub.x-hub.cx,hub.y-hub.cy)<.001);
  for(const n of nodes.filter(n=>n!==hub))assert.ok(Math.hypot(n.x-hub.x,n.y-hub.y)>240);
});
test('spacing spreads components and remains finite after settling',()=>{
  const g=graphData([page('Hub','[[A]] [[B]]'),page('Separate','[[C]]'),page('Alone')]);
  const nodes=layoutNodes(g,1),spread=layoutNodes(g,2);
  const distance=ns=>Math.hypot(ns[0].x-ns[1].x,ns[0].y-ns[1].y);
  assert.ok(distance(spread)>distance(nodes)*1.9);
  const byTitle=new Map(nodes.map(n=>[n.title,n]));
  const edges=g.edges.map(e=>({a:byTitle.get(e.source),b:byTitle.get(e.target)}));
  for(let i=0;i<100;i++)tick(nodes,edges,.5);
  assert.ok(nodes.every(n=>Number.isFinite(n.x)&&Number.isFinite(n.y)));
});
test('labels prioritize shared hubs and reveal neighbors on zoom',()=>{
  const nodes=[{title:'Shared',degree:10,x:0,y:0},{title:'Leaf page',degree:1,x:40,y:0}];
  assert.deepEqual([...visibleLabels(nodes,{x:0,y:0,k:.5},800,600)],['Shared']);
  assert.equal(visibleLabels(nodes,{x:0,y:0,k:3},800,600).size,2);
});

test('title variants converge on the existing shared page without changing saved notes',()=>{
  const pages=[page('Topic'),page('A','[[topic]] [[ Topic ]]'),page('B','[[TOPIC]]')];
  const before=JSON.stringify(pages),g=graphData(pages);
  assert.equal(g.nodes.length,3);assert.equal(g.edges.length,2);
  assert.equal(g.nodes.find(n=>n.title==='Topic').degree,2);
  assert.equal(JSON.stringify(pages),before);
});
test('sparse overview hides single-use unresolved pages but retains shared hubs',async()=>{
  const {filterGraph}=await import('./graph.js');
  const g=graphData([page('A','[[Shared]] [[Single use]]'),page('B','[[Shared]]'),page('Unlinked')]);
  const overview=filterGraph(g);
  assert.deepEqual(overview.nodes.map(n=>n.title),['A','B','Shared']);
  assert.equal(overview.edges.length,2);
  assert.ok(filterGraph(g,{leaves:true}).nodes.some(n=>n.title==='Single use'));
  assert.ok(filterGraph(g,{focus:'A'}).nodes.some(n=>n.title==='Single use'));
  assert.ok(filterGraph(g,{query:'Single'}).nodes.some(n=>n.title==='Single use'));
  assert.ok(filterGraph(g,{orphans:false}).nodes.some(n=>n.title==='Unlinked'));
});
