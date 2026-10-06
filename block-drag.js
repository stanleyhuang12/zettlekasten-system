import {subtreeEnd} from './interactions.js';

// Dropping beside a row makes the moved tree a sibling of that row.
export function blockDrop(source,id,destination,targetId,after){
  const start=source.findIndex(b=>b.id===id),target=destination.findIndex(b=>b.id===targetId);
  if(start<0||target<0)return null;
  const end=subtreeEnd(source,start);
  if(source===destination&&target>=start&&target<end)return null;
  let at=after?subtreeEnd(destination,target):target;
  const depth=destination[target].depth,delta=depth-source[start].depth;
  if(source.slice(start,end).some(b=>b.depth+delta>99))return null;
  if(source===destination){if(at>=end)at-=end-start;if(at===start&&delta===0)return null;}
  return ()=>{const tree=source.splice(start,end-start);for(const b of tree)b.depth+=delta;destination.splice(at,0,...tree);};
}

let cleanup=()=>{};
export function bindBlockDrag(app,api){
  cleanup();
  const events=new AbortController(),{signal}=events;
  let drag=null,frame=0;
  function clear(){
    if(!drag)return;
    const old=drag;drag=null;cancelAnimationFrame(frame);old.line?.remove();
    app.querySelectorAll('.block-dragging').forEach(el=>el.classList.remove('block-dragging'));
    document.body.classList.remove('dragging-block');
    if(old.handle.hasPointerCapture(old.pointer))old.handle.releasePointerCapture(old.pointer);
  }
  cleanup=()=>{clear();events.abort();};
  function position(){
    const row=document.elementFromPoint(drag.x,drag.y)?.closest('[data-block]');
    drag.move=null;drag.line.hidden=true;
    if(!row)return;
    const source=api.page(drag.page),destination=api.page(row.dataset.page),rect=row.getBoundingClientRect();
    if(!source||!destination)return;
    const after=drag.y>rect.top+rect.height/2;
    const move=blockDrop(source.blocks,drag.id,destination.blocks,row.dataset.block,after);
    if(!move)return;
    drag.move=move;drag.source=source;
    let edge=row;
    if(after){
      const i=destination.blocks.findIndex(b=>b.id===row.dataset.block),ids=new Set(destination.blocks.slice(i,subtreeEnd(destination.blocks,i)).map(b=>b.id));
      edge=[...row.closest('.blocks').querySelectorAll('[data-block]')].filter(el=>ids.has(el.dataset.block)).at(-1)||row;
    }
    const bounds=edge.getBoundingClientRect();
    Object.assign(drag.line.style,{left:`${rect.left}px`,top:`${after?bounds.bottom:rect.top}px`,width:`${rect.width}px`});
    drag.line.hidden=false;
  }
  function tick(){
    if(!drag?.started)return;
    const scroll=document.elementFromPoint(drag.x,drag.y)?.closest('.panel-body,.main-scroll');
    if(scroll){const r=scroll.getBoundingClientRect();if(drag.y<r.top+30)scroll.scrollTop-=8;else if(drag.y>r.bottom-30)scroll.scrollTop+=8;}
    position();frame=requestAnimationFrame(tick);
  }
  app.addEventListener('pointerdown',event=>{
    const handle=event.target.closest('[data-bullet]');
    if(!handle||event.button!==0||!event.isPrimary||event.shiftKey)return;
    const row=handle.closest('[data-block]');
    drag={handle,id:row.dataset.block,page:row.dataset.page,pointer:event.pointerId,x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY};
    handle.setPointerCapture(event.pointerId);
  },{signal});
  app.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.pointer)return;
    drag.x=event.clientX;drag.y=event.clientY;
    if(!drag.started&&Math.hypot(drag.x-drag.startX,drag.y-drag.startY)<6)return;
    event.preventDefault();
    if(!drag.started){
      drag.started=true;api.finish();window.getSelection()?.removeAllRanges();
      drag.handle.closest('[data-block]').classList.add('block-dragging');document.body.classList.add('dragging-block');
      drag.line=document.createElement('div');drag.line.className='block-drop-line';drag.line.setAttribute('aria-hidden','true');document.body.append(drag.line);tick();
    }
    position();
  },{signal});
  function suppressClick(){const suppress=e=>{e.preventDefault();e.stopImmediatePropagation();};app.addEventListener('click',suppress,true);setTimeout(()=>app.removeEventListener('click',suppress,true),0);}
  app.addEventListener('pointerup',event=>{
    if(!drag||event.pointerId!==drag.pointer)return;
    if(drag.started){position();suppressClick();}
    const {move,source}=drag;clear();
    if(move){api.checkpoint();move();if(!source.blocks.length)source.blocks.push(api.emptyBlock());api.save();api.render();}
  },{signal});
  app.addEventListener('pointercancel',clear,{signal});app.addEventListener('lostpointercapture',clear,{signal});
  window.addEventListener('blur',clear,{signal});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&drag){event.preventDefault();event.stopImmediatePropagation();clear();}},{capture:true,signal});
}
