const KEY='athens.sidebar-widths';
const defaults={left:232,right:380};
const minimums={left:180,right:200,main:280};
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
let preferred={...defaults};
try{const saved=JSON.parse(localStorage.getItem(KEY));for(const side of ['left','right'])if(Number.isFinite(saved?.[side]))preferred[side]=saved[side];}catch{}
let cleanup=()=>{};
export function panelWidths(width,requested,rightOpen,leftOpen=true){
  const available=Math.max(0,width-minimums.main);
  const left=leftOpen?clamp(requested.left,minimums.left,available-(rightOpen?minimums.right:0)):0;
  const right=rightOpen?clamp(requested.right,minimums.right,available-left):0;
  return {left,right};
}
export function panelLimits(width,widths,side){
  const other=side==='left'?'right':'left';
  return {min:minimums[side],max:Math.max(minimums[side],width-minimums.main-widths[other])};
}
export function resizeHandle(side,label){return `<div class="resize-handle resize-${side}" data-resize="${side}" role="separator" aria-label="Resize ${label|| (side==='left'?'navigation sidebar':'right sidebar')}" aria-orientation="vertical" tabindex="0"></div>`;}
export function bindResizers(app){
  cleanup();const resizeEvents=new AbortController();let drag=null,frame=0;
  const handles=[...app.querySelectorAll('[data-resize]')];
  let columns={};try{columns=JSON.parse(localStorage.getItem('athens.column-widths'))||{};}catch{}
  const panels=[...app.querySelectorAll('.panel-column.expanded-column')];
  for(const [index,panel] of panels.entries())if(!Number.isFinite(columns[panel.dataset.panelColumn]))columns[panel.dataset.panelColumn]=defaults.right;
  const panelFor=side=>handles.find(h=>h.dataset.resize===side)?.nextElementSibling;
  const neighborFor=side=>{const el=handles.find(h=>h.dataset.resize===side)?.previousElementSibling;return el?.matches('.panel-column.expanded-column')?el:null;};
  const limits=(side,widths)=>side==='left'?panelLimits(app.clientWidth,widths,side):{min:200,max:Math.max(200,app.clientWidth-widths.left-280-handles.length*12)};
  const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(preferred));localStorage.setItem('athens.column-widths',JSON.stringify(columns));}catch{}};
  function apply(){
    const widths=panelWidths(app.clientWidth-handles.length*12,preferred,!!app.querySelector('.right-panel'),!app.classList.contains('sidebar-hidden'));
    for(const panel of panels){
      const id=panel.dataset.panelColumn,requested=columns[id]??preferred.right;
      const value=clamp(requested,200,Math.max(200,app.clientWidth-widths.left-280-handles.length*12));
      panel.style.width=value+'px';
      const handle=panel.previousElementSibling;
      if(handle?.dataset.resize)widths[handle.dataset.resize]=value;
    }
    app.style.setProperty('--left-width',widths.left+'px');app.style.setProperty('--right-width',widths.right+'px');
    for(const h of handles){
      const side=h.dataset.resize,{min,max}=limits(side,widths);
      const value=side==='left'?widths.left:(h.nextElementSibling?.getBoundingClientRect().width??widths.right);
      h.setAttribute('aria-valuenow',Math.round(value));h.setAttribute('aria-valuemin',min);h.setAttribute('aria-valuemax',Math.round(max));h.setAttribute('aria-valuetext',`${Math.round(value)} pixels`);
    }
    return widths;
  }
  function setWidth(side,desired){
    const widths=apply(),{min,max}=limits(side,widths);
    if(side==='left')preferred.left=clamp(desired,min,max);
    else {const panel=panelFor(side),neighbor=neighborFor(side),total=neighbor?neighbor.getBoundingClientRect().width+panel.getBoundingClientRect().width:0;const value=clamp(desired,min,neighbor?total-200:max);columns[panel.dataset.panelColumn]=value;if(neighbor)columns[neighbor.dataset.panelColumn]=total-value;if(side==='right')preferred.right=value;}
  }
  function finish(cancel=false){if(!drag)return;const active=drag;drag=null;cancelAnimationFrame(frame);frame=0;if(cancel){preferred={...active.before};columns={...active.columns};}apply();document.body.classList.remove('resizing-panels');active.handle.classList.remove('dragging');if(active.handle.hasPointerCapture(active.id))active.handle.releasePointerCapture(active.id);if(!cancel)persist();}
  handles.forEach(handle=>{
    const side=handle.dataset.resize;
    handle.onpointerdown=e=>{if(e.button!==0||app.clientWidth<=700)return;e.preventDefault();const widths=apply(),neighbor=neighborFor(side);drag={handle,id:e.pointerId,x:e.clientX,width:side==='left'?widths.left:(panelFor(side)?.getBoundingClientRect().width??widths.right),before:{...preferred},columns:{...columns},neighbor,neighborWidth:neighbor?.getBoundingClientRect().width||0};handle.setPointerCapture(e.pointerId);handle.focus({preventScroll:true});document.body.classList.add('resizing-panels');handle.classList.add('dragging');};
    const movePointer=e=>{if(!drag||drag.handle!==handle||e.pointerId!==drag.id)return;const delta=e.clientX-drag.x;if(drag.neighbor){const value=clamp(drag.width-delta,200,drag.width+drag.neighborWidth-200);columns[panelFor(side).dataset.panelColumn]=value;columns[drag.neighbor.dataset.panelColumn]=drag.width+drag.neighborWidth-value;}else setWidth(side,drag.width+delta*(side==='left'?1:-1));apply();};
    window.addEventListener('pointermove',movePointer,{signal:resizeEvents.signal});
    window.addEventListener('pointerup',e=>{if(drag?.handle===handle&&drag.id===e.pointerId)finish();},{signal:resizeEvents.signal});handle.onpointercancel=()=>finish();handle.onlostpointercapture=()=>finish();
    handle.ondblclick=()=>{setWidth(side,defaults[side==='left'?'left':'right']);apply();persist();};
    handle.onkeydown=e=>{if(e.key==='Escape'&&drag){e.preventDefault();e.stopPropagation();finish(true);return;}if(!['ArrowLeft','ArrowRight','Home'].includes(e.key))return;e.preventDefault();const widths=apply();const delta=(e.key==='ArrowRight'?1:-1)*(side==='left'?1:-1)*(e.shiftKey?40:10);setWidth(side,e.key==='Home'?defaults[side==='left'?'left':'right']:widths[side]+delta);apply();persist();};
  });
  const onResize=()=>{finish();apply();};const onBlur=()=>finish();
  const observer=new MutationObserver(onResize);observer.observe(app,{attributes:true,attributeFilter:['class']});
  window.addEventListener('resize',onResize);window.addEventListener('blur',onBlur);
  cleanup=()=>{resizeEvents.abort();observer.disconnect();finish(true);cancelAnimationFrame(frame);window.removeEventListener('resize',onResize);window.removeEventListener('blur',onBlur);};apply();bindStackResizers(app);
}

export function bindPDFResize(el,signal){
  const key='athens.pdf-height',handle=el.querySelector('[data-resize-pdf]');
  let preferredHeight=null,drag=null;
  try{const saved=Number(localStorage.getItem(key));if(saved>0)preferredHeight=saved;}catch{}
  const maxHeight=()=>Math.max(260,window.innerHeight-80);
  function apply(){
    const height=clamp(preferredHeight??window.innerHeight*.52,260,maxHeight());
    el.style.height=height+'px';
    handle.setAttribute('aria-valuemin','260');handle.setAttribute('aria-valuemax',maxHeight());
    handle.setAttribute('aria-valuenow',Math.round(height));handle.setAttribute('aria-valuetext',`${Math.round(height)} pixels`);
  }
  function persist(){try{if(preferredHeight===null)localStorage.removeItem(key);else localStorage.setItem(key,String(preferredHeight));}catch{}}
  function finish(cancel=false){
    if(!drag)return;const active=drag;drag=null;
    if(cancel)preferredHeight=active.before;
    apply();handle.classList.remove('dragging');document.body.classList.remove('resizing-pdf');
    if(handle.hasPointerCapture(active.id))handle.releasePointerCapture(active.id);
    if(!cancel)persist();
  }
  handle.onpointerdown=e=>{
    if(e.button!==0)return;e.preventDefault();
    drag={id:e.pointerId,y:e.clientY,height:el.getBoundingClientRect().height,before:preferredHeight};
    handle.setPointerCapture(e.pointerId);handle.focus({preventScroll:true});handle.classList.add('dragging');document.body.classList.add('resizing-pdf');
  };
  handle.onpointermove=e=>{if(drag?.id!==e.pointerId)return;preferredHeight=clamp(drag.height+e.clientY-drag.y,260,maxHeight());apply();};
  handle.onpointerup=e=>{if(drag?.id===e.pointerId)finish();};
  handle.onpointercancel=handle.onlostpointercapture=()=>finish(true);
  handle.ondblclick=()=>{preferredHeight=null;apply();persist();};
  handle.onkeydown=e=>{
    if(e.key==='Escape'&&drag){e.preventDefault();e.stopPropagation();finish(true);return;}
    if(!['ArrowUp','ArrowDown','Home'].includes(e.key))return;e.preventDefault();
    preferredHeight=e.key==='Home'?null:clamp(el.getBoundingClientRect().height+(e.key==='ArrowDown'?1:-1)*(e.shiftKey?40:10),260,maxHeight());apply();persist();
  };
  window.addEventListener('resize',()=>{finish(true);apply();},{signal});
  window.addEventListener('blur',()=>finish(true),{signal});
  signal.addEventListener('abort',()=>finish(true),{once:true});apply();
}

export {bindPanelDrag} from './panel-drag.js';

let cleanupStacks=()=>{};
function bindStackResizers(app){
  cleanupStacks();
  const minimum=80,events=new AbortController(),{signal}=events;
  let weights={};try{weights=JSON.parse(localStorage.getItem('athens.stack-sizes'))||{};}catch{}
  if(typeof weights!=='object'||Array.isArray(weights))weights={};
  let drag=null;
  const columns=[...app.querySelectorAll('.panel-column.expanded-column')];
  const items=column=>[...column.querySelectorAll(':scope>.page-panel.expanded')];
  const key=panel=>panel.closest('[data-panel-column]').dataset.panelColumn+':'+panel.dataset.pagePanel;
  const weight=panel=>Number.isFinite(weights[key(panel)])?Math.max(0,weights[key(panel)]):1;
  function apply(){
    for(const column of columns){
      const panels=items(column),collapsed=column.querySelectorAll(':scope>.page-panel:not(.expanded)').length;
      const extra=Math.max(0,column.clientHeight-collapsed*48-column.querySelectorAll('[data-resize-stack]').length*12-panels.length*minimum);
      const total=panels.reduce((sum,panel)=>sum+weight(panel),0);
      for(const panel of panels)panel.style.flex=`0 0 ${minimum+extra*(total?weight(panel)/total:1/panels.length)}px`;
      for(const handle of column.querySelectorAll('[data-resize-stack]')){
        const below=handle.nextElementSibling,above=panels[panels.indexOf(below)-1];
        if(!above)continue;
        const height=above.getBoundingClientRect().height,pair=height+below.getBoundingClientRect().height;
        handle.setAttribute('aria-valuemin',minimum);handle.setAttribute('aria-valuemax',Math.round(pair-minimum));
        handle.setAttribute('aria-valuenow',Math.round(height));handle.setAttribute('aria-valuetext',`${Math.round(height)} pixels above`);
      }
    }
  }
  const persist=()=>{try{localStorage.setItem('athens.stack-sizes',JSON.stringify(weights));}catch{}};
  function pair(handle){const below=handle.nextElementSibling,column=handle.closest('[data-panel-column]'),panels=items(column);return {above:panels[panels.indexOf(below)-1],below,column,panels};}
  function change(active,desired){
    const height=clamp(desired,minimum,active.total-minimum);
    for(const [panel,size] of active.sizes)weights[key(panel)]=Math.max(0,size-minimum);
    weights[key(active.above)]=height-minimum;weights[key(active.below)]=active.total-height-minimum;apply();
  }
  function start(handle){const group=pair(handle),sizes=group.panels.map(panel=>[panel,panel.getBoundingClientRect().height]);return {...group,sizes,height:group.above.getBoundingClientRect().height,total:group.above.getBoundingClientRect().height+group.below.getBoundingClientRect().height};}
  function finish(cancel=false){
    if(!drag)return;const old=drag;drag=null;if(cancel)weights=old.before;
    apply();old.handle.classList.remove('dragging');document.body.classList.remove('resizing-stacks');
    if(old.handle.hasPointerCapture(old.pointer))old.handle.releasePointerCapture(old.pointer);
    if(!cancel)persist();
  }
  for(const handle of app.querySelectorAll('[data-resize-stack]')){
    handle.addEventListener('pointerdown',event=>{if(event.button!==0)return;event.preventDefault();event.stopPropagation();drag={...start(handle),handle,pointer:event.pointerId,y:event.clientY,before:{...weights}};handle.setPointerCapture(event.pointerId);handle.focus({preventScroll:true});handle.classList.add('dragging');document.body.classList.add('resizing-stacks');},{signal});
    window.addEventListener('pointermove',event=>{if(drag?.handle===handle&&drag.pointer===event.pointerId)change(drag,drag.height+event.clientY-drag.y);},{signal});
    window.addEventListener('pointerup',event=>{if(drag?.handle===handle&&drag.pointer===event.pointerId)finish();},{signal});
    handle.addEventListener('pointercancel',()=>finish(true),{signal});handle.addEventListener('lostpointercapture',()=>finish(true),{signal});
    handle.addEventListener('dblclick',()=>{const active=start(handle);change(active,active.total/2);persist();},{signal});
    handle.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&drag){event.preventDefault();event.stopPropagation();finish(true);return;}
      if(!['ArrowUp','ArrowDown','Home'].includes(event.key))return;event.preventDefault();
      const active=start(handle);change(active,event.key==='Home'?active.total/2:active.height+(event.key==='ArrowDown'?1:-1)*(event.shiftKey?40:10));persist();
    },{signal});
  }
  const observer=new ResizeObserver(()=>{if(!drag)apply();});columns.forEach(column=>observer.observe(column));
  window.addEventListener('blur',()=>finish(true),{signal});
  cleanupStacks=()=>{observer.disconnect();finish(true);events.abort();};apply();
}
