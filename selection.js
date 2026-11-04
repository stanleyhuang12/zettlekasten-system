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
  const kept=[],removedAncestors=[];
  for(const b of blocks){
    while(removedAncestors.length&&removedAncestors.at(-1)>=b.depth)removedAncestors.pop();
    if(selected.has(b.id)){removedAncestors.push(b.depth);continue;}
    kept.push(removedAncestors.length?{...b,depth:Math.max(0,b.depth-removedAncestors.length)}:b);
  }
  return kept;
}

export function mountSelection(app,api) {
  let scope=null,anchor=null,endpoint=null,selected=new Set(),gesture=null,suppressClick=false,lastCopiedReference=null,copyingReference=null;
  const rows=()=>scope?[...scope.querySelectorAll('[data-block]')]:[];
  const page=()=>api.page(scope?.querySelector('[data-page]')?.dataset.page);
  function clear(){
    rows().forEach(row=>row.classList.remove('block-selected'));
    scope=null;anchor=null;endpoint=null;selected.clear();
  }
  const referenceToolbar=document.createElement('button');
  referenceToolbar.type='button';referenceToolbar.className='block-reference-toolbar';referenceToolbar.textContent='Copy block reference';referenceToolbar.hidden=true;
  referenceToolbar.addEventListener('pointerdown',e=>e.preventDefault());
  referenceToolbar.addEventListener('click',async()=>{
    const ref=referenceToolbar._reference;if(!ref)return;lastCopiedReference={...ref,text:referenceToolbar._plain};
    const html=`<span data-athens-block-reference="${encodeURIComponent(ref.pageId)}:${encodeURIComponent(ref.blockId)}">${String(referenceToolbar._plain||'Block reference').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}</span>`;
    try{
      const item=new ClipboardItem({'text/plain':new Blob([referenceToolbar._plain],{type:'text/plain'}),'text/html':new Blob([html],{type:'text/html'})});
      await navigator.clipboard.write([item]);referenceToolbar.textContent='Reference copied';
    }catch{
      const textarea=document.createElement('textarea');textarea.value=referenceToolbar._plain;textarea.style.cssText='position:fixed;left:-10000px;top:0';document.body.append(textarea);textarea.select();copyingReference={plain:referenceToolbar._plain,html};
      const copied=document.execCommand('copy');copyingReference=null;textarea.remove();referenceToolbar.textContent=copied?'Reference copied':'Could not copy reference';
    }
    setTimeout(()=>{referenceToolbar.hidden=true;referenceToolbar.textContent='Copy block reference';},1300);
  });
  document.body.append(referenceToolbar);
  document.addEventListener('copy',e=>{if(!copyingReference||!e.clipboardData)return;e.preventDefault();e.clipboardData.setData('text/plain',copyingReference.plain);e.clipboardData.setData('text/html',copyingReference.html);});
  function positionReferenceToolbar(row,rect){
    const value=api.blockReference?.(row.dataset.page,row.dataset.block);if(!value){referenceToolbar.hidden=true;return;}
    referenceToolbar._reference={pageId:value.pageId,blockId:value.blockId};referenceToolbar._plain=value.text||value.pageTitle||'Block reference';
    referenceToolbar.style.left=Math.max(8,Math.min(innerWidth-190,rect.left+rect.width/2-90))+'px';referenceToolbar.style.top=Math.max(8,rect.top-38)+'px';referenceToolbar.hidden=false;
  }
  // Text selection alone should not surface the reference action. The block
  // context menu invokes it explicitly when the selection belongs to a block.
  document.addEventListener('selectionchange',()=>{referenceToolbar.hidden=true;});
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
    if(input&&app.classList.contains('focus-mode')&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='a'){
      const container=input.closest('.blocks'),visible=container?[...container.querySelectorAll('[data-block]')]:[];
      if(visible.length){e.preventDefault();e.stopImmediatePropagation();input.athensEditor?.commands.blur();selectRange(visible[0],visible.at(-1));focusRow(visible.at(-1));}
      return;
    }
    if(input||!selected.size)return;
    if(e.key==='Escape'){e.preventDefault();clear();}
    else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();e.stopImmediatePropagation();remove();}
    else if(e.key==='Tab'){
      const p=page();if(!p)return;
      e.preventDefault();e.stopImmediatePropagation();
      const ids=selectedSubtrees(p.blocks,selected),direction=e.shiftKey?-1:1,pane=!!scope?.closest('.right-panel');
      const first=p.blocks.findIndex(b=>ids.has(b.id));
      if(first<0)return;
      const previous=p.blocks[first-1];
      if(direction>0&&!previous)return;
      const delta=direction>0?1:-1;
      api.checkpoint();
      for(const b of p.blocks)if(ids.has(b.id))b.depth=Math.max(0,b.depth+delta);
      clear();api.save();api.render();
      const next=p.blocks.find(b=>ids.has(b.id));
      if(next)api.focus(next.id,p.id,pane);
    }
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
    if(!e.clipboardData)return;
    const row=e.target.closest('[data-block]');if(!row)return;
    let ref=null;{const wrapper=document.createElement('div');wrapper.innerHTML=e.clipboardData.getData('text/html');const marker=wrapper.querySelector('[data-athens-block-reference]');if(marker){const [pageId,blockId]=marker.dataset.athensBlockReference.split(':');try{ref={pageId:decodeURIComponent(pageId),blockId:decodeURIComponent(blockId)};}catch{}}}
    if(!ref&&lastCopiedReference){const plain=e.clipboardData.getData('text/plain');if(plain===lastCopiedReference.text)ref=lastCopiedReference;}
    if(ref?.pageId&&ref?.blockId&&api.blockReference?.(ref.pageId,ref.blockId)){
      e.preventDefault();const p=api.page(row.dataset.page),pane=!!row.closest('.right-panel');if(!p)return;
      const ids=selected.size?selectedSubtrees(p.blocks,selected):new Set();
      const selectedFirst=selected.size?p.blocks.findIndex(b=>selected.has(b.id)):-1;
      const at=selectedFirst>=0?selectedFirst:p.blocks.findIndex(b=>b.id===row.dataset.block)+1;
      const depth=selectedFirst>=0?p.blocks[selectedFirst].depth:(p.blocks.find(b=>b.id===row.dataset.block)?.depth||0);
      if(p.id===ref.pageId&&ids.has(ref.blockId))return;
      api.checkpoint();p.blocks=p.blocks.filter(b=>!ids.has(b.id));
      const inserted={...api.emptyBlock(),depth,blockRef:{pageId:ref.pageId,blockId:ref.blockId}};
      p.blocks.splice(Math.max(0,at),0,inserted);clear();api.save();api.render();api.focus(inserted.id,p.id,pane);return;
    }
    if(e.target.closest('input,textarea,[contenteditable="true"],[role="dialog"]'))return;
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
  function hasTextSelection(row){
    const field=document.activeElement;
    if(field instanceof HTMLTextAreaElement)return field.closest('[data-block]')===row&&field.selectionStart!==field.selectionEnd;
    const selection=window.getSelection();
    if(!selection||selection.isCollapsed||!selection.rangeCount)return false;
    const element=node=>node?.nodeType===1?node:node?.parentElement;
    return element(selection.anchorNode)?.closest('[data-block]')===row&&element(selection.focusNode)?.closest('[data-block]')===row;
  }
  function copyReference(row){
    const value=api.blockReference?.(row.dataset.page,row.dataset.block);if(!value)return;
    referenceToolbar._reference={pageId:value.pageId,blockId:value.blockId};
    referenceToolbar._plain=value.text||value.pageTitle||'Block reference';
    referenceToolbar.click();
  }
  return {clear,hasTextSelection,copyReference};
}
