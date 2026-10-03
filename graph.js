import {referenceIndex,referenceColor} from './tags.js';
import {links} from './model.js';

const graphKey=title=>title.trim().normalize('NFC').toLowerCase();
export function graphData(pages) {
  const nodes=new Map(),pairs=new Map();
  // Prefer the title of an existing page when a reference has different casing
  // or whitespace. Canonicalization affects the overview, never saved notes.
  for(const p of pages){const key=graphKey(p.title);if(key&&!nodes.has(key))nodes.set(key,{title:p.title,exists:true,degree:0});}
  for(const page of pages)for(const block of page.blocks)for(const title of links(block.text)){
    const source=graphKey(page.title),target=graphKey(title);
    if(!source||!target)continue;
    if(!nodes.has(target))nodes.set(target,{title:title.trim(),exists:false,degree:0});
    if(source===target)continue;
    const pair=[source,target].sort(),key=JSON.stringify(pair);
    if(!pairs.has(key))pairs.set(key,{source:nodes.get(pair[0]).title,target:nodes.get(pair[1]).title});
  }
  const byTitle=new Map([...nodes.values()].map(n=>[n.title,n]));
  for(const edge of pairs.values()){byTitle.get(edge.source).degree++;byTitle.get(edge.target).degree++;}
  return {nodes:[...nodes.values()],edges:[...pairs.values()]};
}

export function filterGraph(graph,{focus='',depth=1,query='',orphans=true,leaves=false}={}){
  const nearby=focus?neighborhood(graph,focus,Number(depth)):null;
  const nodes=graph.nodes.filter(n=>(!nearby||nearby.has(n.title))&&(!orphans||n.degree)&&
    (leaves||focus||query.trim()||n.exists||n.degree>1)&&n.title.toLowerCase().includes(query.trim().toLowerCase()));
  const titles=new Set(nodes.map(n=>n.title));
  return {nodes,edges:graph.edges.filter(e=>titles.has(e.source)&&titles.has(e.target))};
}

export function neighborhood(graph, title, depth) {
  const found = new Set([title]);
  for (let step=0; step<depth; step++) {
    const previous = new Set(found);
    for (const e of graph.edges) {
      if (previous.has(e.source)) found.add(e.target);
      if (previous.has(e.target)) found.add(e.source);
    }
  }
  return found;
}

// Seed each connected component around its most connected page. All references
// still point to the same page object; layout never invents or removes edges.
export function layoutNodes(graph, spacing=1) {
  const nodes=graph.nodes.map(n=>({...n,x:0,y:0,vx:0,vy:0}));
  const byTitle=new Map(nodes.map(n=>[n.title,n]));
  const adj=new Map(nodes.map(n=>[n,[]]));
  for(const e of graph.edges){const a=byTitle.get(e.source),b=byTitle.get(e.target);adj.get(a).push(b);adj.get(b).push(a);}
  const seen=new Set(),components=[];
  for(const hub of [...nodes].sort((a,b)=>b.degree-a.degree||a.title.localeCompare(b.title))){
    if(seen.has(hub))continue;
    const queue=[hub],children=new Map([[hub,[]]]);seen.add(hub);
    for(let i=0;i<queue.length;i++)for(const n of adj.get(queue[i]))if(!seen.has(n)){seen.add(n);queue.push(n);children.set(n,[]);children.get(queue[i]).push(n);}
    const sizes=new Map();for(const n of [...queue].reverse())sizes.set(n,1+children.get(n).reduce((sum,c)=>sum+sizes.get(c),0));
    hub.angle=-Math.PI;hub.sweep=Math.PI*2;
    for(const n of queue){let angle=n.angle;const total=sizes.get(n)-1;
      for(const child of children.get(n)){
        const sweep=n.sweep*sizes.get(child)/total,mid=angle+sweep/2;
        const length=(180+Math.sqrt(children.get(n).length)*20)*spacing;
        child.x=n.x+Math.cos(mid)*length;child.y=n.y+Math.sin(mid)*length;
        child.angle=angle;child.sweep=sweep;angle+=sweep;
      }
    }
    const radius=Math.max(90*spacing,...queue.map(n=>Math.hypot(n.x,n.y)))+110*spacing;
    components.push({nodes:queue,radius});
  }
  // Pack disconnected components into separate regions, rather than pulling
  // every unconnected page toward the same center.
  const target=Math.sqrt(components.reduce((sum,c)=>sum+4*c.radius*c.radius,0))*1.3;
  let x=0,y=0,rowHeight=0;
  for(const c of components){if(x&&x+2*c.radius>target){x=0;y+=rowHeight;rowHeight=0;}
    for(const n of c.nodes){n.cx=x+c.radius;n.cy=y+c.radius;n.x+=n.cx;n.y+=n.cy;}
    x+=2*c.radius;rowHeight=Math.max(rowHeight,2*c.radius);
  }
  if(nodes.length){const centerX=nodes.reduce((sum,n)=>sum+n.x,0)/nodes.length,centerY=nodes.reduce((sum,n)=>sum+n.y,0)/nodes.length;
    for(const n of nodes){n.x-=centerX;n.y-=centerY;n.cx-=centerX;n.cy-=centerY;}}
  return nodes;
}

export function tick(nodes, edges, alpha=1, spacing=1) {
  const cellSize=260*spacing,cells=new Map();
  for(const n of nodes){
    n.vx+=((n.cx||0)-n.x)*.0007*alpha;n.vy+=((n.cy||0)-n.y)*.0007*alpha;
    const key=`${Math.floor(n.x/cellSize)},${Math.floor(n.y/cellSize)}`;
    if(!cells.has(key))cells.set(key,{x:0,y:0,nodes:[]});
    const cell=cells.get(key);cell.nodes.push(n);cell.x+=n.x;cell.y+=n.y;
  }
  for(const cell of cells.values()){cell.x/=cell.nodes.length;cell.y/=cell.nodes.length;}
  const repel=(n,x,y,count)=>{const dx=n.x-x||.1,dy=n.y-y||.1,d=Math.max(10,Math.hypot(dx,dy));
    const f=Math.min(12,6500*spacing*spacing*count/(d*d))*alpha;n.vx+=dx/d*f;n.vy+=dy/d*f;};
  for(let i=0;i<nodes.length;i++){
    const n=nodes[i];
    for(const cell of cells.values()){
      if(Math.hypot(n.x-cell.x,n.y-cell.y)>cellSize*2)repel(n,cell.x,cell.y,cell.nodes.length);
      else for(const other of cell.nodes)if(n!==other){
        if(n.x===other.x&&n.y===other.y){const angle=i*2.399;repel(n,other.x+Math.cos(angle),other.y+Math.sin(angle),1);}
        else repel(n,other.x,other.y,1);
      }
    }
  }
  for(const {a,b} of edges){
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.max(1,Math.hypot(dx,dy));
    const degree=Math.max(a.degree||1,b.degree||1),length=(185+Math.sqrt(degree)*14)*spacing;
    const f=(d-length)*.025*alpha/Math.sqrt(degree);
    const total=(a.degree||1)+(b.degree||1),bias=(a.degree||1)/total;
    a.vx+=dx/d*f*(1-bias);a.vy+=dy/d*f*(1-bias);b.vx-=dx/d*f*bias;b.vy-=dy/d*f*bias;
  }
  for(const n of nodes){n.vx*=.65;n.vy*=.65;if(!n.fixed){n.x+=n.vx;n.y+=n.vy;}else{n.vx=0;n.vy=0;}}
}

// Screen-space label placement favors hubs and keeps text readable at any zoom.
export function visibleLabels(nodes, camera, width, height) {
  const occupied=new Map(),visible=new Set(),size=100;
  for(const n of [...nodes].sort((a,b)=>b.degree-a.degree||a.title.localeCompare(b.title))){
    const x=width/2+camera.x+n.x*camera.k,y=height/2+camera.y+n.y*camera.k+12;
    const half=Math.min(36,n.title.length)*3.2+5,box={l:x-half,r:x+half,t:y,b:y+15};
    if(box.r<0||box.l>width||box.b<0||box.t>height)continue;
    const keys=[];let overlap=false;
    for(let cx=Math.floor(box.l/size);cx<=Math.floor(box.r/size);cx++)for(let cy=Math.floor(box.t/size);cy<=Math.floor(box.b/size);cy++){
      const key=`${cx},${cy}`;keys.push(key);
      if((occupied.get(key)||[]).some(b=>box.l<b.r&&box.r>b.l&&box.t<b.b&&box.b>b.t))overlap=true;
    }
    if(overlap)continue;visible.add(n.title);
    for(const key of keys){if(!occupied.has(key))occupied.set(key,[]);occupied.get(key).push(box);}
  }
  return visible;
}

export function graphHTML() {
  return `<section class="graph-doc" aria-label="Graph overview"><div class="graph-stage"><svg class="graph" tabindex="0" aria-label="Interactive page graph. Arrow keys pan, plus and minus zoom, zero fits the graph."><g class="graph-world"></g></svg><div class="graph-heading"><h1>Graph Overview</h1><div class="graph-caption" aria-live="polite"></div></div><aside class="graph-panels" aria-label="Graph settings"><details class="graph-filter-panel" open><summary>Filters</summary><div class="graph-toolbar"><label for="graph-search">Find pages</label><input type="search" id="graph-search" placeholder="Filter by title…"><label for="graph-focus">Neighborhood</label><select id="graph-focus"><option value="">All pages</option></select><label for="graph-depth">Connection depth</label><select id="graph-depth"><option value="1">1 hop</option><option value="2">2 hops</option></select><label for="graph-spacing">Spacing</label><input id="graph-spacing" type="range" min="0.7" max="2" step="0.1" value="1.3"><label class="graph-checkbox"><input type="checkbox" id="graph-orphans"> Hide unlinked pages</label><label class="graph-checkbox"><input type="checkbox" id="graph-leaves"> Show single-use linked pages</label></div></details><details class="graph-help-panel"><summary>Navigation & legend</summary><div class="graph-hint">Drag nodes to rearrange.<br>Drag the canvas to pan.<br>Scroll to zoom.<br>Click a page to open it.<br>Shift-click for the sidebar.<br>Connections stay visible while you explore. Single-use, uncreated pages are hidden by default; search or choose a neighborhood to include them.<p>Hollow nodes are pages you haven’t created yet.</p><p>Keyboard: arrow keys pan, +/− zoom, and 0 fits the graph.</p></div></details></aside><div class="graph-controls"><button id="graph-out" aria-label="Zoom out">−</button><output id="graph-zoom">100%</output><button id="graph-in" aria-label="Zoom in">+</button><button id="graph-fit">Fit graph</button><button id="graph-pause">Pause layout</button></div><p class="graph-empty" hidden>No pages match these filters.</p></div></section>`;
}

export function mountGraph(root, pages, state, openPage) {
  const topicReferences=referenceIndex(pages);
  const svg=root.querySelector('.graph'), world=svg.querySelector('.graph-world');
  const ns='http://www.w3.org/2000/svg', graph=graphData(pages);
  state.positions ||= new Map(); state.camera ||= {x:0,y:0,k:1};
  const camera=state.camera;state.spacing ??= 1.3;state.orphans ??= true;state.leaves ??= false;
  let width=700,height=490,nodes=[],edges=[],frame=0,alpha=1,gesture=null,disposed=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  state.paused ??= reduced;
  const $=s=>root.querySelector(s);
  const make=(tag,attrs,parent)=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);parent.append(el);return el;};
  const labels=()=>{const visible=visibleLabels(nodes,camera,width,height);for(const n of nodes){n.label.style.display=visible.has(n.title)?'':'none';n.label.setAttribute('transform',`scale(${1/camera.k})`);}};
  const transform=()=>{world.setAttribute('transform',`translate(${width/2+camera.x} ${height/2+camera.y}) scale(${camera.k})`);$('#graph-zoom').textContent=Math.round(camera.k*100)+'%';labels();};
  const draw=()=>{
    for(const n of nodes){n.el.setAttribute('transform',`translate(${n.x} ${n.y})`);state.positions.set(n.title,{x:n.x,y:n.y});}
    labels();
    for(const e of edges)for(const [k,v] of Object.entries({x1:e.a.x,y1:e.a.y,x2:e.b.x,y2:e.b.y}))e.el.setAttribute(k,v);
  };
  const animate=()=>{frame=0;if(disposed||state.paused||alpha<.015)return;tick(nodes,edges,alpha,state.spacing);alpha*=.975;draw();frame=requestAnimationFrame(animate);};
  const wake=()=>{alpha=1;if(!frame&&!state.paused)frame=requestAnimationFrame(animate);};
  const fit=()=>{if(!nodes.length)return;const xs=nodes.map(n=>n.x),ys=nodes.map(n=>n.y);const left=Math.min(...xs)-100,right=Math.max(...xs)+100,top=Math.min(...ys)-45,bottom=Math.max(...ys)+55;camera.k=Math.max(.1,Math.min(2,width/(right-left),height/(bottom-top)));camera.x=-(left+right)/2*camera.k;camera.y=-(top+bottom)/2*camera.k;transform();};
  const rebuild=(refit=true)=>{
    const shown=filterGraph(graph,state);
    world.replaceChildren();
    nodes=layoutNodes(shown,state.spacing);
    if(!refit)for(const n of nodes)Object.assign(n,state.positions.get(n.title)||{});
    const byTitle=new Map(nodes.map(n=>[n.title,n]));
    edges=graph.edges.filter(e=>byTitle.has(e.source)&&byTitle.has(e.target)).map(e=>({a:byTitle.get(e.source),b:byTitle.get(e.target),el:make('line',{},world)}));
    for(const n of nodes){
      n.el=make('g',{'data-node':n.title,tabindex:0,role:'button','aria-label':`Open ${n.title}, ${n.degree} connections`,class:n.exists?'graph-node':'graph-node uncreated'},world);
      make('circle',{r:12,class:'graph-hit'},n.el);
      make('circle',{r:3+Math.min(4,Math.sqrt(n.degree)*.65),style:n.exists?`fill:${referenceColor(topicReferences.get(n.title)?.length||0)}`:''},n.el);
      n.label=make('text',{y:23,'text-anchor':'middle'},n.el);n.label.textContent=n.title.length>36?n.title.slice(0,33)+'…':n.title;
      make('title',{},n.el).textContent=n.title;
      n.el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();openPage(n.title,e.shiftKey);}};
    }
    if(refit)for(let i=0;i<60;i++)tick(nodes,edges,.7,state.spacing);
    draw(); if(refit)fit();wake();
    $('#graph-depth').disabled=!state.focus;
    $('.graph-empty').hidden=!!nodes.length;
    $('.graph-caption').textContent=`${nodes.length} of ${graph.nodes.length} pages · ${edges.length} connections`;
  };
  for (const [selector,key] of [['.graph-filter-panel','filtersOpen'],['.graph-help-panel','helpOpen']]) {
    const panel=$(selector);
    if (state[key] !== undefined) panel.open=state[key];
    panel.ontoggle=()=>{state[key]=panel.open;};
  }
  const focus=$('#graph-focus');
  for(const n of [...graph.nodes].sort((a,b)=>a.title.localeCompare(b.title))){const o=document.createElement('option');o.value=n.title;o.textContent=n.title;focus.append(o);}
  if(!graph.nodes.some(n=>n.title===state.focus))state.focus='';
  focus.value=state.focus||'';focus.onchange=()=>{state.focus=focus.value;rebuild();};
  $('#graph-depth').value=state.depth||'1';$('#graph-depth').onchange=e=>{state.depth=e.target.value;rebuild();};
  $('#graph-search').value=state.query||'';$('#graph-search').oninput=e=>{state.query=e.target.value;rebuild();};
  $('#graph-leaves').checked=state.leaves;$('#graph-leaves').onchange=e=>{state.leaves=e.target.checked;rebuild();};
  $('#graph-orphans').checked=!!state.orphans;$('#graph-orphans').onchange=e=>{state.orphans=e.target.checked;rebuild();};
  $('#graph-spacing').value=state.spacing;$('#graph-spacing').onchange=e=>{state.spacing=Number(e.target.value);rebuild();};
  const zoom=(factor,x=width/2,y=height/2)=>{const old=camera.k;camera.k=Math.max(.1,Math.min(6,old*factor));camera.x=x-width/2-(x-width/2-camera.x)*camera.k/old;camera.y=y-height/2-(y-height/2-camera.y)*camera.k/old;transform();};
  const point=e=>{const r=svg.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
  svg.onwheel=e=>{e.preventDefault();const p=point(e);zoom(Math.exp(-Math.max(-100,Math.min(100,e.deltaY))*.004),p.x,p.y);};
  svg.onpointerdown=e=>{if(e.button!==0||gesture)return;const p=point(e),el=e.target.closest('[data-node]'),n=nodes.find(n=>n.el===el);gesture={id:e.pointerId,start:p,last:p,n,moved:false};svg.setPointerCapture(e.pointerId);svg.classList.add('dragging');};
  svg.onpointermove=e=>{if(!gesture||e.pointerId!==gesture.id)return;const p=point(e),g=gesture;if(Math.hypot(p.x-g.start.x,p.y-g.start.y)>4)g.moved=true;if(g.moved){if(g.n){g.n.fixed=true;g.n.x+=(p.x-g.last.x)/camera.k;g.n.y+=(p.y-g.last.y)/camera.k;draw();wake();}else{camera.x+=p.x-g.last.x;camera.y+=p.y-g.last.y;transform();}}g.last=p;};
  const end=(e,cancel=false)=>{if(!gesture||e.pointerId!==gesture.id)return;const g=gesture;gesture=null;if(g.n)g.n.fixed=false;svg.classList.remove('dragging');if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);if(!cancel&&!g.moved&&g.n)openPage(g.n.title,e.shiftKey);};
  svg.onpointerup=e=>end(e);svg.onpointercancel=e=>end(e,true);svg.onlostpointercapture=e=>end(e,true);
  svg.onkeydown=e=>{if(e.target!==svg)return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','0'].includes(e.key)){e.preventDefault();if(e.key==='0')fit();else if(['+','=','-'].includes(e.key))zoom(e.key==='-'?1/1.2:1.2);else{camera.x+=e.key==='ArrowLeft'?40:e.key==='ArrowRight'?-40:0;camera.y+=e.key==='ArrowUp'?40:e.key==='ArrowDown'?-40:0;transform();}}};
  $('#graph-in').onclick=()=>zoom(1.25);$('#graph-out').onclick=()=>zoom(.8);$('#graph-fit').onclick=fit;
  const pause=$('#graph-pause'),pauseLabel=()=>{pause.textContent=state.paused?'Resume layout':'Pause layout';pause.setAttribute('aria-pressed',String(state.paused));};
  pause.onclick=()=>{state.paused=!state.paused;pauseLabel();wake();};pauseLabel();
  const resize=()=>{const r=svg.getBoundingClientRect();width=r.width||700;height=r.height||490;transform();};
  resize();rebuild(state.layoutVersion!==3);state.layoutVersion=3;
  const observer=new ResizeObserver(resize);observer.observe(svg);
  return ()=>{disposed=true;cancelAnimationFrame(frame);observer.disconnect();};
}
