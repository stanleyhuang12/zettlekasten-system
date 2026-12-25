import {bindBlockDrag} from './block-drag.js';
import {learningContext} from './learning-context.js';
import {mergeWorkspace} from './workspace-merge.js';
import {PanelLayout} from './panels.js';
import {mountPDFReaders,disposePDFReader,revealPDFQuote} from './pdf-reader.js';
import {resolveArticle,safePDF} from './article-reader.js';
import {shortcutSettings,shortcutsHTML,bindShortcuts,pinButtonHTML,openPinPicker,pageOptionsHTML,bindPageOptions} from './shortcuts.js';
import {createMarkdown,taskMarker,toggleTask} from './markdown.js';
import {mountSelection} from './selection.js?v=20261027-writer-selection';
import {tags,scholarURL,referenceIndex,referenceColor,syncPeople,syncLinkedPages} from './tags.js';
import {mergeLogseq} from './logseq.js';
import {graphHTML, mountGraph} from './graph.js';
import {treeDiagramHTML,exportTreeDiagram} from './tree-diagram.js';
const graphState={}; let disposeGraph=()=>{};
import {openGoogleDrive} from './google-drive.js';
import {resizeHandle,bindResizers,bindPanelDrag} from './resize.js';
import {openGitHub} from './github.js';
import {mountActivity} from './activity.js';
let disposeActivity=()=>{};
import {calendarHTML,mountCalendar} from './calendar.js';
let githubConnected=false;
import {mountEditor,finishEditor,activeEditor} from './editor.js?v=20261027-writer-selection';
import {uid,block,links,dailyTitle,dailyPages,pageIconName,backlinks,indent,validData,noteEditTracker} from './model.js';
let searchIndex=0,returnFocus=null,activePane=false,activePanelId=null,activeReference=null;
const undoStack=[],redoStack=[];let lastTyped=0;
function checkpoint(force=true){const now=Date.now();if(force||now-lastTyped>700){undoStack.push(JSON.stringify(data));if(undoStack.length>100)undoStack.shift();}lastTyped=force?0:now;redoStack.length=0;}
function restoreEdit(direction){const from=direction<0?undoStack:redoStack,to=direction<0?redoStack:undoStack;if(!from.length)return;const focused=captureFocus();document.activeElement?.blur();to.push(JSON.stringify(data));data=JSON.parse(from.pop());if(!data.pages.some(p=>p.id===current))current=data.pages[0].id;if(side&&!data.pages.some(p=>p.id===side))side=null;save();render();restoreFocus(focused);lastTyped=0;}
function captureFocus(){const active=activeEditor();if(!active)return null;const row=active.el.closest('[data-block]'),selection=active.editor.state.selection;return {reference:active.el.closest('[data-reference]')?.dataset.reference||null,id:row.dataset.block,index:data.pages.find(p=>p.id===row.dataset.page)?.blocks.findIndex(b=>b.id===row.dataset.block)||0,pid:row.dataset.page,caret:selection.from,end:selection.to,pane:!!row.closest('.right-panel'),panelId:row.closest('[data-page-panel]')?.dataset.pagePanel||null};}
function restoreFocus(f){if(f){activePane=f.pane;activePanelId=f.panelId||null;activeReference=f.reference||null;const p=data.pages.find(p=>p.id===f.pid),id=p?.blocks.some(b=>b.id===f.id)?f.id:p?.blocks[Math.min(f.index||0,p.blocks.length-1)]?.id;focusBlock(id,f.pid,f.caret);const editor=activeEditor()?.editor;if(editor){const max=editor.state.doc.content.size;editor.commands.setTextSelection({from:Math.min(f.caret,max),to:Math.min(f.end,max)});}}}
function icon(name){const paths={time:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',book:'<path d="M12 5C8 2 4 3 2 4v15c3-2 7-1 10 1 3-2 7-3 10-1V4c-3-1-7-2-10 1Zm0 0v15"/>',person:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-3a8 8 0 0 1 16 0v3"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="1"/><path d="M7 3v4m10-4v4M3 10h18"/>',pages:'<path d="M7 3h12v15H7zM4 7v14h11M10 7h6m-6 4h6"/>',graph:'<circle cx="5" cy="6" r="2.5"/><circle cx="19" cy="5" r="2.5"/><circle cx="12" cy="19" r="2.5"/><path d="m7.5 6 9-1M6 8l5 9m7-10-5 10"/>',search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',page:'<path d="M6 3h8l4 4v14H6zM14 3v5h4"/>',panelLeft:'<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M9 4v16"/>',panel:'<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M15 4v16"/>',back:'<path d="m14 6-6 6 6 6"/>',forward:'<path d="m10 6 6 6-6 6"/>',more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'};return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name]||paths.page}</svg>`;}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key='athens.local.v1';
const seed=()=>({version:1,pages:[
{id:uid(),title:dailyTitle(),daily:true,blocks:[block('A little space to slow down and think.'),block('What’s on my mind today?'),block('Explore how [[Connected thinking]] can turn scattered ideas into something meaningful.',1),block('Make room for a few [[Small rituals]].',1),block('Build something worth coming back to.'),block('Start with a thought. Follow the connections.',1)]},
{id:uid(),title:'Welcome to Athens',blocks:[block('Your thoughts deserve a place to grow.'),block('Athens is a quiet, local space for notes, ideas, and the connections between them.'),block('A few things to try'),block('Click any bullet and start writing. Press Enter for a new block.',1),block('Use Tab to indent and Shift + Tab to move a block back.',1),block('Connect your ideas with [[double brackets]]. Every link creates a path in both directions.',1),block('Find anything with ⌘K, or open a page in the side panel with Shift + click.',1),block('Your notes sync through the local Athens server. Export a backup from the workspace menu.'),block('Explore [[Connected thinking]] and [[Small rituals]].')]},
{id:uid(),title:'Connected thinking',blocks:[block('Ideas become more useful when they have somewhere to connect.'),block('Instead of deciding where a thought belongs, ask what it relates to.'),block('Write freely. Add links as you notice them. Let structure emerge.'),block('A daily practice of [[Small rituals]] makes this easier.')]},
{id:uid(),title:'Small rituals',blocks:[block('Small things, repeated with intention.'),block('A morning page, before opening the inbox.'),block('One interesting idea saved each day.'),block('A weekly walk through [[Connected thinking]].')]}
]});
let data;try{data=JSON.parse(localStorage.getItem(key));}catch{}const hadLocalData=validData(data);if(!hadLocalData)data=seed();
const noteEdits=noteEditTracker();
const panelLayout=new PanelLayout();
let writerPanelOpen=false;
let sidePanels=[],expandedPanels=new Set(),panelScrolls=new Map();
let current=data.pages[0].id,view=new URLSearchParams(location.search).get('view')==='time'?'time':'daily',side=null,query='',modal=false,menu=false,collapsed=new Set(),history=[],future=[];
let focusMode=localStorage.getItem('athens.focus-mode')==='true',writerReturn=null,writerFocus=null;
let writerSize=Math.max(16,Math.min(30,Number(localStorage.getItem('athens.writer-size'))||22));
const app=document.querySelector('#app');
app.addEventListener('pointerdown',e=>{if(e.target.closest('#focus-mode,[data-writer-size]'))writerFocus=captureFocus();});
app.addEventListener('input',event=>{
 const input=event.target.closest('[data-tree-label]');if(!input)return;
 const row=input.closest('[data-block]'),p=data.pages.find(page=>page.id===row?.dataset.page),b=p?.blocks.find(block=>block.id===input.dataset.treeLabel);if(!b)return;
 checkpoint(false);b.text=input.value;scheduleSave();
});
app.addEventListener('focusin',event=>{
 const input=event.target.closest('[data-tree-label]');if(!input||!writerActive())return;
 app.querySelectorAll('.writer-current').forEach(row=>row.classList.remove('writer-current'));
 input.closest('.block-row')?.classList.add('writer-current');app.classList.add('writer-has-focus');
 requestAnimationFrame(()=>{const scroll=input.closest('.tree-diagram-scroll')||input.closest('.article-reader + .document,.panel-body')||input.closest('.main-scroll');if(!scroll)return;const bounds=scroll.getBoundingClientRect(),caret=input.getBoundingClientRect(),delta=(caret.top+caret.bottom)/2-bounds.top-bounds.height*.46;if(Math.abs(delta)>2)scroll.scrollTop+=delta;const horizontal=(caret.left+caret.right)/2-bounds.left-bounds.width*.46;if(Math.abs(horizontal)>2)scroll.scrollLeft+=horizontal;});
});
function showTreeHandle(node){
 const canvas=node?.closest('.tree-diagram-canvas');if(!canvas)return;
 const owner=node.dataset.treeNode;
 canvas.querySelectorAll('.tree-node-plus').forEach(item=>{
  const active=item.dataset.treeOwner===owner;item.classList.toggle('is-visible',active);if(!active)return;
  item.style.left=`${node.offsetLeft+node.offsetWidth/2}px`;item.style.top=`${node.offsetTop+node.offsetHeight}px`;
 });
}
app.addEventListener('pointerover',event=>{
 const node=event.target.closest('.tree-diagram-node'),control=event.target.closest('.tree-node-plus');
 if(node)showTreeHandle(node);else if(control){const owner=control.closest('.tree-diagram-canvas')?.querySelector(`[data-tree-node="${CSS.escape(control.dataset.treeOwner)}"]`);if(owner)showTreeHandle(owner);}
});
app.addEventListener('pointerout',event=>{
 const node=event.target.closest('.tree-diagram-node'),control=event.target.closest('.tree-node-plus'),canvas=(node||control)?.closest('.tree-diagram-canvas');if(!canvas)return;
 const nextNode=event.relatedTarget?.closest?.('.tree-diagram-node'),nextControl=event.relatedTarget?.closest?.('.tree-node-plus');
 if((node&&nextNode===node)||(control&&nextControl===control))return;
 if(nextNode)showTreeHandle(nextNode);else if(nextControl){const ownerNode=canvas.querySelector(`[data-tree-node="${CSS.escape(nextControl.dataset.treeOwner)}"]`);if(ownerNode)showTreeHandle(ownerNode);}else canvas.querySelectorAll('.tree-node-plus').forEach(item=>item.classList.remove('is-visible'));
});
let treeHandleDrag=null,ignoreTreeNativeClick=false;
app.addEventListener('pointerdown',event=>{
 const handle=event.target.closest('.tree-node-plus');if(!handle||event.button!==0)return;
 const canvas=handle.closest('.tree-diagram-canvas');if(!canvas)return;
 treeHandleDrag={handle,canvas,pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,left:parseFloat(handle.style.left),top:parseFloat(handle.style.top),dragged:false};
 handle.setPointerCapture?.(event.pointerId);event.preventDefault();
});
app.addEventListener('pointermove',event=>{
 const drag=treeHandleDrag;if(!drag||drag.pointerId!==event.pointerId)return;
 const dx=event.clientX-drag.startX,dy=event.clientY-drag.startY;if(!drag.dragged&&Math.hypot(dx,dy)<4)return;
 drag.dragged=true;drag.handle.classList.add('is-dragging');
 const bounds=drag.canvas.getBoundingClientRect(),scaleX=drag.canvas.offsetWidth/bounds.width||1,scaleY=drag.canvas.offsetHeight/bounds.height||1;
 const nudge=(value,scale)=>Math.max(-18,Math.min(18,value*scale));
 drag.handle.style.left=`${drag.left+nudge(dx,scaleX)}px`;drag.handle.style.top=`${drag.top+nudge(dy,scaleY)}px`;
});
app.addEventListener('pointerup',event=>{
 const drag=treeHandleDrag;if(!drag||drag.pointerId!==event.pointerId)return;treeHandleDrag=null;
 drag.handle.classList.remove('is-dragging');
 const bounds=drag.canvas.getBoundingClientRect(),inside=event.clientX>=bounds.left&&event.clientX<=bounds.right&&event.clientY>=bounds.top&&event.clientY<=bounds.bottom;
 drag.handle.style.left=`${drag.left}px`;drag.handle.style.top=`${drag.top}px`;
 if(drag.dragged){const distance=Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY);ignoreTreeNativeClick=true;if(inside&&distance>=28)drag.handle.click();setTimeout(()=>{ignoreTreeNativeClick=false;},0);}
});
app.addEventListener('pointercancel',()=>{if(!treeHandleDrag)return;treeHandleDrag.handle.classList.remove('is-dragging');treeHandleDrag.handle.style.left=`${treeHandleDrag.left}px`;treeHandleDrag.handle.style.top=`${treeHandleDrag.top}px`;treeHandleDrag=null;});
app.addEventListener('click',event=>{if(ignoreTreeNativeClick&&event.detail!==0){event.preventDefault();event.stopImmediatePropagation();ignoreTreeNativeClick=false;}},true);
app.addEventListener('click',event=>{
 const addChild=event.target.closest('[data-tree-add-child]'),addSibling=event.target.closest('[data-tree-add-sibling]'),removeNode=event.target.closest('[data-tree-delete]');
 if(addChild||addSibling||removeNode){event.preventDefault();event.stopImmediatePropagation();const action=addChild||addSibling||removeNode,rootRow=action.closest('[data-page]'),root=action.closest('[data-tree-root]')?.dataset.treeRoot,p=data.pages.find(page=>page.id===rootRow?.dataset.page),nodeId=action.dataset.treeAddChild||action.dataset.treeAddSibling||action.dataset.treeDelete,index=p?.blocks.findIndex(block=>block.id===nodeId);if(!p||index<0||nodeId===root&&removeNode)return;const target=p.blocks[index];checkpoint();if(removeNode){let end=index+1;while(end<p.blocks.length&&p.blocks[end].depth>target.depth)end++;p.blocks.splice(index,end-index);save();render();return;}let insertion=index+1;while(insertion<p.blocks.length&&p.blocks[insertion].depth>target.depth)insertion++;const depth=target.depth+(addChild?1:0),created=block('',depth);p.blocks.splice(insertion,0,created);save();render();requestAnimationFrame(()=>app.querySelector(`[data-tree-label="${created.id}"]`)?.focus());return;}
 const toggle=event.target.closest('[data-tree-toggle]'),download=event.target.closest('[data-tree-export]');if(!toggle&&!download)return;
 event.preventDefault();event.stopImmediatePropagation();
 if(toggle){const row=toggle.closest('[data-page]'),p=data.pages.find(page=>page.id===row?.dataset.page),b=p?.blocks.find(block=>block.id===toggle.dataset.treeToggle);if(!b)return;checkpoint();if(b.treeDiagram)delete b.treeDiagram;else b.treeDiagram=true;app.classList.remove('writer-has-focus','writer-typing');app.querySelectorAll('.writer-current').forEach(node=>node.classList.remove('writer-current'));save();render();return;}
 const section=download.closest('.tree-diagram'),row=download.closest('[data-page]'),p=data.pages.find(page=>page.id===row?.dataset.page);if(section)void exportTreeDiagram(section,p?.title||'Tree diagram');
},true);
let saveError=false;let references=referenceIndex(data.pages);
const refsFor=title=>references.get(title)||[];
let pendingSave=null,unsavedSince=null;
let diskSavedAt=null,diskSnapshot=null,syncMessage="",diskPendingSince=null;
let lastInputAt=0,syncDirtySince=null,lastSyncAt=0,lastLocalJSON=JSON.stringify(data),pendingRemote=null;
function updateSaveStatus(){
 const onDisk=diskSnapshot!==null&&diskSnapshot===lastLocalJSON&&pendingSave===null;
 if(onDisk)diskPendingSince=null;else diskPendingSince??=Date.now();
 const el=document.querySelector('.save-state');if(!el)return;
 el.hidden=onDisk||Date.now()-diskPendingSince<60000;
 el.dataset.state=syncFailed||saveError?'warning':onDisk?'saved':'pending';
 el.textContent=syncFailed?(saveError?'Not saved — retry':'Browser only — retry'):onDisk?(saveError?'Saved to disk · browser full':'Saved to disk'):'Save to disk — retry';
 el.title=(diskSavedAt?'Last confirmed disk save: '+new Date(diskSavedAt).toLocaleTimeString()+'. ':'')+(syncMessage||'Saved on this computer in .local/workspace.json. Click to save now.');
}
function cacheSyncBase(value){
 syncBase=value;
 try{localStorage.setItem('athens.sync-base.v1',JSON.stringify(value));}catch{
  // A stale persisted merge base could resurrect deleted notes after reload.
  try{localStorage.removeItem('athens.sync-base.v1');}catch{}
 }
}
function syncViews(){
 references=referenceIndex(data.pages);
 // Replacing a mirrored paragraph between pointerdown and click loses the click.
 for(const row of app.querySelectorAll('.block-row')){const b=data.pages.find(p=>p.id===row.dataset.page)?.blocks.find(b=>b.id===row.dataset.block),el=row.querySelector('[data-edit]'),shown=b?.blockRef?resolveBlockReference(b.blockRef)?.block:b;if(b&&el&&!el.matches(':active')&&!el.querySelector('[data-rich-editor],textarea')){const html=formatted(shown?.text||'')||'';if(el.innerHTML!==html)el.innerHTML=html;}}
 for(const doc of app.querySelectorAll('.document[data-document]')){const p=data.pages.find(p=>p.id===doc.dataset.document);if(p){const el=doc.querySelector('.references'),html=referenceHTML(p);if(el&&el.outerHTML!==html){
 const editing=el.querySelector('[data-rich-editor],textarea')?.closest('[data-reference]');
 if(!editing)el.outerHTML=html;
 else {
  const template=document.createElement('template');template.innerHTML=html;const next=template.content.firstElementChild;
  el.hidden=false;el.querySelector('h3').innerHTML=next.querySelector('h3').innerHTML;
  // Keep the active reference connected so typing, selection and IME composition survive.
  for(const group of el.querySelectorAll(':scope>[data-reference]'))if(group!==editing)group.remove();
  let passed=false;
  for(const group of next.querySelectorAll(':scope>[data-reference]')){if(group.dataset.reference===editing.dataset.reference){passed=true;continue;}el.insertBefore(group,passed?null:editing);}
 }
}}}
}
let typingSaveStarted=null;
function scheduleSave(){
 lastInputAt=Date.now();syncDirtySince??=lastInputAt;unsavedSince??=lastInputAt;typingSaveStarted??=lastInputAt;
 if(pendingSave!==null)clearTimeout(pendingSave);
 // Keep workspace scans and DOM updates off the keystroke path. A maximum
 // delay still backs up continuous writing; blur/pagehide flush immediately.
 pendingSave=setTimeout(()=>{pendingSave=null;save();syncViews();void mountLearningBlocks();},Math.max(0,Math.min(350,2000-(lastInputAt-typingSaveStarted))));
 updateSaveStatus();
}
function save(){typingSaveStarted=null;if(pendingSave!==null){clearTimeout(pendingSave);pendingSave=null;}syncLinkedPages(data,activeEditor()?.pendingLink());noteEdits.record(data.pages);references=referenceIndex(data.pages);try{const serialized=JSON.stringify(data);if(serialized!==lastLocalJSON){syncDirtySince??=Date.now();lastInputAt=Date.now();lastLocalJSON=serialized;}localStorage.setItem(key,serialized);saveError=false;unsavedSince=null;}catch{saveError=true;unsavedSince??=Date.now();}updateSaveStatus();}
setInterval(()=>{if(saveError)save();updateSaveStatus();},1000);
function toast(message){document.querySelector('.toast')?.remove();const el=document.createElement('div');el.className='toast';el.textContent=message;document.body.append(el);setTimeout(()=>el.remove(),4500);}
function page(){return data.pages.find(p=>p.id===current);}
function ensure(title){title=String(title).trim();let p=data.pages.find(p=>p.title.trim().toLocaleLowerCase()===title.toLocaleLowerCase());if(!p&&title){p={id:uid(),title,blocks:[block()]};data.pages.push(p);save();}return p;}
function activatePanel(id,columnId){panelLayout.open(id,columnId);sidePanels=panelLayout.pages;expandedPanels.add(id);side=id;}
function sidePanelsHTML(){
 return panelLayout.columns.map((column,columnIndex)=>{
  const expandedColumn=column.pages.some(id=>expandedPanels.has(id));
  return `${expandedColumn?resizeHandle(columnIndex===0?'right':column.id,'panel column'):''}<aside class="right-panel panel-column${expandedColumn?' expanded-column':' collapsed-column'}" data-panel-column="${column.id}" aria-label="Page column ${columnIndex+1}">${column.pages.map((id,index)=>{
   const p=data.pages.find(p=>p.id===id),expanded=expandedPanels.has(id);
   const separator=expanded&&column.pages.slice(0,index).some(pid=>expandedPanels.has(pid))?`<div class="stack-resize-handle" data-resize-stack="${id}" role="separator" aria-label="Resize panels above and below ${esc(p.title)}" aria-orientation="horizontal" tabindex="0"></div>`:'';
   return `${separator}<section class="page-panel${expanded?' expanded':''}" data-page-panel="${id}" aria-label="${esc(p.title)} panel"><div class="panel-header"><span class="panel-grip" aria-hidden="true">⠿</span><button class="panel-toggle" data-toggle-panel="${id}" aria-expanded="${expanded}" aria-controls="panel-body-${id}"><span aria-hidden="true">${expanded?'⌄':'›'}</span>${icon(pageIconName(p))}<span class="panel-title">${esc(p.title)}</span></button><div class="panel-reorder"><button data-move-panel="${id}" data-direction="-1" aria-label="Move ${esc(p.title)} panel up" ${index===0?'disabled':''}>↑</button><button data-move-panel="${id}" data-direction="1" aria-label="Move ${esc(p.title)} panel down" ${index===column.pages.length-1?'disabled':''}>↓</button><button data-split-panel="${id}" aria-label="Move ${esc(p.title)} to a new column" ${column.pages.length===1?'disabled':''}>⇥</button>${columnIndex?`<button data-stack-panel="${id}" aria-label="Stack ${esc(p.title)} in previous column">⇤</button>`:''}</div><button ${side===id?'id="close-panel" ':''}data-close-panel="${id}" aria-label="Close ${esc(p.title)} panel">×</button></div><div class="panel-body" id="panel-body-${id}"${expanded?'':' hidden'}>${expanded?readerHTML(p)+docHTML(p,true):''}</div></section>`;
  }).join('')}</aside>`;
 }).join('');
}
function open(id,panel=false,columnId){if(panel&&writerActive())writerPanelOpen=true;if(panel){activatePanel(id,columnId);}else{history.push({current,view});future=[];current=id;view='page';}modal=false;render();if(panel)app.querySelector(`[data-page-panel="${id}"] .panel-header`)?.scrollIntoView({block:'nearest',inline:'nearest'});}
const articlePending=new Set(),articleErrors=new Map(),readerSources=new Map();
function readerHTML(p){
 if(!p.article)return '';
 const url=safePDF(readerSources.get(p.id)||p.article.pdfURL),error=articleErrors.get(p.id);
 return `<section class="article-reader" data-reader="${p.id}"><div class="article-toolbar">${url?`<button type="button" data-toggle-pdf aria-expanded="true">Hide PDF</button><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open PDF ↗</a>`:'<strong>Article PDF</strong>'}</div>${url?`<div class="article-pdf" data-pdf-url="${esc(url)}" data-pdf-page="${p.id}"></div>`:`<p class="article-help" role="status">${articlePending.has(p.id)?'Finding the article’s PDF…':esc(error||'Add a PDF link to read alongside your notes.')}</p>`}<details class="pdf-link-settings" ${url?'':'open'}><summary>${url?'Change PDF':'Add PDF link'}</summary><form class="article-pdf-form" data-article-form="${p.id}"><input type="url" name="pdf" aria-label="Article PDF URL" placeholder="Paste a PDF URL" required><button type="submit">Load PDF</button></form></details></section>`;
}
function setPDFVisible(reader,visible){
 const button=reader.querySelector('[data-toggle-pdf]');
 reader.querySelector('.article-pdf').hidden=!visible;
 reader.querySelector('.pdf-link-settings').hidden=!visible;
 button.setAttribute('aria-expanded',String(visible));
 button.textContent=visible?'Hide PDF':'Show PDF';
}
function bindArticleForms(){
 for(const button of app.querySelectorAll('[data-toggle-pdf]')){
  button.onclick=()=>setPDFVisible(button.closest('.article-reader'),button.getAttribute('aria-expanded')!=='true');
 }
 mountPDFReaders(app,({pageId,text,pageNumber,url,rects})=>{
 const p=data.pages.find(p=>p.id===pageId);if(!p)return;
 finishEditor();
 let quote=p.blocks.find(b=>b.pdfQuote?.text===text&&b.pdfQuote?.page===pageNumber&&b.pdfQuote?.url===url),comment;
 if(quote){const index=p.blocks.indexOf(quote);comment=p.blocks[index+1];if(!comment||comment.depth<=quote.depth){checkpoint();comment=block('',quote.depth+1);p.blocks.splice(index+1,0,comment);}}
 else{checkpoint();quote=block('> '+text.replace(/\n/g,'\n> '));quote.pdfQuote={text,page:pageNumber,url,rects};comment=block('',1);p.blocks.push(quote,comment);}
 collapsed.delete(quote.id);save();
 // Keep the live PDF and main page in place while adding the outline blocks.
 const positions=[...app.querySelectorAll('.main-scroll,.panel-body,.article-reader + .document,.pdf-scroll')].map(el=>({el,top:el.scrollTop,left:el.scrollLeft}));
 for(const doc of app.querySelectorAll(`.document[data-document="${p.id}"]`))doc.querySelector('.blocks').innerHTML=blocksHTML(p,!!doc.closest('.right-panel'));
 syncViews();
 for(const {el,top,left} of positions){el.scrollTop=top;el.scrollLeft=left;}
 const notes=app.querySelector(`[data-reader="${p.id}"] + .document`);
 const row=notes?.querySelector(`[data-block="${comment.id}"]`);
 if(row){
  const bounds=notes.getBoundingClientRect(),target=row.getBoundingClientRect();
  if(target.bottom>bounds.bottom||target.top<bounds.top)notes.scrollTop+=target.bottom-bounds.bottom+16;
 }
 },(pageId,url,pageNumber)=>data.pages.find(p=>p.id===pageId)?.blocks.filter(b=>b.pdfQuote?.url===url&&b.pdfQuote?.page===pageNumber).map(b=>b.pdfQuote)||[]);app.querySelectorAll('[data-article-form]').forEach(form=>form.onsubmit=e=>{e.preventDefault();const url=safePDF(new FormData(form).get('pdf'));if(!url){toast('Use an http or https PDF link.');return;}const p=data.pages.find(p=>p.id===form.dataset.articleForm);checkpoint();p.article={pdfURL:url};readerSources.delete(p.id);articleErrors.delete(p.id);save();refreshReader(p);});}
function refreshReader(p){const el=app.querySelector(`[data-reader="${p.id}"]`);if(el){disposePDFReader(el);el.outerHTML=readerHTML(p);bindArticleForms();}}
async function openArticle(title,columnId){
 finishEditor();checkpoint();const p=ensure(title);p.article=p.article||{};
 const lookup=!p.article.pdfURL&&!articlePending.has(p.id);
 const request=lookup?resolveArticle(title,{signal:AbortSignal.timeout(25000)}):null;
 if(lookup)articlePending.add(p.id);
 open(p.id,true,columnId);
 if(!lookup){
  const reader=app.querySelector(`[data-reader="${p.id}"]`);
  if(reader?.querySelector('[data-toggle-pdf]'))setPDFVisible(reader,true);
  return;
 }
 try{
  const result=await request;
  if(data.pages.includes(p)&&!p.article.pdfURL){
   p.article=result;
   articleErrors.delete(p.id);
   refreshReader(p);
   save();
  }
 }catch(error){
  // A manual link can finish first. Keep that reader and its scroll position.
  if(data.pages.includes(p)&&!p.article.pdfURL){
   articleErrors.set(p.id,error.name==='TimeoutError'?'PDF lookup timed out. Paste a PDF link below or reopen to retry.':error.message);
   articlePending.delete(p.id);
   refreshReader(p);
  }
 }finally{articlePending.delete(p.id);}
}
app.addEventListener('contextmenu',e=>{
 const link=e.target.closest('[data-article],[data-link]');if(!link)return;
 const title=link.dataset.article||link.dataset.link,p=data.pages.find(p=>p.title===title);
 if(!link.hasAttribute('data-article')&&!p?.article)return;
 e.preventDefault();document.querySelector('.article-link-menu')?.hidePopover();
 const menu=document.createElement('div');menu.className='page-options-menu article-link-menu';menu.setAttribute('popover','manual');menu.setAttribute('role','menu');menu.setAttribute('aria-label','Article link options');
 const internal=document.createElement('button');internal.type='button';internal.setAttribute('role','menuitem');internal.textContent='Open PDF in Athens';internal.onclick=()=>{menu.hidePopover();openArticle(title);};menu.append(internal);
 for(const [label,url] of [['Search Google Scholar',scholarURL(title)],['Open PDF in browser',safePDF(p?.article?.pdfURL)]]){
  if(!url)continue;const item=document.createElement('a');item.setAttribute('role','menuitem');item.textContent=label+' ↗';item.href=url;item.target='_blank';item.rel='noopener noreferrer';item.onclick=()=>menu.hidePopover();menu.append(item);
 }
 const events=new AbortController();
 menu.addEventListener('toggle',()=>{if(!menu.matches(':popover-open')){events.abort();menu.remove();}});
 document.addEventListener('pointerdown',event=>{if(!menu.contains(event.target))menu.hidePopover();},{signal:events.signal});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();menu.hidePopover();link.focus();}},{capture:true,signal:events.signal});
 menu.onkeydown=event=>{
  if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;event.preventDefault();
  const items=[...menu.children],index=items.indexOf(document.activeElement);
  items[event.key==='Home'?0:event.key==='End'?items.length-1:(index+(event.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
 };
 document.body.append(menu);menu.showPopover();
 const bounds=link.getBoundingClientRect(),x=e.clientX||bounds.left,y=e.clientY||bounds.bottom;
 menu.style.left=Math.max(8,Math.min(x,innerWidth-menu.offsetWidth-8))+'px';menu.style.top=Math.max(8,Math.min(y,innerHeight-menu.offsetHeight-8))+'px';internal.focus();
});
app.addEventListener('contextmenu',event=>{
 if(event.defaultPrevented)return;
 const row=event.target.closest('.block-row[data-block]');if(!row)return;
 const p=data.pages.find(page=>page.id===row.dataset.page),b=p?.blocks.find(block=>block.id===row.dataset.block);if(!b||b.pdfQuote||b.learning)return;
 event.preventDefault();document.querySelector('.tree-context-menu')?.hidePopover();
 const menu=document.createElement('div');menu.className='page-options-menu tree-context-menu';menu.setAttribute('popover','manual');menu.setAttribute('role','menu');menu.setAttribute('aria-label','Bullet actions');
 const copyBlock=async(withMarkdown)=>{
  const task=taskMarker(b.text),source=task?b.text.slice(task.length):b.text,html=renderMarkdown(source);
  const wrapper=document.createElement('div');wrapper.innerHTML=html;wrapper.querySelectorAll('.bracket').forEach(node=>node.remove());
  const prefix=task?`${task.state} `:'';
  const plain=withMarkdown?b.text:prefix+(wrapper.innerText||wrapper.textContent||'');
  const rich=`<div>${prefix}${html}</div>`;
  try{
   await navigator.clipboard.write([new ClipboardItem({'text/plain':new Blob([plain],{type:'text/plain'}),'text/html':new Blob([rich],{type:'text/html'})})]);
  }catch{
   const textarea=document.createElement('textarea');textarea.value=plain;textarea.style.cssText='position:fixed;left:-10000px;top:0';document.body.append(textarea);textarea.select();
   const listener=e=>{if(!e.clipboardData)return;e.preventDefault();e.clipboardData.setData('text/plain',plain);e.clipboardData.setData('text/html',rich);};document.addEventListener('copy',listener,{capture:true,once:true});document.execCommand('copy');textarea.remove();
  }
  menu.hidePopover();
 };
 for(const [label,withMarkdown] of [['Copy with Markdown',true],['Copy without Markdown',false]]){const item=document.createElement('button');item.type='button';item.setAttribute('role','menuitem');item.textContent=label;item.onclick=()=>copyBlock(withMarkdown);menu.append(item);}
 const reference=document.createElement('button');reference.type='button';reference.setAttribute('role','menuitem');reference.textContent='Copy block reference';reference.onclick=()=>{menu.hidePopover();selection.copyReference(row);};menu.append(reference);
 const action=document.createElement('button');action.type='button';action.setAttribute('role','menuitem');action.textContent=b.treeDiagram?'Return to outline':'Generate tiling tree';action.onclick=()=>{menu.hidePopover();finishEditor();checkpoint();if(b.treeDiagram)delete b.treeDiagram;else b.treeDiagram=true;app.classList.remove('writer-has-focus','writer-typing');app.querySelectorAll('.writer-current').forEach(node=>node.classList.remove('writer-current'));save();render();};menu.append(action);
 const events=new AbortController();menu.addEventListener('toggle',()=>{if(!menu.matches(':popover-open')){events.abort();menu.remove();}});
 document.addEventListener('pointerdown',click=>{if(!menu.contains(click.target))menu.hidePopover();},{signal:events.signal});
 document.addEventListener('keydown',key=>{if(key.key==='Escape'){key.preventDefault();key.stopPropagation();menu.hidePopover();row.focus?.();}},{capture:true,signal:events.signal});
 menu.onkeydown=key=>{if(!['ArrowDown','ArrowUp','Home','End'].includes(key.key))return;key.preventDefault();const items=[...menu.children],index=items.indexOf(document.activeElement);items[key.key==='Home'?0:key.key==='End'?items.length-1:(index+(key.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();};
 document.body.append(menu);menu.showPopover();menu.style.left=Math.max(8,Math.min(event.clientX,innerWidth-menu.offsetWidth-8))+'px';menu.style.top=Math.max(8,Math.min(event.clientY,innerHeight-menu.offsetHeight-8))+'px';action.focus();
});
const renderMarkdown=createMarkdown((title,prefix)=>{const count=refsFor(title).length,kind=prefix==='--'?'scholar':prefix==='@'?'person':'page';const mark=kind==='scholar'?icon('book'):kind==='person'?icon('person'):'';const destination=kind==='scholar'?`data-article="${esc(title)}" href="#" aria-haspopup="menu"`:`href="#" data-link="${esc(title)}"`;return `<a ${destination} class="page-link tag-${kind}" style="color:${referenceColor(count)}" title="${count} references">${mark}<span class="bracket">[[</span>${esc(title)}<span class="bracket">]]</span></a>`;});
function formatted(text){const task=taskMarker(text);if(task)return `<button class="task-check ${task.state==='DONE'?'done':''}" data-task="toggle" role="checkbox" aria-checked="${String(task.state==='DONE')}" aria-label="Mark task ${task.state==='DONE'?'incomplete':'complete'}">${task.state==='DONE'?'✓':''}</button><span class="task-marker">${task.state}</span> <div class="task-body ${task.state==='DONE'?'task-done':''}">${renderMarkdown(text.slice(task.length))}</div>`;return renderMarkdown(text);}
function diagramTextHTML(text){const task=taskMarker(text);return `${task?`<span class="tree-task-preview ${task.state==='DONE'?'done':''}" aria-label="${task.state}">${task.state==='DONE'?'✓':'○'}</span> `:''}${renderMarkdown(task?text.slice(task.length):text)}`;}

function resolveBlockReference(ref,seen=new Set()){
 if(!ref||seen.has(`${ref.pageId}:${ref.blockId}`))return null;
 seen.add(`${ref.pageId}:${ref.blockId}`);
 const sourcePage=data.pages.find(p=>p.id===ref.pageId),sourceBlock=sourcePage?.blocks.find(b=>b.id===ref.blockId);
 if(!sourceBlock)return null;
 return sourceBlock.blockRef?resolveBlockReference(sourceBlock.blockRef,seen):{page:sourcePage,block:sourceBlock};
}

function pdfQuoteHTML(p,b){return `<button type="button" class="pdf-quote-reference" data-pdf-reference="${b.id}" data-source-page="${p.id}" aria-label="Show quoted passage on PDF page ${b.pdfQuote.page}"><blockquote>${esc(b.pdfQuote.text)}</blockquote><span class="pdf-reference-label">p. ${b.pdfQuote.page} ↗</span></button>`;}
async function showPDFReference(button){
 const p=data.pages.find(p=>p.id===button.dataset.sourcePage),b=p?.blocks.find(b=>b.id===button.dataset.pdfReference);if(!b?.pdfQuote)return;
 const quote=b.pdfQuote;
 if(!expandedPanels.has(p.id)||app.querySelector(`[data-reader="${p.id}"] [data-pdf-url]`)?.dataset.pdfUrl!==quote.url){const focus=captureFocus();readerSources.set(p.id,quote.url);activatePanel(p.id);render();restoreFocus(focus);}
 const reader=app.querySelector(`[data-reader="${p.id}"] [data-pdf-url]`);if(reader){setPDFVisible(reader.closest('.article-reader'),true);await revealPDFQuote(reader,quote);}
}
function blockRowHTML(p,b,depth=b.depth,reference=false,child=p.blocks[p.blocks.indexOf(b)+1]?.depth>b.depth){
 const source=resolveBlockReference(b.blockRef),shown=source?.block||b;
 const content=shown.treeDiagram?treeDiagramHTML(source?.page||p,shown,esc,diagramTextHTML):shown.learning?`<div class="block-text inline-learn-container" data-inline-learning="${shown.id}" data-learning-page="${source?.page.id||p.id}"></div>`:shown.pdfQuote?`<div class="block-text pdf-quote-readonly">${pdfQuoteHTML(source?.page||p,shown)}</div>`:`<div class="block-text" tabindex="0" data-edit="${b.id}">${formatted(shown.text)||''}</div>`;
 const origin=source?`<button class="block-reference-origin" type="button" data-block-reference-origin="${b.id}" data-origin-page="${source.page.id}" data-origin-block="${source.block.id}" title="Open original block on ${esc(source.page.title)}" aria-label="Open original block">↗</button>`:'';
 return `<div class="block-row${reference?' reference-text':''}${source?' block-reference':''}" style="--depth:${depth}" data-block="${b.id}" data-page="${p.id}"><button class="fold ${child?'has-child':''}" data-fold="${b.id}" title="Collapse children">${collapsed.has(b.id)?'›':'⌄'}</button><button class="bullet" aria-label="Drag to move block" title="Drag to move · ${shown.learning?'Select code block':child?'Collapse children':'Edit block'}" data-bullet="${b.id}">•</button>${origin}${content}</div>`;
}
function outlineHTML(p,entries,base=0,reference=false){
 // Empty source blocks are useful editing targets, but appear as stray bullets in excerpts.
 // Keep empty parents only when they provide structure for a nonempty descendant.
 if(reference&&entries[0]?.id!==activeReference){const visible=[];let nextDepth=null;for(let i=entries.length-1;i>=0;i--){const b=entries[i];if(b.text.trim()||b.pdfQuote||b.learning||(nextDepth!==null&&nextDepth>b.depth)){visible.push(b);nextDepth=b.depth;}}entries=visible.reverse();}
 let hiddenAt=null;return entries.map((b,i)=>{if(hiddenAt!==null&&b.depth>hiddenAt)return '';hiddenAt=null;if((collapsed.has(b.id)&&!writerActive())||b.treeDiagram)hiddenAt=b.depth;return blockRowHTML(p,b,b.depth-base,reference,entries[i+1]?.depth>b.depth);}).join('');
}
function blocksHTML(p,compact=false){return outlineHTML(p,p.blocks)+`<button class="add-block" data-add="${p.id}" aria-label="Start writing a new block">+</button>`;}
function referenceHTML(p){
 const refs=refsFor(p.title);
 const unlinked=data.pages.flatMap(page=>page.id===p.id?[]:page.blocks
  .filter(b=>b.text.toLocaleLowerCase().includes(p.title.toLocaleLowerCase())&&!links(b.text).some(title=>title.toLocaleLowerCase()===p.title.toLocaleLowerCase()))
  .map(block=>({page,block})));
 const excerpt=r=>{const start=r.page.blocks.indexOf(r.block);let end=start+1;while(end<r.page.blocks.length&&r.page.blocks[end].depth>r.block.depth)end++;
  return `<div class="blocks reference-blocks">${outlineHTML(r.page,r.page.blocks.slice(start,end),r.block.depth,true)}</div>`;};
 const group=(items,label)=>items.length?`<h3>${label} <span>⌄</span></h3>${items.map(r=>`<div class="reference" data-reference="${r.block.id}"><button class="reference-title" data-open="${r.page.id}">${esc(r.page.title)} <span>↗</span></button>${excerpt(r)}</div>`).join('')}`:'';
 return `<section class="references"${refs.length||unlinked.length?'':' hidden'}>${group(refs,`Linked reference${refs.length===1?'':'s'}`)}${group(unlinked,`Unlinked reference${unlinked.length===1?'':'s'}`)}</section>`;
}
function syncSidebar(){
 const hidden=!!data.sidebarHidden;
 app.classList.toggle('sidebar-hidden',hidden);
 for(const el of app.querySelectorAll(':scope>.sidebar,:scope>.resize-left'))el.hidden=hidden;
 const toggle=app.querySelector('#toggle-left');if(toggle)toggle.setAttribute('aria-expanded',String(!hidden));
}
function docHTML(p,compact=false){return `<article data-document="${p.id}" class="document ${compact?'compact':''}"><div class="eyebrow">${p.daily?'DAILY NOTES':'YOUR WORKSPACE'}</div><div class="page-title-row"><h1>${compact&&p.article?'Notes':(p.kind==='person'?icon('person'):'')+esc(p.title)}</h1>${compact&&p.article?`<button class="article-main" data-open="${p.id}" title="Write notes beside the PDF">Open notes in main pane</button>`:''}${pageOptionsHTML(p,compact)}</div>${p.source?.type==='google-doc'?`<a class="drive-source" href="https://docs.google.com/document/d/${encodeURIComponent(p.source.id)}/edit" target="_blank" rel="noopener noreferrer">Open original Google Doc ↗</a>`:''}${p.daily?`<div class="date-meta">${new Date(p.title).toLocaleDateString('en-US',{weekday:'long'})}</div>`:''}<div class="blocks">${blocksHTML(p,compact)}</div>${referenceHTML(p)}</article>`;}
const journalBatch=7;
let journalLimit=journalBatch,journalObserver=null;
function journalEndHTML(more){return `<div class="journal-end">${more?'<button type="button" data-load-journals>Load older days</button>':'<span>You’ve reached your earliest journal entry.</span>'}</div>`;}
function journalHTML(){
 const pages=dailyPages(data.pages);
 return `<section class="journal-feed" aria-label="Daily journal">${pages.slice(0,journalLimit).map(p=>docHTML(p)).join('')}${journalEndHTML(pages.length>journalLimit)}</section>`;
}
function watchJournal(){
 journalObserver?.disconnect();journalObserver=null;
 const feed=app.querySelector('.journal-feed'),end=feed?.querySelector('.journal-end'),button=end?.querySelector('button');
 if(!button)return;
 const load=()=>{
  if(!end.isConnected||view!=='daily')return;
  journalObserver?.disconnect();
  const pages=dailyPages(data.pages),fragment=document.createElement('template');
  fragment.innerHTML=pages.slice(journalLimit,journalLimit+journalBatch).map(p=>docHTML(p)).join('');
  bindPageOptions(fragment.content);
  end.before(fragment.content);void mountLearningBlocks();journalLimit+=journalBatch;
  end.outerHTML=journalEndHTML(pages.length>journalLimit);
  watchJournal();
 };
 button.onclick=load;
 if('IntersectionObserver' in window){journalObserver=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting))load();},{root:app.querySelector('.main-scroll'),rootMargin:'400px 0px'});journalObserver.observe(end);}
}
let scrollKey='';
function panelScroller(el){return el.querySelector('.article-reader + .document')||el.querySelector('.panel-body');}
function render(){journalObserver?.disconnect();panelLayout.prune(new Set(data.pages.map(p=>p.id)));sidePanels=panelLayout.pages;expandedPanels=new Set([...expandedPanels].filter(id=>sidePanels.includes(id)));if(side&&!expandedPanels.has(side))side=[...expandedPanels].at(-1)||null;shortcutSettings(data);finishEditor();selection.clear();syncPeople(data);save();disposeGraph();disposeActivity();document.querySelectorAll('.completion').forEach(el=>el.remove());const nextKey=current+view;const mainScroll=nextKey===scrollKey?(document.querySelector('.main-scroll')?.scrollTop||0):0;for(const el of app.querySelectorAll('.page-panel'))if(el.classList.contains('expanded'))panelScrolls.set(el.dataset.pagePanel,panelScroller(el).scrollTop);const columnsScroll=app.querySelector('.content')?.scrollLeft||0;scrollKey=nextKey;const p=page();const oldReaders=[...app.querySelectorAll('[data-reader]')],oldLearning=[...app.querySelectorAll('[data-inline-learning]')],learningFocus=document.activeElement?.closest('[data-inline-learning]')?document.activeElement:null;app.classList.toggle('focus-mode',focusMode&&view==='page');app.classList.toggle('writer-with-panel',writerPanelOpen&&expandedPanels.size>0);app.style.setProperty('--writer-size',writerSize+'px');app.innerHTML=`<aside class="sidebar"><button class="workspace" id="workspace"><span class="brand-mark">a</span><span>Athens</span><span class="workspace-chevron">⌄</span></button><button class="search-button" id="search"><span>${icon('search')}</span> Find a page <kbd>⌘ K</kbd></button><nav><button data-view="daily" class="${view==='daily'?'active':''}"><span>${icon('calendar')}</span> Daily Notes</button><button data-view="calendar" class="${view==='calendar'?'active':''}"><span>${icon('calendar')}</span> Calendar</button><button data-view="time" class="${view==='time'?'active':''}"><span>${icon('time')}</span> Time</button><button data-view="all" class="${view==='all'?'active':''}"><span>${icon('pages')}</span> All Pages <small>${data.pages.length}</small></button><button data-view="graph" class="${view==='graph'?'active':''}"><span>${icon('graph')}</span> Graph Overview</button><button data-link="People"><span>${icon('person')}</span> People</button></nav>${shortcutsHTML(data,current,view,icon)}<div class="sidebar-bottom"><button id="google-drive-connect" class="drive-sidebar" title="Connect Google Drive">▱ &nbsp; Google Drive</button><button id="github-connect" class="github-sidebar">↑ &nbsp; ${githubConnected?'Push to GitHub':'Connect GitHub'}</button></div></aside>${resizeHandle('left')}<main><header class="topbar"><div class="breadcrumbs"><button id="toggle-left" title="Toggle left sidebar" aria-label="Toggle left sidebar" aria-expanded="${!data.sidebarHidden}">${icon('panelLeft')}</button><button id="back" title="Go back" ${history.length?'':'disabled'}>${icon('back')}</button><button id="forward" title="Go forward" ${future.length?'':'disabled'}>${icon('forward')}</button><span class="crumb-divider">/</span><span>${view==='daily'?'Daily notes':view==='calendar'?'Calendar':view==='time'?'Time':view==='all'?'All pages':view==='graph'?'Graph overview':esc(p.title)}</span></div><div class="topbar-right">${writerActive()?`<div class="writer-tools" aria-label="Writer text size"><button data-writer-size="-1" aria-label="Decrease text size">A−</button><span aria-live="polite">${writerSize}</span><button data-writer-size="1" aria-label="Increase text size">A+</button></div>`:''}<button id="focus-mode" class="focus-toggle" aria-pressed="${writerActive()}" title="${writerActive()?'Exit Writer mode':'Enter Writer mode for this page'}">${writerActive()?'Exit Writer mode':'Writer mode'}</button><button class="save-state" hidden aria-live="polite" title="Save notes to disk now">Saving to disk…</button><button id="panel" title="${expandedPanels.size?'Collapse all panels':'Open side panel'}" aria-label="${expandedPanels.size?'Collapse all panels':'Open side panel'}" aria-expanded="${expandedPanels.size>0}">${icon('panel')}</button><button id="more" title="Workspace options">${icon('more')}</button></div></header><div class="content ${view==='time'?'time-content':view==='calendar'?'calendar-content':sidePanels.length?'with-panel':''}"><div class="main-scroll">${view==='time'?'<div class="aw-view"></div>':view==='calendar'?calendarHTML(()=>data.pages.flatMap(p=>p.blocks.filter(b=>{const m=taskMarker(b.text);return m&&['TODO','DOING','LATER','NOW','WAITING'].includes(m.state);}).map(b=>({id:b.id,pageId:p.id,pageTitle:p.title,title:b.text.slice(taskMarker(b.text).length),state:taskMarker(b.text).state})))):view==='all'?allHTML():view==='graph'?graphHTML():view==='daily'?journalHTML():docHTML(p)}</div>${view==='calendar'||view==='time'?'':sidePanelsHTML()}</div></main>${menu?`<div class="workspace-menu"><button id="export">↓ &nbsp; Export backup (.json)</button><button id="import">↑ &nbsp; Restore backup</button><button id="help">? &nbsp; Getting started</button></div>`:''}${modal?searchHTML():''}<input type="file" id="file-input" accept="application/json" hidden>`;for(const old of oldReaders){const next=app.querySelector(`[data-reader="${old.dataset.reader}"]`);if(next&&old.querySelector('[data-pdf-url]')?.dataset.pdfUrl===next.querySelector('[data-pdf-url]')?.dataset.pdfUrl)next.replaceWith(old);else disposePDFReader(old);}for(const old of oldLearning){const next=[...app.querySelectorAll('[data-inline-learning]')].find(el=>el!==old&&el.dataset.inlineLearning===old.dataset.inlineLearning&&el.dataset.learningPage===old.dataset.learningPage&&!oldLearning.includes(el));if(next)next.replaceWith(old);}if(learningFocus?.isConnected)learningFocus.focus({preventScroll:true});void mountLearningBlocks();syncSidebar();bind();updateSaveStatus();bindResizers(app);if(view==='calendar')mountCalendar(app);if(view==='time')disposeActivity=mountActivity(app.querySelector('.aw-view'));if(view==='graph')disposeGraph=mountGraph(app,data.pages,graphState,(title,panel)=>open(ensure(title).id,panel));document.querySelector('.main-scroll').scrollTop=mainScroll;for(const el of app.querySelectorAll('.page-panel.expanded'))panelScroller(el).scrollTop=panelScrolls.get(el.dataset.pagePanel)||0;app.querySelector('.content').scrollLeft=columnsScroll;watchJournal();}
function writerActive(){return focusMode&&view==='page';}
function toggleWriterMode(){
 const focused=modal?returnFocus:writerFocus||captureFocus();
 writerFocus=null;writerPanelOpen=false;
 if(writerActive()){
  focusMode=false;
  if(writerReturn&&current===writerReturn.target){({current,view}=writerReturn);}
 }else{
  let target=focused?.pid;
  if(!target&&view==='daily'){
   const bounds=app.querySelector('.main-scroll').getBoundingClientRect();
   target=[...app.querySelectorAll('.main-scroll .document[data-document]')].sort((a,b)=>{const visible=el=>{const r=el.getBoundingClientRect();return Math.max(0,Math.min(r.bottom,bounds.bottom)-Math.max(r.top,bounds.top));};return visible(b)-visible(a);})[0]?.dataset.document;
  }
  target=data.pages.some(p=>p.id===target)?target:current;
  writerReturn={current,view,target,scroll:app.querySelector('.main-scroll').scrollTop};
  current=target;view='page';focusMode=true;
 }
 localStorage.setItem('athens.focus-mode',String(focusMode));
 modal=false;returnFocus=null;menu=false;
 render();
 if(!focusMode&&writerReturn){app.querySelector('.main-scroll').scrollTop=writerReturn.scroll;writerReturn=null;}
 if(focused?.pid===current){focused.pane=false;focused.panelId=null;focused.reference=null;restoreFocus(focused);}
 else if(writerActive()){activePane=false;activePanelId=null;activeReference=null;const target=page().blocks.find(b=>!b.learning&&!b.pdfQuote);if(target)focusBlock(target.id,current,1);else app.querySelector('#focus-mode')?.focus({preventScroll:true});}else app.querySelector('#focus-mode')?.focus({preventScroll:true});
}
function allHTML(){return `<article class="document"><div class="eyebrow">YOUR WORKSPACE</div><h1>All pages <span class="count">${data.pages.length}</span></h1><button class="new-page" id="new-page">+ Create a page</button><div class="page-table"><div class="table-head"><span>Page</span><span>References</span></div>${data.pages.map(p=>`<button class="page-table-row" data-open="${p.id}"><span><i>◇</i>${esc(p.title)}</span><small>${refsFor(p.title).length}</small></button>`).join('')}</div></article>`;}
function searchResultsHTML(){const results=data.pages.filter(p=>(p.title+' '+p.blocks.map(b=>b.text).join(' ')).toLowerCase().includes(query.toLowerCase())).sort((a,b)=>{const q=query.toLowerCase();const score=p=>p.title.toLowerCase()===q?3:p.title.toLowerCase().startsWith(q)?2:p.title.toLowerCase().includes(q)?1:0;return score(b)-score(a);});return ((!query.trim()||['focus mode','writer mode','ia writer'].some(label=>label.includes(query.trim().toLowerCase())))?`<button data-focus-mode="true" role="option"><span>◉</span><div>${writerActive()?'Exit':'Enter'} Writer mode<small>Centered, minimal writing view</small></div><span>↵</span></button>`:'')+results.map(p=>`<div class="search-result-row"><button data-open="${p.id}" role="option"><span>${icon('page')}</span><div>${esc(p.title)}<small>${esc(p.blocks.map(b=>b.text).join(' ').slice(0,85))}</small></div><span>↵</span></button>${pinButtonHTML(data,p,{search:true})}</div>`).join('')+(query.trim()&&!data.pages.some(p=>p.title.toLowerCase()===query.trim().toLowerCase())?`<button data-create="true" role="option"><span>+</span><div>Create “${esc(query.trim())}”</div><span>↵</span></button>`:'');}
function searchHTML(){return `<div class="modal-backdrop"><section class="search-modal" role="dialog" aria-modal="true" aria-label="Find a page or command"><div class="search-input-wrap"><span>${icon('search')}</span><input id="query" role="combobox" aria-label="Find a page or command" aria-expanded="true" aria-controls="search-results" placeholder="Find a page or command…" value="${esc(query)}" autocomplete="off"><kbd>ESC</kbd></div><div class="search-label">PAGES & COMMANDS</div><div class="search-results" id="search-results" role="listbox">${searchResultsHTML()}</div><div class="search-footer">↑ ↓ select · Enter open · Shift+Enter side panel<span>Esc to return</span></div></section></div>`;}
function highlightSearch(){const buttons=[...document.querySelectorAll('.search-results [role=option]')];searchIndex=Math.max(0,Math.min(searchIndex,buttons.length-1));buttons.forEach((el,i)=>{el.id='search-option-'+i;el.classList.toggle('selected',i===searchIndex);el.setAttribute('aria-selected',String(i===searchIndex));});const active=buttons[searchIndex];if(active){document.querySelector('#query').setAttribute('aria-activedescendant',active.id);active.scrollIntoView({block:'nearest',inline:'nearest'});}}
function closeSearch(){modal=false;document.querySelector('.modal-backdrop')?.remove();restoreFocus(returnFocus);returnFocus=null;}
function search(){returnFocus=captureFocus();document.activeElement?.blur();activeEditor()?.finish(true);syncViews();modal=true;query='';searchIndex=0;app.insertAdjacentHTML('beforeend',searchHTML());bindSearch();document.querySelector('#query').focus();}
let inlineLearningModule,learningMountPending=false;
async function mountLearningBlocks(){
 if(learningMountPending)return;learningMountPending=true;
 try{if(!inlineLearningModule&&!app.querySelector('[data-inline-learning]'))return;
 inlineLearningModule??=await import('./learning.js');
 inlineLearningModule.mountInlineLearning(app,{
 read:(pid,bid)=>data.pages.find(p=>p.id===pid)?.blocks.find(b=>b.id===bid)?.learning,
 write:(pid,bid,state)=>{const b=data.pages.find(p=>p.id===pid)?.blocks.find(b=>b.id===bid);if(b){b.learning=state;scheduleSave();}},
 context:(pid,bid)=>{const p=data.pages.find(p=>p.id===pid);return p?learningContext(p,bid):'';},
 after:(pid,bid)=>{const p=data.pages.find(p=>p.id===pid),index=p?.blocks.findIndex(b=>b.id===bid);if(index===undefined||index<0)return;checkpoint();const b=block('',p.blocks[index].depth);p.blocks.splice(index+1,0,b);save();render();focusBlock(b.id,pid,0);}
 });}finally{learningMountPending=false;}
}
function openLearning(id=current,blockId){
 if(view==='all'||view==='graph'){view='page';current=id;}
 const p=data.pages.find(p=>p.id===id);if(!p)return;
 const active=activeEditor();blockId??=active?.el.closest('[data-page]')?.dataset.page===id?active.el.closest('[data-block]').dataset.block:null;
 document.activeElement?.blur();activeEditor()?.finish(true);checkpoint();
 let b=p.blocks.find(b=>b.id===blockId);
 if(!b){b=block();p.blocks.push(b);}
 else if(b.text.trim()&&!b.learning){const index=p.blocks.indexOf(b),next=block('',Math.min(b.depth+1,99));p.blocks.splice(index+1,0,next);b=next;}
 if(!b.learning){
  // Preserve old page-wide exercises by moving them into the first inline block.
  if(p.learning){b.learning=p.learning;delete p.learning;}
  else b.learning={version:1,language:'python',goal:'',experience:'some',sessions:[],selected:null,autoStart:!!learningContext(p,b.id)};
 }
 save();render();queueMicrotask(()=>app.querySelector(`[data-inline-learning="${b.id}"]`)?.scrollIntoView({block:'nearest'}));
}

function edit(el,caret){if(!el)return;activePane=!!el.closest('.right-panel');activePanelId=el.closest('[data-page-panel]')?.dataset.pagePanel||null;activeReference=el.closest('[data-reference]')?.dataset.reference||null;const row=el.closest('.block-row'),p=data.pages.find(p=>p.id===row.dataset.page),viewBlock=p?.blocks.find(b=>b.id===row.dataset.block);if(!viewBlock)return;const source=resolveBlockReference(viewBlock.blockRef),editorPage=source?.page||p,b=source?.block||viewBlock;if(b.pdfQuote||b.learning)return;
 const focus=(id,pid,position)=>{if(source&&id===b.id&&pid===editorPage.id){const scope=activePane?app.querySelector(`[data-page-panel="${activePanelId}"]`):document.querySelector('.main-scroll'),target=scope?.querySelector(`[data-page="${p.id}"] [data-block="${viewBlock.id}"] [data-edit]`);if(target){edit(target,position);return;}}focusBlock(id,pid,position);};
 mountEditor(el,editorPage,b,{checkpoint,finishTyping:()=>lastTyped=0,save:scheduleSave,render,focus,ensure,openLink:(title,panel=false)=>open(ensure(title).id,panel),pages:()=>data.pages,learning:openLearning,expand:id=>collapsed.delete(id),display:(el,b)=>{syncPeople(data);save();el.innerHTML=formatted(b.text)||'';queueMicrotask(syncViews);}},caret);}
function focusBlock(id,pid,caret){
 let scope=activePane?app.querySelector(`[data-page-panel="${activePanelId}"]`):document.querySelector('.main-scroll');
 const selector=`[data-page="${pid}"] [data-edit="${id}"]`;
 let el=activeReference?scope?.querySelector(`[data-reference="${activeReference}"] ${selector}`):null;
 el??=scope?.querySelector(selector);
 // Structural edits can move a block outside the reference excerpt; continue at its source.
 if(!el&&data.pages.some(p=>p.id===pid&&p.blocks.some(b=>b.id===id))){open(pid,activePane);if(activePane)activePanelId=pid;scope=activePane?app.querySelector(`[data-page-panel="${activePanelId}"]`):document.querySelector('.main-scroll');el=scope?.querySelector(selector);}
 if(el)edit(el,caret);
}
function bind(){bindBlockDrag(app,{page:id=>data.pages.find(p=>p.id===id),finish:()=>activeEditor()?.finish(true),checkpoint,save,render,emptyBlock:block});bindPanelDrag(app,(id,target)=>{panelLayout.move(id,target);render();app.querySelector(`[data-toggle-panel="${id}"]`)?.focus({preventScroll:true});});bindPageOptions(app);bindArticleForms();bindShortcuts(app,{getData:()=>data,checkpoint,save,render});app.onclick=e=>{const size=e.target.closest('[data-writer-size]');if(size){writerSize=Math.max(16,Math.min(30,writerSize+Number(size.dataset.writerSize)));localStorage.setItem('athens.writer-size',String(writerSize));app.style.setProperty('--writer-size',writerSize+'px');size.closest('.writer-tools').querySelector('span').textContent=writerSize;const focused=writerFocus;writerFocus=null;if(focused)restoreFocus(focused);return;}if(e.target.closest('#focus-mode,[data-focus-mode]')){toggleWriterMode();return;}if(e.target.closest('[data-inline-learning]'))return;const panelOpen=e.target.closest('[data-open-panel]');if(panelOpen){open(panelOpen.dataset.openPanel,true);return;}const split=e.target.closest('[data-split-panel],[data-stack-panel]');if(split){const id=split.dataset.splitPanel||split.dataset.stackPanel,column=panelLayout.columnFor(id);if(split.dataset.splitPanel)panelLayout.move(id,{columnId:column.id,newColumn:true});else{const previous=panelLayout.columns[panelLayout.columns.indexOf(column)-1];panelLayout.move(id,{columnId:previous.id,before:previous.pages[0]});}render();app.querySelector(`[data-toggle-panel="${id}"]`)?.focus();return;}const move=e.target.closest('[data-move-panel]');if(move){const id=move.dataset.movePanel,column=panelLayout.columnFor(id),index=column.pages.indexOf(id),next=index+Number(move.dataset.direction);if(next>=0&&next<column.pages.length){[column.pages[index],column.pages[next]]=[column.pages[next],column.pages[index]];render();app.querySelector(`[data-toggle-panel="${id}"]`)?.focus();}return;}const close=e.target.closest('[data-close-panel]');if(close){const id=close.dataset.closePanel;panelLayout.remove(id);sidePanels=panelLayout.pages;expandedPanels.delete(id);panelScrolls.delete(id);if(side===id)side=[...expandedPanels].at(-1)||null;render();return;}const toggle=e.target.closest('[data-toggle-panel]');if(toggle){const id=toggle.dataset.togglePanel;if(expandedPanels.has(id)){expandedPanels.delete(id);if(side===id)side=[...expandedPanels].at(-1)||null;}else activatePanel(id);render();app.querySelector(`[data-toggle-panel="${id}"]`)?.focus({preventScroll:true});return;}const source=e.target.closest('[data-pdf-reference]');if(source){showPDFReference(source);return;}const pin=e.target.closest('[data-pin-page]');if(pin){openPinPicker(pin.dataset.pinPage,{getData:()=>data,checkpoint,save,render});return;}const article=e.target.closest('[data-article]');if(article){e.preventDefault();if(e.shiftKey)openArticle(article.dataset.article,article.closest('[data-panel-column]')?.dataset.panelColumn);else window.open(scholarURL(article.dataset.article),'_blank','noopener,noreferrer');return;}if(e.target.closest('[data-rich-editor]'))return;if(e.target.closest('a[target="_blank"]'))return;const create=e.target.closest('[data-create]');if(create){checkpoint();open(ensure(query.trim()).id,e.shiftKey);return;}const task=e.target.closest('[data-task]');if(task){const row=task.closest('[data-block]');if(!row)return;activeEditor()?.finish(true);checkpoint();const p=data.pages.find(p=>p.id===row.dataset.page),b=p.blocks.find(b=>b.id===row.dataset.block);b.text=toggleTask(b.text);save();render();return;}const link=e.target.closest('[data-link]');if(link){e.preventDefault();const linked=ensure(link.dataset.link);if(linked.article)openArticle(linked.title,link.closest('[data-panel-column]')?.dataset.panelColumn);else open(linked.id,e.shiftKey,link.closest('[data-panel-column]')?.dataset.panelColumn);return;}const o=e.target.closest('[data-open]');if(o){open(o.dataset.open,e.shiftKey,o.closest('[data-panel-column]')?.dataset.panelColumn);return;}const nav=e.target.closest('[data-view]');if(nav){history.push({current,view});future=[];view=nav.dataset.view;if(view==='daily'){journalLimit=journalBatch;scrollKey='';const p=ensure(dailyTitle());p.daily=true;current=p.id;save();}render();return;}const fold=e.target.closest('[data-fold],[data-bullet]');if(fold){const id=fold.dataset.fold||fold.dataset.bullet;const row=fold.closest('.block-row'),p=data.pages.find(p=>p.id===row.dataset.page),i=p.blocks.findIndex(b=>b.id===id);if(!(p.blocks[i+1]?.depth>p.blocks[i].depth)){edit(row.querySelector('[data-edit]'));return;}collapsed.has(id)?collapsed.delete(id):collapsed.add(id);render();return;}const ed=e.target.closest('[data-edit]');if(ed){edit(ed,{coords:{left:e.clientX,top:e.clientY}});return;}const add=e.target.closest('[data-add]');if(add){activePane=!!add.closest('.right-panel');activePanelId=add.closest('[data-page-panel]')?.dataset.pagePanel||null;activeReference=null;const p=data.pages.find(p=>p.id===add.dataset.add),last=p.blocks.at(-1);if(last&&!last.text.trim()&&add.closest('.blocks').querySelector(`[data-edit="${last.id}"]`)){focusBlock(last.id,p.id);return;}checkpoint();const b=block();p.blocks.push(b);save();render();focusBlock(b.id,p.id);}};
const on=(id,fn)=>{const el=document.getElementById(id);if(el)el.onclick=fn;};on('google-drive-connect',()=>openGoogleDrive(()=>data,p=>{const next={...data,pages:[...data.pages,p]};try{localStorage.setItem(key,JSON.stringify(next));}catch{throw Error('Browser storage is full. Export a backup and free space before importing more.');}checkpoint();data=next;save();render();}));on('github-connect',()=>openGitHub(()=>data,connected=>{githubConnected=connected;const button=document.getElementById('github-connect');if(button)button.textContent=connected?'↑  Push to GitHub':'↑  Connect GitHub';}));on('toggle-left',()=>{data.sidebarHidden=!data.sidebarHidden;syncSidebar();save();});document.querySelector('.save-state').onclick=()=>{save();void syncWorkspace();};on('search',search);on('new-page',search);on('workspace',()=>{menu=!menu;render();});on('more',()=>{menu=!menu;render();});on('panel',()=>{if(expandedPanels.size){expandedPanels.clear();side=null;}else activatePanel(sidePanels.at(-1)||current);render();});on('back',()=>{if(history.length){future.push({current,view});({current,view}=history.pop());render();}});on('forward',()=>{if(future.length){history.push({current,view});({current,view}=future.pop());render();}});on('help',()=>{menu=false;open(ensure('Welcome to Athens').id);});on('export',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='athens-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);menu=false;render();toast('Workspace exported. Keep your backup somewhere safe.');});on('import',()=>document.getElementById('file-input').click());document.getElementById('file-input').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const next=JSON.parse(await f.text());if(!validData(next))throw Error();if(!confirm('Replace this workspace with the backup? Export your current notes first if you want to keep them.'))return;checkpoint();data=next;noteEdits.reset(data.pages);current=data.pages[0].id;side=null;panelLayout.clear();sidePanels=[];expandedPanels.clear();panelScrolls.clear();history=[];future=[];view='page';menu=false;save();render();toast('Backup restored.');}catch{toast('This file is not a valid Athens backup.');}};
bindSearch();
app.onkeydown=e=>{if(e.target.matches('[data-edit]')&&e.key==='Enter'){e.preventDefault();edit(e.target);}};}
function bindSearch(){const q=document.querySelector('#query');if(q){highlightSearch();q.oninput=()=>{query=q.value;searchIndex=0;document.querySelector('.search-results').innerHTML=searchResultsHTML();highlightSearch();};q.onkeydown=e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();const count=document.querySelectorAll('.search-results [role=option]').length;if(count){searchIndex=(searchIndex+(e.key==='ArrowDown'?1:-1)+count)%count;highlightSearch();}}if(e.key==='Enter'){e.preventDefault();const selected=document.querySelectorAll('.search-results [role=option]')[searchIndex];if(selected?.dataset.focusMode){toggleWriterMode();}else if(selected?.dataset.open)open(selected.dataset.open,e.shiftKey);else if(selected?.dataset.create){checkpoint();open(ensure(query.trim()).id,e.shiftKey);}}};document.querySelector('.search-modal').onkeydown=e=>{if(e.key==='Tab'){const elements=[...document.querySelectorAll('.search-modal input,.search-modal button')];const index=elements.indexOf(document.activeElement);e.preventDefault();elements[(index+(e.shiftKey?-1:1)+elements.length)%elements.length]?.focus();}};document.querySelector('.modal-backdrop').onclick=e=>{if(e.target.classList.contains('modal-backdrop'))closeSearch();};}}
document.addEventListener('keydown',e=>{if(e.target.closest?.('.learn-dialog,[data-inline-learning]'))return;if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(!e.repeat){if(modal)closeSearch();else search();}}if(e.key==='Escape'&&modal){e.preventDefault();closeSearch();}else if(e.key==='Escape'&&menu){menu=false;render();}else if(e.key==='Escape'&&writerActive()){e.preventDefault();toggleWriterMode();}if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'&&!modal){e.preventDefault();restoreEdit(e.shiftKey?1:-1);}});
const selection=mountSelection(app,{page:id=>data.pages.find(p=>p.id===id),blockReference:(pid,bid)=>{const page=data.pages.find(p=>p.id===pid),block=page?.blocks.find(b=>b.id===bid);if(!block)return null;const source=resolveBlockReference(block.blockRef)||{page,block};return {pageId:source.page.id,blockId:source.block.id,pageTitle:source.page.title,text:source.block.text};},checkpoint,save,render,emptyBlock:block,format:formatted,editSelection:(el,start,end)=>edit(el,{textOffset:start,textEnd:end}),focus:(id,pid,pane)=>{activePane=pane;focusBlock(id,pid,0);}});
app.addEventListener('click',e=>{const origin=e.target.closest?.('[data-block-reference-origin]');if(!origin)return;e.preventDefault();e.stopImmediatePropagation();const {originPage,originBlock}=origin.dataset;open(originPage,e.shiftKey);requestAnimationFrame(()=>{const scope=e.shiftKey?app.querySelector(`[data-page-panel="${originPage}"]`):document.querySelector('.main-scroll'),target=scope?.querySelector(`[data-page="${originPage}"] [data-block="${originBlock}"]`);target?.scrollIntoView({block:'center'});target?.classList.add('block-reference-highlight');setTimeout(()=>target?.classList.remove('block-reference-highlight'),900);});},true);
async function importFoundLogseq(){try{const response=await fetch('/api/logseq-import',{headers:{'X-Athens-Import':'1'}});if(response.status===404)return;if(!response.ok)throw Error('Could not read the staged Logseq import.');const bundle=await response.json();if(!validData(bundle))throw Error('Invalid Logseq import.');const before=JSON.stringify(data);const candidate=structuredClone(data);const result=mergeLogseq(candidate,bundle);if(result.added||result.merged){localStorage.setItem('athens.before-logseq-import',before);localStorage.setItem(key,JSON.stringify(candidate));data=candidate;toast(`Imported Logseq: ${result.added} pages added, ${result.merged} pages merged.`);}else data=candidate;}catch(error){toast('Logseq import was not saved: '+error.message);}}
let syncBase=null,syncBusy=false,syncReady=false,syncFailed=false;
try{const saved=JSON.parse(localStorage.getItem('athens.sync-base.v1'));if(validData(saved))syncBase=saved;}catch{}
function applyRemote(){
 if(!pendingRemote||syncBusy||activeEditor()?.editor.view.composing||Date.now()-lastInputAt<1500)return;
 const {snapshot,remote}=pendingRemote;
 const next=mergeWorkspace(snapshot,data,remote);
 const recovered=next.pages.filter(p=>p.title.endsWith(' (recovered copy)')&&!data.pages.some(old=>old.id===p.id)).length;
 const changed=JSON.stringify(next)!==JSON.stringify(data);
 const focused=changed?captureFocus():null;
 // Only rebuild the editor for incoming changes, after typing has paused.
 if(changed)finishEditor();
 try{localStorage.setItem(key,JSON.stringify(next));saveError=false;}catch{saveError=true;}
 cacheSyncBase(remote);
 pendingRemote=null;
 if(changed){data=next;noteEdits.reset(data.pages);lastLocalJSON=JSON.stringify(data);}
 if(recovered)toast('Different note versions were preserved. Find “recovered copy” in All pages.');
 if(changed&&syncReady){
  undoStack.length=0;redoStack.length=0;
  if(!data.pages.some(p=>p.id===current))current=data.pages[0].id;
  for(const id of [...sidePanels])if(!data.pages.some(p=>p.id===id)){panelLayout.remove(id);expandedPanels.delete(id);}
  sidePanels=panelLayout.pages;if(side&&!data.pages.some(p=>p.id===side))side=null;
  render();restoreFocus(focused);
 }
}
async function syncWorkspace({keepalive=false}={}){
 if(syncBusy)return;
 syncBusy=true;lastSyncAt=Date.now();
 if(pendingSave!==null)noteEdits.record(data.pages);
 const snapshot=structuredClone(data),dirtyAtStart=syncDirtySince;
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
 try{
  // Browser backup quota must never prevent the independent disk save.
  try{if(!syncBase&&!localStorage.getItem('athens.before-sync.v1'))localStorage.setItem('athens.before-sync.v1',JSON.stringify(snapshot));}catch{}
  const response=await fetch('/api/workspace',{method:'POST',signal:controller.signal,keepalive,headers:{'Content-Type':'application/json','X-Athens-Workspace':'1'},body:JSON.stringify({base:syncBase,data:snapshot})});
  if(!response.ok){const failure=await response.json().catch(()=>({}));throw Error(failure.error||`Local server returned HTTP ${response.status}`);}
  const {data:remote}=await response.json();if(!validData(remote))throw Error('Local server returned an invalid workspace');
  diskSavedAt=Date.now();diskSnapshot=JSON.stringify(snapshot);syncMessage='';
  // Acknowledge only the submitted local snapshot. Remote changes can wait for
  // a pause without blocking subsequent uploads or overwriting unseen edits.
  cacheSyncBase(snapshot);
  pendingRemote={snapshot,remote};syncFailed=false;
  if(JSON.stringify(data)===JSON.stringify(snapshot)&&syncDirtySince===dirtyAtStart)syncDirtySince=null;else syncDirtySince=Date.now();
 }catch(error){syncMessage=error.name==='AbortError'?'Disk save timed out; retrying automatically.':error.message||'Local server is unreachable; retrying automatically.';if(!syncFailed)toast((saveError?'Notes have not been saved. ':'Notes remain in this browser. ')+syncMessage);syncFailed=true;}
 finally{clearTimeout(timeout);syncBusy=false;try{applyRemote();}catch(error){syncMessage='Could not apply shared notes: '+error.message;}updateSaveStatus();}
}
if(!hadLocalData){try{const response=await fetch('/api/workspace',{headers:{'X-Athens-Workspace':'1'}});if(response.ok){const remote=(await response.json()).data;if(validData(remote)){data=remote;syncBase=remote;current=data.pages[0].id;}}}catch{}}
await importFoundLogseq();
noteEdits.reset(data.pages);
await syncWorkspace();
const today=ensure(dailyTitle());today.daily=true;current=today.id;save();render();
syncReady=true;
setInterval(()=>{
 if(syncBusy)return;
 try{applyRemote();}catch{syncFailed=true;}
 const now=Date.now();
 const due=syncDirtySince!==null?(now-lastInputAt>=1500||now-syncDirtySince>=10000):now-lastSyncAt>=5000;
 if(due&&now-lastSyncAt>=1500)void syncWorkspace();
},250);
window.addEventListener('focus',()=>void syncWorkspace());

window.addEventListener('pagehide',()=>{if(pendingSave!==null)save();void syncWorkspace({keepalive:true});});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(pendingSave!==null)save();void syncWorkspace({keepalive:true});}});
