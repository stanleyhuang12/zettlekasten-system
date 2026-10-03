// Drag a panel within a stack, into another stack, or onto a column edge.
let cleanup=()=>{};
export function bindPanelDrag(app,move){
  cleanup();
  const surface=app.querySelector('.content');
  if(!surface)return;
  const events=new AbortController(),{signal}=events;
  let drag=null,frame=0,suppressClick=false;
  const clear=()=>{
    if(!drag)return;
    cancelAnimationFrame(frame);
    drag.panel.classList.remove('panel-dragging');drag.line?.remove();
    document.body.classList.remove('dragging-page-panel');
    const old=drag;drag=null;
    if(old.handle.hasPointerCapture(old.pointer))old.handle.releasePointerCapture(old.pointer);
  };
  cleanup=()=>{clear();events.abort();};
  surface.addEventListener('click',event=>{if(suppressClick){suppressClick=false;event.preventDefault();event.stopImmediatePropagation();}},{capture:true,signal});
  function position(){
    const bounds=surface.getBoundingClientRect();
    const columns=[...surface.querySelectorAll('[data-panel-column]')];
    const column=columns.find(el=>{const r=el.getBoundingClientRect();return drag.x>=r.left-12&&drag.x<=r.right+12;});
    drag.target=null;
    if(column&&drag.x>=bounds.left&&drag.x<=bounds.right&&drag.y>=bounds.top&&drag.y<=bounds.bottom){
      const r=column.getBoundingClientRect(),edge=drag.x<r.left+28?'left':drag.x>r.right-28?'right':null;
      if(edge){
        drag.target={columnId:column.dataset.panelColumn,newColumn:true,edge};
        Object.assign(drag.line.style,{left:`${Math.max(bounds.left,Math.min(edge==='left'?r.left:r.right,bounds.right-3))}px`,top:`${bounds.top+8}px`,width:'3px',height:`${bounds.height-16}px`});
      }else{
        const others=[...column.querySelectorAll('.page-panel')].filter(el=>el!==drag.panel);
        const before=others.find(el=>{const rect=el.getBoundingClientRect();return drag.y<rect.top+rect.height/2;});
        drag.target={columnId:column.dataset.panelColumn,before:before?.dataset.pagePanel||null};
        const y=before?before.getBoundingClientRect().top:others.at(-1)?.getBoundingClientRect().bottom??r.top;
        Object.assign(drag.line.style,{left:`${Math.max(r.left,bounds.left)+8}px`,top:`${Math.max(bounds.top,Math.min(y,bounds.bottom-3))}px`,width:`${Math.min(r.right,bounds.right)-Math.max(r.left,bounds.left)-16}px`,height:'3px'});
      }
    }
    drag.line.hidden=!drag.target;
  }
  function tick(){
    if(!drag?.started)return;
    const bounds=surface.getBoundingClientRect();
    if(drag.y>=bounds.top&&drag.y<=bounds.bottom){
      if(drag.x<bounds.left+24)surface.scrollLeft-=8;
      if(drag.x>bounds.right-24)surface.scrollLeft+=8;
      const column=document.elementFromPoint(drag.x,drag.y)?.closest('[data-panel-column]');
      if(column){if(drag.y<bounds.top+24)column.scrollTop-=8;if(drag.y>bounds.bottom-24)column.scrollTop+=8;}
    }
    position();frame=requestAnimationFrame(tick);
  }
  surface.addEventListener('pointerdown',event=>{
    suppressClick=false;
    const header=event.target.closest('.panel-header');
    if(event.button!==0||!event.isPrimary||!header||event.target.closest('[data-close-panel],[data-move-panel],[data-split-panel],[data-stack-panel]'))return;
    const handle=event.target.closest('.panel-toggle')||header;
    drag={handle,panel:header.closest('.page-panel'),pointer:event.pointerId,startX:event.clientX,startY:event.clientY,x:event.clientX,y:event.clientY,started:false};
    handle.setPointerCapture(event.pointerId);
  },{signal});
  surface.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.pointer)return;
    drag.x=event.clientX;drag.y=event.clientY;
    if(!drag.started&&Math.hypot(drag.x-drag.startX,drag.y-drag.startY)<6)return;
    event.preventDefault();
    if(!drag.started){
      drag.started=true;drag.panel.classList.add('panel-dragging');document.body.classList.add('dragging-page-panel');
      drag.line=document.createElement('div');drag.line.className='panel-drop-line';
      drag.line.setAttribute('aria-hidden','true');
      document.body.append(drag.line);tick();
    }
    position();
  },{signal});
  surface.addEventListener('pointerup',event=>{
    if(!drag||event.pointerId!==drag.pointer)return;
    const {panel,target,started}=drag;
    if(started){const suppress=e=>{e.preventDefault();e.stopImmediatePropagation();};app.addEventListener('click',suppress,true);setTimeout(()=>app.removeEventListener('click',suppress,true),0);}
    clear();if(started&&target)move(panel.dataset.pagePanel,target);
  },{signal});
  surface.addEventListener('pointercancel',clear,{signal});surface.addEventListener('lostpointercapture',clear,{signal});
  window.addEventListener('blur',clear,{signal});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&drag){event.preventDefault();event.stopImmediatePropagation();suppressClick=drag.started;clear();}},{capture:true,signal});
}
