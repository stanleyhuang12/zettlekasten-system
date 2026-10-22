import {readClipboard,writeClipboard,outlineHTML} from './clipboard.js';
// Include complete subtrees, even when descendants are collapsed.
export function selectedSubtrees(blocks, selected) {
  const ids=new Set();let parentDepth=null;
  for(const b of blocks){
    if(parentDepth!==null&&b.depth<=parentDepth)parentDepth=null;
    if(selected.has(b.id)){if(parentDepth===null)parentDepth=b.depth;ids.add(b.id);}
    else if(parentDepth!==null)ids.add(b.id);
  }
  return ids;
}
export function removeSelected(blocks, selected) {
  const ids=selectedSubtrees(blocks,selected);
  return blocks.filter(b=>!ids.has(b.id));
}

export function mountSelection(app,api) {
  let scope=null,anchor=null,endpoint=null,selected=new Set(),gesture=null,suppressClick=false;
  const rows=()=>scope?[...scope.querySelectorAll('[data-block]')]:[];
  const page=()=>api.page(scope?.querySelector('[data-page]')?.dataset.page);
  function clear(){
    rows().forEach(row=>row.classList.remove('block-selected'));
    scope=null;anchor=null;endpoint=null;selected.clear();
  }
  function selectRange(first,last){
    const nextScope=first.closest('.blocks');
    if(nextScope!==last.closest('.blocks'))return;
    if(scope!==nextScope){clear();scope=nextScope;}
    anchor=first;endpoint=last;
    const visible=rows(),a=visible.indexOf(first),b=visible.indexOf(last);
    selected=new Set(visible.slice(Math.min(a,b),Math.max(a,b)+1).map(row=>row.dataset.block));
    const all=selectedSubtrees(page().blocks,selected);
    visible.forEach(row=>row.classList.toggle('block-selected',all.has(row.dataset.block)));
    window.getSelection()?.removeAllRanges();
  }
  function remove(){
    const p=page();if(!p||!selected.size)return;
    const pane=!!scope.closest('.right-panel'),first=p.blocks.findIndex(b=>selected.has(b.id));
    api.checkpoint();p.blocks=removeSelected(p.blocks,selected);
    if(!p.blocks.length)p.blocks.push(api.emptyBlock());
    const next=p.blocks[Math.min(first,p.blocks.length-1)];
    clear();api.save();api.render();api.focus(next.id,p.id,pane);
  }
  const focusRow=row=>{const target=row?.querySelector('[data-edit]')||row;if(target){if(!target.hasAttribute('tabindex'))target.tabIndex=-1;target.focus({preventScroll:true});}};
  function codeHandle(target){
    const row=target.closest('[data-block]');
    if(!row?.querySelector('[data-inline-learning]'))return null;
    return target.closest('[data-bullet]')||(target.closest('.inline-learn-header')&&!target.closest('button,select,input'))?row:null;
  }
  // Let the browser highlight text normally until the drag crosses a block boundary.
  app.addEventListener('pointerdown',e=>{
    suppressClick=false;
    if(e.button!==0)return;
    const text=e.target.closest('[data-edit]');
    if(!(e.shiftKey&&codeHandle(e.target)))clear();
    gesture=text?{first:text.closest('[data-block]'),x:e.clientX,y:e.clientY,dragging:false}:null;
  },true);
  document.addEventListener('pointermove',e=>{
    if(!gesture||!(e.buttons&1))return;
    const row=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-block]');
    if(!row||row.closest('.blocks')!==gesture.first.closest('.blocks'))return;
    if(row===gesture.first&&!gesture.dragging)return;
    if(Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<4)return;
    if(!gesture.dragging){document.activeElement?.blur();gesture.dragging=true;}
    e.preventDefault();selectRange(gesture.first,row);
  },{passive:false});
  document.addEventListener('pointerup',()=>{
    if(gesture?.dragging){suppressClick=true;focusRow(endpoint);window.getSelection()?.removeAllRanges();}
    gesture=null;
  },true);
  document.addEventListener('pointercancel',()=>{gesture=null;});
  app.addEventListener('dragstart',e=>{if(gesture)e.preventDefault();});
  app.addEventListener('click',e=>{
    if(suppressClick){e.preventDefault();e.stopImmediatePropagation();suppressClick=false;return;}
    const codeRow=codeHandle(e.target);
    if(codeRow){e.preventDefault();e.stopImmediatePropagation();document.activeElement?.blur();selectRange(e.shiftKey&&anchor?anchor:codeRow,codeRow);focusRow(codeRow);return;}
    if(e.target.closest('a,[data-wiki]')){clear();return;}
    // Preserve the highlighted text when entering rich editing.
    const native=window.getSelection();
    if(native&&!native.isCollapsed&&e.target.closest('.blocks')){
      const range=native.getRangeAt(0),element=node=>node.nodeType===1?node:node.parentElement;
      const first=element(range.startContainer).closest('[data-edit]'),last=element(range.endContainer).closest('[data-edit]');
      if(first&&first===last&&first.contains(e.target)&&!first.querySelector('[data-rich-editor]')){
        const before=document.createRange();before.selectNodeContents(first);before.setEnd(range.startContainer,range.startOffset);const start=before.toString().length;
        api.editSelection(first,start,start+range.toString().length);
      }
      if(first&&first===last&&first.contains(e.target)){e.stopImmediatePropagation();return;}
    }
    clear();
  },true);
  document.addEventListener('keydown',e=>{
    if(e.isComposing||e.target.closest('input,textarea,[role="dialog"],[data-inline-learning]'))return;
    const input=e.target.closest('[data-rich-editor]');
    if(e.shiftKey&&['ArrowUp','ArrowDown'].includes(e.key)&&!e.altKey&&!e.metaKey&&!e.ctrlKey){
      const row=e.target.closest('[data-block]');if(!row)return;
      if(input){const {selection,doc}=input.athensEditor.state;if(!selection.empty||(e.key==='ArrowUp'?selection.from>1:selection.to<doc.content.size-1))return;}
      const visible=[...row.closest('.blocks').querySelectorAll('[data-block]')],at=visible.indexOf(endpoint||row),next=visible[at+(e.key==='ArrowUp'?-1:1)];
      if(next){e.preventDefault();e.stopImmediatePropagation();input?.blur();selectRange(anchor||row,next);focusRow(next);}return;
    }
    if(input||!selected.size)return;
    if(e.key==='Escape'){e.preventDefault();clear();}
    else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();e.stopImmediatePropagation();remove();}
    else if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='a'&&scope?.contains(e.target)){e.preventDefault();const visible=rows();selectRange(visible[0],visible.at(-1));}
  },true);
  function copy(e,cut=false){
    if(!selected.size||!scope?.contains(document.activeElement)||!e.clipboardData)return;
    const ids=selectedSubtrees(page().blocks,selected),blocks=page().blocks.filter(b=>ids.has(b.id));
    writeClipboard(e.clipboardData,blocks,outlineHTML(blocks,api.format));
    e.preventDefault();if(cut)remove();
  }
  document.addEventListener('copy',e=>copy(e));
  document.addEventListener('cut',e=>copy(e,true));
  document.addEventListener('paste',e=>{
    if(!e.clipboardData||e.target.closest('input,textarea,[contenteditable="true"],[role="dialog"]'))return;
    const row=e.target.closest('[data-block]');if(!row)return;
    const {blocks}=readClipboard(e.clipboardData);if(!blocks.length)return;
    e.preventDefault();
    const p=api.page(row.dataset.page),pane=!!row.closest('.right-panel');
    const ids=selected.size?selectedSubtrees(p.blocks,selected):new Set();
    let at=selected.size?p.blocks.findIndex(b=>ids.has(b.id)):p.blocks.findIndex(b=>b.id===row.dataset.block)+1;
    const depth=p.blocks[Math.min(at,p.blocks.length-1)]?.depth||0;
    api.checkpoint();p.blocks=p.blocks.filter(b=>!ids.has(b.id));
    const inserted=blocks.map(b=>({...api.emptyBlock(),text:b.text,depth:Math.min(99,depth+b.depth)}));
    p.blocks.splice(at,0,...inserted);clear();api.save();api.render();api.focus(inserted.at(-1).id,p.id,pane);
  });
  return {clear};
}
