import {block,indent} from './model.js';
import {completionContext,completionItems,insertCompletion,moveSubtree,searchPapers,createPaperTypeahead} from './interactions.js';
import {Editor,extensions,markdownFor} from './rich.bundle.js';
import {taskMarker,cycleTask} from './markdown.js';

let active=null;
export function activeEditor(){return active;}
export function finishEditor(){active?.finish(false);}
async function savePastedImage(file){
 const response=await fetch('/api/images',{method:'POST',headers:{'Content-Type':file.type,'X-Athens-Image':'1'},body:file});
 if(!response.ok)throw Error('Image could not be saved.');
 return (await response.json()).url;
}
function pastedImages(event){return [...(event.clipboardData?.files||[])].filter(file=>['image/png','image/jpeg','image/gif','image/webp'].includes(file.type));}
function markdownImage(url,file){const alt=(file.name||'Pasted image').replace(/[\\\[\]]/g,' ').trim()||'Pasted image';return `![${alt}](${url})`;}

function mergeBlockIntoPrevious(blocks,index,previous){
 const current=blocks[index],delta=previous.depth-current.depth;
 for(let i=index+1;i<blocks.length&&blocks[i].depth>current.depth;i++)blocks[i].depth=Math.max(0,blocks[i].depth+delta);
 blocks.splice(index,1);
}

export function mountEditor(el,p,b,api,caret) {
  if(el.closest('#app.focus-mode'))return mountWriterEditor(el,p,b,api,caret);
  if(active?.el!==el)finishEditor();
  if(el.querySelector('textarea'))return;
  el.replaceChildren();
  const input=document.createElement('textarea');
  input.value=b.text;input.rows=1;input.setAttribute('aria-label','Edit block');
  input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-expanded','false');
  el.append(input);
  let popup=null,items=[],context=null,selected=0,previousToken='',dismissed=false,paperItems=[],paperStatus='Type 3 characters to search papers',updatingPaperSearch=false;
  const paperSearch=createPaperTypeahead(searchPapers,state=>{paperItems=state.items;paperStatus=state.status;if(!updatingPaperSearch&&context?.prefix==='scholar'&&!dismissed&&input.isConnected&&document.activeElement===input)suggest();});
  const close=()=>{popup?.remove();popup=null;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-controls');input.removeAttribute('aria-activedescendant');};
  const resize=()=>{input.style.height='auto';input.style.height=input.scrollHeight+'px';};
  const commit=()=>{api.checkpoint(false);b.text=input.value;resize();api.save();};
  const session={el,editor:{get state(){return {selection:{from:input.selectionStart,to:input.selectionEnd,empty:input.selectionStart===input.selectionEnd},doc:{content:{size:input.value.length}}};},view:{composing:false},commands:{setTextSelection(selection){input.setSelectionRange(selection.from,selection.to);}}},pendingLink(){if(document.activeElement!==input)return null;for(const match of input.value.matchAll(/\[\[([^\]\n]+)\]\]/g)){const start=match.index;if(input.selectionStart>=start+2&&input.selectionStart<start+match[0].length)return {blockId:b.id,index:start,title:match[1]};}return null;},finish(display=false){if(active===session)active=null;paperSearch.stop();input.onblur=null;close();b.text=input.value;api.finishTyping();api.save();input.blur();if(display&&el.isConnected)api.display(el,b);}};
  active=session;
  function choose(index){const item=items[index];if(!item)return;api.checkpoint();if(item.action==='image'){close();dismissed=true;const picker=document.createElement('input');picker.type='file';picker.accept='image/png,image/jpeg,image/gif,image/webp';picker.onchange=async()=>{const file=picker.files?.[0];if(!file)return;try{const url=await savePastedImage(file);if(!input.isConnected)return;const ref=markdownImage(url,file),text=input.value.slice(0,context.start)+ref+input.value.slice(context.end);input.value=text;b.text=text;const caret=context.start+ref.length;input.setSelectionRange(caret,caret);resize();api.save();input.focus();}catch(error){console.error(error);}};picker.click();return;}const inserted=insertCompletion(input.value,context,item.value);input.value=inserted.text;b.text=inserted.text;if(item.paper){const paper=api.ensure(item.label);if(item.pdfURL)paper.article={...paper.article,pdfURL:item.pdfURL};}if(item.title)api.ensure(item.title);if(item.url)window.open(item.url,'_blank','noopener,noreferrer');input.setSelectionRange(inserted.caret,inserted.caret);resize();api.save();close();dismissed=true;input.focus();}
  function suggest(){
    if(input.selectionStart!==input.selectionEnd){close();return;}
    context=completionContext(input.value,input.selectionStart);
    if(!context||dismissed){close();return;}
    items=completionItems(context,api.pages());
    if(context.prefix==='scholar'){updatingPaperSearch=true;paperSearch.update(context.query);updatingPaperSearch=false;items=[...paperItems,...items];}else{paperSearch.stop();paperItems=[];}
    const token=context.kind+context.query;if(token!==previousToken)selected=0;previousToken=token;
    selected=Math.max(0,Math.min(selected,items.length-1));close();if(!items.length)return;
    popup=document.createElement('div');popup.className='completion';popup.id='completion-'+b.id;popup.setAttribute('role','listbox');popup.setAttribute('aria-label',context.kind==='page'?'Page suggestions':'Commands');
    const label=document.createElement('div');label.className='completion-label';label.textContent=context.prefix==='scholar'?'PAPERS · CROSSREF / ARXIV':context.kind==='page'?'LINK A PAGE':'INSERT';popup.append(label);
    items.forEach((item,i)=>{const option=document.createElement('button');option.type='button';option.id=popup.id+'-'+i;option.setAttribute('role','option');option.setAttribute('aria-selected',i===selected?'true':'false');option.className=(i===selected?'selected ':'')+(item.paper?'paper-suggestion':'');const name=document.createElement('span');name.textContent=item.label;const detail=document.createElement('small');detail.textContent=item.detail;option.append(name,detail);option.onmousedown=e=>e.preventDefault();option.onclick=e=>{e.stopPropagation();choose(i);};popup.append(option);});
    const hint=document.createElement('div');hint.className='completion-hint';hint.textContent=context.prefix==='scholar'?paperStatus:'↑ ↓ select · Enter or Tab insert · Esc dismiss';popup.append(hint);document.body.append(popup);
    const rect=input.getBoundingClientRect();popup.style.width=Math.min(context.prefix==='scholar'?480:340,innerWidth-24)+'px';popup.style.left=Math.max(12,Math.min(rect.left,innerWidth-popup.offsetWidth-12))+'px';const below=rect.bottom+5;popup.style.top=(below+popup.offsetHeight>innerHeight?Math.max(8,rect.top-popup.offsetHeight-5):below)+'px';
    input.setAttribute('aria-expanded','true');input.setAttribute('aria-controls',popup.id);input.setAttribute('aria-activedescendant',popup.id+'-'+selected);
    popup.querySelector('.selected')?.scrollIntoView({block:'nearest'});
  }
  function redraw(id=b.id,position=input.selectionStart){input.onblur=null;close();api.save();api.render();api.focus(id,p.id,position);}
  input.oninput=()=>{dismissed=false;commit();suggest();};
  input.onpaste=async e=>{const files=pastedImages(e);if(!files.length)return;e.preventDefault();api.checkpoint();const at=input.selectionStart,to=input.selectionEnd;try{const refs=await Promise.all(files.map(async file=>markdownImage(await savePastedImage(file),file)));if(!input.isConnected)return;input.setRangeText(refs.join('\n'),at,to,'end');b.text=input.value;api.save();resize();dismissed=false;suggest();}catch(error){console.error(error);}};
  input.onclick=()=>{dismissed=false;suggest();};
  input.onblur=()=>{if(active===session)active=null;close();api.finishTyping();b.text=input.value;api.save();api.display(el,b);};
  input.onkeydown=e=>{
    if(e.isComposing)return;
    const i=p.blocks.indexOf(b),start=input.selectionStart,end=input.selectionEnd,collapsed=start===end;
    if(popup&&['ArrowDown','ArrowUp','Enter','Tab','Escape'].includes(e.key)){
      e.preventDefault();e.stopPropagation();if(e.key==='Escape'){close();dismissed=true;return;}
      if(e.key==='Enter'||e.key==='Tab'){choose(selected);return;}
      selected=(selected+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;suggest();return;
    }
    if((e.metaKey||e.ctrlKey)&&!e.altKey){
      const key=e.key.toLowerCase(),format=key==='b'?['**','**']:key==='i'?['*','*']:key==='e'?['`','`']:key==='x'&&e.shiftKey?['~~','~~']:null;
      if(format){
        e.preventDefault();e.stopPropagation();api.checkpoint();
        const [left,right]=format,value=input.value,selectedText=value.slice(start,end);
        if(start===end){input.setRangeText(left+right,start,end,'end');input.setSelectionRange(start+left.length,start+left.length);}
        else if(start>=left.length&&value.slice(start-left.length,start)===left&&value.slice(end,end+right.length)===right){
          input.setRangeText(selectedText,start,end,'select');input.setRangeText('',end,end+right.length,'end');input.setRangeText('',start-left.length,start,'start');input.setSelectionRange(start-left.length,start-left.length+selectedText.length);
        }else{input.setRangeText(left+selectedText+right,start,end,'select');input.setSelectionRange(start+left.length,end+left.length);}
        b.text=input.value;api.save();resize();dismissed=false;suggest();return;
      }
    }
    if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();api.checkpoint();input.value=/^\{\{\[\[(TODO|DONE)\]\]\}\} /.test(input.value)?input.value.replace(/^\{\{\[\[(TODO|DONE)\]\]\}\} /,(_,state)=>state==='TODO'?'{{[[DONE]]}} ':''):'{{[[TODO]]}} '+input.value;b.text=input.value;redraw(b.id,input.value.length);return;}
    if(e.altKey&&e.shiftKey&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();api.checkpoint();moveSubtree(p.blocks,i,e.key==='ArrowUp'?-1:1);redraw();return;}
    if(e.key==='['&&collapsed&&start>0&&input.value[start-1]==='['&&input.value.slice(start,start+2)!==']]'){
      e.preventDefault();api.checkpoint();input.setRangeText('[]]',start,end,'end');input.setSelectionRange(start+1,start+1);b.text=input.value;api.save();resize();dismissed=false;suggest();return;
    }
    if(e.key===']'&&collapsed&&input.value[start]===']'){e.preventDefault();input.setSelectionRange(start+1,start+1);suggest();return;}
    if(e.key==='Enter'&&!e.shiftKey){
      e.preventDefault();api.checkpoint();
      if(!input.value&&b.depth>0){indent(p.blocks,i,-1);redraw();return;}
      session.finish(false);
      b.text=input.value.slice(0,start);const next=block(input.value.slice(end),p.blocks[i+1]?.depth>b.depth?b.depth+1:b.depth);p.blocks.splice(i+1,0,next);api.expand(b.id);redraw(next.id,0);return;
    }
    if(e.key==='Tab'){e.preventDefault();api.checkpoint();indent(p.blocks,i,e.shiftKey?-1:1);redraw();const focused=document.activeElement;if(focused?.tagName==='TEXTAREA')focused.setSelectionRange(start,end);return;}
    if(e.key==='Backspace'&&collapsed&&start===0){
      if(b.depth>0){e.preventDefault();api.checkpoint();indent(p.blocks,i,-1);redraw();return;}
      if(i>0){e.preventDefault();api.checkpoint();const previous=p.blocks[i-1],position=previous.text.length;previous.text+=b.text;mergeBlockIntoPrevious(p.blocks,i,previous);api.expand(previous.id);redraw(previous.id,position);return;}
    }
    if(['ArrowUp','ArrowDown'].includes(e.key)&&!e.shiftKey&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&collapsed&&((e.key==='ArrowUp'&&start===0)||(e.key==='ArrowDown'&&end===input.value.length))){
      const rows=[...el.closest('.blocks').querySelectorAll('[data-edit]')],at=rows.indexOf(el),target=rows[at+(e.key==='ArrowUp'?-1:1)];if(target){e.preventDefault();input.blur();api.focus(target.dataset.edit,p.id,e.key==='ArrowUp'?Infinity:0);}return;
    }
    if(e.key==='Escape'){e.preventDefault();input.blur();el.focus();}
  };
  input.focus();resize();const position=caret===undefined?input.value.length:Math.min(caret,input.value.length);input.setSelectionRange(position,position);
  input.scrollIntoView({block:'nearest'});
}

let writerCenterFrame=0,writerChromeTimer=0;
function centerWriter(editor,el){
 cancelAnimationFrame(writerCenterFrame);
 writerCenterFrame=requestAnimationFrame(()=>{
  if(editor.isDestroyed||!editor.state.selection.empty||!el.isConnected)return;
  const scroll=el.closest('.panel-body')||el.closest('.main-scroll');if(!scroll)return;
  const bounds=scroll.getBoundingClientRect(),caret=editor.view.coordsAtPos(editor.state.selection.from);
  const delta=(caret.top+caret.bottom)/2-bounds.top-bounds.height*.46;
  if(Math.abs(delta)>2)scroll.scrollTop+=delta;
 });
}
function writerActivity(editor,el){
 const app=el.closest('#app');if(!app)return;
 app.classList.add('writer-typing');clearTimeout(writerChromeTimer);
 writerChromeTimer=setTimeout(()=>app.classList.remove('writer-typing'),1800);
 centerWriter(editor,el);
}
// Writer mode edits formatted content while keeping the same Markdown blocks on disk.
function mountWriterEditor(el,p,b,api,caret){
 if(active?.el===el){active.editor.commands.focus();return;}
 finishEditor();
 const app=el.closest('#app');app.classList.add('writer-has-focus');
 app.querySelectorAll('.writer-current').forEach(row=>row.classList.remove('writer-current'));
 el.closest('.block-row').classList.add('writer-current');
 const task=taskMarker(b.text),prefix=task?b.text.slice(0,task.length):'';
 const content=task?b.text.slice(task.length):b.text;
 el.replaceChildren();
 if(task){const check=document.createElement('button');check.className='task-check writer-task-check'+(task.state==='DONE'?' done':'');check.dataset.task='toggle';check.setAttribute('role','checkbox');check.setAttribute('aria-checked',String(task.state==='DONE'));check.setAttribute('aria-label','Mark task '+(task.state==='DONE'?'incomplete':'complete'));check.textContent=task.state==='DONE'?'✓':'';check.onmousedown=event=>event.preventDefault();el.append(check);}
 const host=document.createElement('div');host.dataset.richEditor='';el.append(host);
 let session,popup=null,items=[],selected=0,linkContext=null;
 const closeSuggestions=()=>{popup?.remove();popup=null;};
 function chooseLink(index){
  const item=items[index];if(!item||!linkContext)return;
  const {from,to,kind}=linkContext;closeSuggestions();linkContext=null;api.checkpoint();
  if(item.action==='image'){
   const picker=document.createElement('input');picker.type='file';picker.accept='image/png,image/jpeg,image/gif,image/webp';
   picker.onchange=async()=>{const file=picker.files?.[0];if(!file)return;try{const src=await savePastedImage(file);if(editor.isDestroyed)return;editor.chain().focus().insertContentAt({from,to},[{type:'image',attrs:{src,alt:(file.name||'Pasted image').replace(/[\[\]]/g,' ').trim()}}]).run();}catch(error){console.error(error);}};picker.click();return;
  }
  if(kind==='command'){editor.chain().focus().insertContentAt({from,to},item.value).run();return;}
  if(item.title)api.ensure(item.title);
  editor.chain().focus().insertContentAt({from,to},{type:'wikiText',attrs:{raw:item.value}}).run();
 }
 function suggestLinks(){
  closeSuggestions();linkContext=null;
  const {selection}=editor.state;if(!selection.empty||editor.isActive('codeBlock')||editor.isActive('code'))return;
  const before=selection.$from.parent.textBetween(0,selection.$from.parentOffset,'\n','\ufffc');
  const context=completionContext(before,before.length);if(context?.kind!=='page'&&context?.kind!=='command')return;
  linkContext={from:selection.from-before.length+context.start,to:selection.from,kind:context.kind};
  items=completionItems(context,api.pages());selected=Math.max(0,Math.min(selected,items.length-1));if(!items.length)return;
  popup=document.createElement('div');popup.className='completion writer-completion';popup.setAttribute('role','listbox');popup.setAttribute('aria-label',context.kind==='command'?'Commands':'Link a page');
  items.forEach((item,i)=>{const option=document.createElement('button');option.type='button';option.setAttribute('role','option');option.setAttribute('aria-selected',String(i===selected));option.classList.toggle('selected',i===selected);option.textContent=item.label;option.onmousedown=e=>e.preventDefault();option.onclick=e=>{e.stopPropagation();chooseLink(i);};popup.append(option);});
  document.body.append(popup);const bounds=editor.view.coordsAtPos(selection.from);
  popup.style.left=Math.max(12,Math.min(bounds.left,innerWidth-popup.offsetWidth-12))+'px';popup.style.top=Math.max(8,Math.min(bounds.bottom+6,innerHeight-popup.offsetHeight-8))+'px';
 }
 const commit=()=>{b.text=prefix+markdownFor(editor);api.save();};
 const redraw=(id,position)=>{api.render();api.focus(id,p.id,position);};
 const editor=new Editor({element:host,extensions:extensions({writer:true}),content,contentType:'markdown',
  editorProps:{attributes:{'data-rich-editor':'','aria-label':'Write paragraph',role:'textbox','aria-multiline':'true'},handleScrollToSelection:()=>true,
   handleDOMEvents:{paste(view,event){
    const files=pastedImages(event);if(!files.length)return false;
    event.preventDefault();const {from,to}=view.state.selection;api.checkpoint();
    void Promise.all(files.map(async file=>({src:await savePastedImage(file),alt:(file.name||'Pasted image').replace(/[\[\]]/g,' ').trim()}))).then(images=>{
     if(editor.isDestroyed)return;
     editor.chain().focus().insertContentAt({from,to},images.map(image=>({type:'image',attrs:{src:image.src,alt:image.alt}}))).run();
    }).catch(error=>console.error(error));return true;
   },mousedown(view,event){
    const link=event.target.closest('a[href]');if(!link||event.button!==0)return false;
    event.preventDefault();event.stopPropagation();
    const raw=link.dataset.wiki,title=link.dataset.link,href=link.getAttribute('href');
    if(raw&&event.altKey){
     const at=view.posAtDOM(link,0),pos=[at,at-1].find(pos=>pos>=0&&view.state.doc.nodeAt(pos)?.type.name==='wikiText');
     if(pos!==undefined){const start=pos+raw.indexOf('[[')+2,label=/\[\[([^\]]+)\]\]/.exec(raw)?.[1]||'';editor.chain().focus().insertContentAt({from:pos,to:pos+1},{type:'text',text:raw}).setTextSelection({from:start,to:start+label.length}).run();}
    }else if(title)api.openLink(title,event.shiftKey);
    else if(/^(https?:\/\/|mailto:)/i.test(href))window.open(href,'_blank','noopener,noreferrer');
    return true;
   }},
   handleKeyDown(view,event){
   if(event.isComposing)return false;
   if(popup&&['ArrowUp','ArrowDown','Enter','Tab','Escape'].includes(event.key)){
    event.preventDefault();event.stopPropagation();if(event.key==='Escape'){closeSuggestions();return true;}if(event.key==='Enter'||event.key==='Tab'){chooseLink(selected);return true;}selected=(selected+(event.key==='ArrowDown'?1:-1)+items.length)%items.length;suggestLinks();return true;
   }
   const {selection}=view.state,i=p.blocks.indexOf(b);
   if(event.key==='Tab'){
    event.preventDefault();
    const position=prefix.length+markdownFor(editor,view.state.doc.cut(0,selection.from)).length;
    api.checkpoint();
    session.finish(false);
    indent(p.blocks,i,event.shiftKey?-1:1);
    api.save();
    redraw(b.id,position);
    return true;
   }
   if((event.metaKey||event.ctrlKey)&&event.key==='Enter'){event.preventDefault();api.checkpoint();session.finish(false);b.text=cycleTask(b.text);api.save();redraw(b.id,1);return true;}
   const structured=['bulletList','orderedList','taskList','blockquote','table','codeBlock'].some(type=>editor.isActive(type));
   if(structured&&(event.key==='Enter'||event.key==='Backspace'))return false;
   if(['ArrowUp','ArrowDown'].includes(event.key)&&selection.empty&&!event.shiftKey&&!event.metaKey&&!event.ctrlKey&&!event.altKey){
    const up=event.key==='ArrowUp';
    if(view.endOfTextblock(up?'up':'down')){
     const next=p.blocks[i+(up?-1:1)];
     if(next&&!next.learning&&!next.pdfQuote){event.preventDefault();redraw(next.id,up?Infinity:1);return true;}
    }
   }
   if(event.key==='Escape'){event.preventDefault();session.finish(true);el.focus({preventScroll:true});return true;}
   if(event.key==='Enter'&&!event.shiftKey&&!event.metaKey&&!event.ctrlKey&&!view.state.selection.$from.parent.type.spec.code){
    event.preventDefault();api.checkpoint();
    const left=markdownFor(editor,view.state.doc.cut(0,selection.from)),right=markdownFor(editor,view.state.doc.cut(selection.to));
    session.finish(false);b.text=prefix+left;const next=block(right,b.depth);p.blocks.splice(i+1,0,next);api.expand(b.id);api.save();redraw(next.id,1);return true;
   }
   if(event.key==='Backspace'&&selection.empty&&selection.from===1&&i>0){
    event.preventDefault();api.checkpoint();commit();const previous=p.blocks[i-1];
    // Removing an empty Writer block should remove the block, not turn it into
    // a trailing hard break on the previous block. That break makes the blank
    // line appear to come back after the editor redraws.
    if(b.text.trim())previous.text+='\n'+b.text;
    mergeBlockIntoPrevious(p.blocks,i,previous);api.expand(previous.id);api.save();redraw(previous.id,Infinity);return true;
   }
   return false;
  }},
  onUpdate(){selected=0;api.checkpoint(false);commit();writerActivity(editor,el);suggestLinks();},
  onSelectionUpdate(){centerWriter(editor,el);suggestLinks();},
  onBlur(){if(active===session)session.finish(true);}
 });
 host.athensEditor=editor;editor.view.dom.athensEditor=editor;
 session={el,editor,pendingLink:()=>null,finish(display=false){if(active!==session)return;active=null;closeSuggestions();cancelAnimationFrame(writerCenterFrame);clearTimeout(writerChromeTimer);app.classList.remove('writer-has-focus','writer-typing');commit();api.finishTyping();editor.destroy();if(el.isConnected)api.display(el,b);}};
 active=session;
 // Source offsets differ from formatted document positions; coordinate clicks place the caret precisely.
 const coords=caret?.coords,position=coords?editor.view.posAtCoords(coords)?.pos:typeof caret==='number'?caret:undefined;
 editor.commands.focus(position===Infinity?'end':typeof position==='number'?Math.max(1,Math.min(position,editor.state.doc.content.size-1)):'end',{scrollIntoView:false});
 editor.view.focus();
 centerWriter(editor,el);
 document.fonts.ready.then(()=>centerWriter(editor,el));
}
