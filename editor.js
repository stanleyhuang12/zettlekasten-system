import {Editor,extensions,TextSelection,markdownFor} from './rich.bundle.js';
import {cycleTask} from './markdown.js';
import {block,indent} from './model.js';
import {completionContext,completionItems,moveSubtree,searchPapers,createPaperTypeahead,subtreeEnd} from './interactions.js';
import {readClipboard} from './clipboard.js';
let active=null;
export function finishEditor(){active?.finish(false);}
export function activeEditor(){return active;}
export function mountEditor(el,p,b,api,caret) {
  if(b.pdfQuote||b.learning)return;
  if(active?.el===el){active.focus(caret);return;}
  if(el.querySelector('[data-rich-editor]'))return;
  finishEditor();el.replaceChildren();
  let editor,input,disposed=false,initializing=true,forceNext=false,caretFrame=null;
  let popup=null,items=[],context=null,selected=0,previousToken='',dismissed=false;
  let paperItems=[],paperStatus='Type 3 characters to search papers',refreshingSuggestions=false;
  const paperSearch=createPaperTypeahead(searchPapers,state=>{
    paperItems=state.items;paperStatus=state.status;
    if(!refreshingSuggestions&&!disposed&&input?.isConnected&&editor.isFocused&&!dismissed)suggest();
  });
  function stopPaperSearch(){paperSearch.stop();paperItems=[];}
  const close=()=>{popup?.remove();popup=null;input?.setAttribute('aria-expanded','false');input?.removeAttribute('aria-controls');input?.removeAttribute('aria-activedescendant');};
  const serialize=doc=>markdownFor(editor,doc);
  const save=()=>{if(disposed||initializing)return;const text=markdownFor(editor);if(text!==b.text){api.checkpoint(forceNext);forceNext=false;b.text=text;api.save();}};
  function finish(display){if(disposed)return;disposed=true;cancelAnimationFrame(caretFrame);stopPaperSearch();close();api.finishTyping();editor.destroy();if(active?.editor===editor)active=null;if(display&&el.isConnected)api.display(el,b);}
  function refreshCaret(){
    cancelAnimationFrame(caretFrame);
    // Wait until focus and scroll layout have settled. WebKit can otherwise
    // keep painting the caret at the previous block's position.
    caretFrame=requestAnimationFrame(()=>{caretFrame=requestAnimationFrame(()=>{
      if(disposed||document.activeElement!==input||editor.view.composing||!editor.state.selection.empty)return;
      const selection=window.getSelection();
      if(selection&&!selection.isCollapsed)return;
      selection?.removeAllRanges();
      editor.view.focus();
    });});
  }
  function focus(position){const max=editor.state.doc.content.size;const pos=position===Infinity?max:Math.max(0,Math.min(position??max,max));editor.commands.setTextSelection(TextSelection.near(editor.state.doc.resolve(pos)).from);editor.view.focus();refreshCaret();}
  function redraw(id=b.id,position=editor.state.selection.from){const {from,to}=editor.state.selection;finish(false);api.save();api.render();api.focus(id,p.id,position);if(id===b.id&&position===from&&active){const max=active.editor.state.doc.content.size;active.editor.commands.setTextSelection({from:Math.min(from,max),to:Math.min(to,max)});}}
  function choose(index){
    const item=items[index];if(!item||!context)return;stopPaperSearch();forceNext=true;
    let end=context.end;if(context.kind==='page'&&editor.state.doc.textBetween(end,Math.min(end+2,editor.state.doc.content.size))===']]')end+=2;
    if(item.action==='learning'){editor.chain().deleteRange({from:context.start,to:end}).run();close();dismissed=true;save();api.learning?.(p.id,b.id);return;}
    const chain=editor.chain().focus();
    if(context.kind==='command'&&/^#{1,6} $/.test(item.value))chain.deleteRange({from:context.start,to:end}).setHeading({level:item.value.trim().length}).run();
    else if(context.kind==='command'&&item.value==='> ')chain.deleteRange({from:context.start,to:end}).toggleBlockquote().run();
    else if(context.kind==='command'&&item.label==='Code block')chain.deleteRange({from:context.start,to:end}).setCodeBlock().run();
    else chain.insertContentAt({from:context.start,to:end},{type:'text',text:item.value}).run();
    if(item.paper){const paper=api.ensure(item.label);if(item.pdfURL)paper.article={...paper.article,pdfURL:item.pdfURL};api.save();}if(item.title)api.ensure(item.title);if(item.url)window.open(item.url,'_blank','noopener,noreferrer');close();dismissed=true;
  }
  function suggest(){
    if(editor.isActive('codeBlock')){stopPaperSearch();close();return;}
    if(!editor.state.selection.empty){stopPaperSearch();close();return;}
    const {$from}=editor.state.selection;
    const before=$from.parent.textBetween(0,$from.parentOffset,'\n');
    context=completionContext(before,before.length);
    if(context){context.start+=$from.start();context.end+=$from.start();}
    if(!context||dismissed){stopPaperSearch();close();return;}
    const previousItem=items[selected];
    items=completionItems(context,api.pages());
    if(context.prefix==='scholar'){
      refreshingSuggestions=true;paperSearch.update(context.query);refreshingSuggestions=false;
      items=[...paperItems,...items];
    }else{stopPaperSearch();}

    const token=context.kind+context.query;if(token!==previousToken)selected=0;else if(previousItem?.paper){const kept=items.findIndex(item=>item.value===previousItem.value);selected=kept<0?0:kept;}previousToken=token;
    selected=Math.max(0,Math.min(selected,items.length-1));if(!items.length){close();return;}popup?.replaceChildren();
    popup=popup||document.createElement('div');popup.className='completion';popup.id='completion-'+b.id;popup.setAttribute('role','listbox');popup.setAttribute('aria-label',context.prefix==='scholar'?'Article title suggestions':context.kind==='page'?'Page suggestions':'Commands');
    const label=document.createElement('div');label.className='completion-label';label.textContent=context.prefix==='scholar'?'PAPERS · CROSSREF / ARXIV':context.kind==='page'?'LINK A PAGE':'INSERT';popup.append(label);
    items.forEach((item,i)=>{const option=document.createElement('button');option.type='button';option.id=popup.id+'-'+i;option.setAttribute('role','option');option.setAttribute('aria-selected',i===selected?'true':'false');option.className=(i===selected?'selected ':'')+(item.paper?'paper-suggestion':'');const name=document.createElement('span');name.textContent=item.label;const detail=document.createElement('small');detail.textContent=item.detail;option.append(name,detail);option.onmousedown=e=>e.preventDefault();option.onclick=e=>{e.stopPropagation();choose(i);};popup.append(option);});
    const hint=document.createElement('div');hint.className='completion-hint';hint.textContent=context.prefix==='scholar'?paperStatus:'↑ ↓ select · Enter or Tab insert · Esc dismiss';popup.append(hint);document.body.append(popup);
    const rect=editor.view.coordsAtPos(editor.state.selection.from);popup.style.width=Math.min(context.prefix==='scholar'?480:340,innerWidth-24)+'px';popup.style.left=Math.max(12,Math.min(rect.left,innerWidth-popup.offsetWidth-12))+'px';const below=rect.bottom+5;popup.style.top=(below+popup.offsetHeight>innerHeight?Math.max(8,rect.top-popup.offsetHeight-5):below)+'px';
    input.setAttribute('aria-expanded','true');input.setAttribute('aria-controls',popup.id);input.setAttribute('aria-activedescendant',popup.id+'-'+selected);
    popup.querySelector('.selected')?.scrollIntoView({block:'nearest'});
  }
  function joinMarkdown(left,right){
    const a=editor.markdown.parse(left),b=editor.markdown.parse(right),last=a.content?.at(-1),first=b.content?.[0];
    if(last&&first&&['paragraph','heading'].includes(last.type)&&['paragraph','heading'].includes(first.type)){last.content=[...(last.content||[]),...(first.content||[])];a.content.push(...b.content.slice(1));}
    else a.content=[...(a.content||[]),...(b.content||[])];
    return serialize(a);
  }
  function insertBlocks(entries){
    if(!entries.length)return;
    const {from,to}=editor.state.selection,doc=editor.state.doc;
    const before=serialize(doc.cut(0,from)),after=serialize(doc.cut(to));
    const i=p.blocks.indexOf(b),end=subtreeEnd(p.blocks,i),hasBefore=!!doc.textBetween(0,from).trim(),hasAfter=!!doc.textBetween(to,doc.content.size).trim();
    api.checkpoint();
    const inserted=entries.map(entry=>block(entry.text,Math.min(99,b.depth+entry.depth)));
    if(!hasBefore&&end===i+1){if(hasAfter)inserted.push(block(after,b.depth));p.blocks.splice(i,1,...inserted);}
    else {
      b.text=before;
      // Existing children remain attached to their original block.
      if(hasAfter)inserted.push(block(after,b.depth));
      p.blocks.splice(end,0,...inserted);
    }
    const target=inserted.at(-1);redraw(target.id,Infinity);
  }
  function paste(view,event){
    if(!event.clipboardData)return false;
    if(editor.isActive('codeBlock')){event.preventDefault();forceNext=true;editor.commands.insertContent({type:'text',text:event.clipboardData.getData('text/plain')});return true;}
    const {blocks,structured}=readClipboard(event.clipboardData);
    if(!blocks.length)return true;
    event.preventDefault();
    if(structured){insertBlocks(blocks);return true;}
    forceNext=true;editor.commands.insertContent(blocks[0].text,{contentType:'markdown'});return true;
  }
  function keydown(view,e){
    if(e.isComposing)return false;
    const i=p.blocks.indexOf(b),{from,to,empty,$from}=editor.state.selection,doc=editor.state.doc;
    const atStart=empty&&from===TextSelection.atStart(doc).from,atEnd=empty&&to===TextSelection.atEnd(doc).to;
    if(popup&&['ArrowDown','ArrowUp','Enter','Tab','Escape'].includes(e.key)){
      e.preventDefault();e.stopPropagation();if(e.key==='Escape'){stopPaperSearch();close();dismissed=true;return true;}
      if(e.key==='Enter'||e.key==='Tab'){choose(selected);return true;}
      selected=(selected+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;suggest();return true;
    }
    if(editor.isActive('codeBlock')&&e.key!=='Escape'){
      // Code owns its punctuation, indentation, newlines, and navigation.
      // Let the application's undo handler and Tiptap's code shortcuts run.
      if((e.metaKey||e.ctrlKey)&&!e.altKey&&e.key.toLowerCase()==='a'){e.preventDefault();editor.commands.setTextSelection({from:$from.start(),to:$from.end()});return true;}
      return false;
    }
    if(e.key==='Enter'&&!e.shiftKey&&!e.metaKey&&!e.ctrlKey&&empty&&$from.parent.type.name==='paragraph'&&$from.parentOffset===$from.parent.content.size){
      const fence=/^\s*(`{3,}|~{3,})([\w#+.-]*)\s*$/.exec($from.parent.textContent);
      if(fence){e.preventDefault();forceNext=true;editor.chain().deleteRange({from:$from.start(),to:$from.end()}).setCodeBlock({language:fence[2]||null}).run();return true;}
    }
    if((e.metaKey||e.ctrlKey)&&!e.altKey){
      if(['b','i','h','s'].includes(e.key.toLowerCase()))forceNext=true;
      if(e.key==='Enter'){e.preventDefault();forceNext=true;editor.commands.setContent(cycleTask(markdownFor(editor)),{contentType:'markdown'});focus(Infinity);return true;}
      if(e.shiftKey&&e.key.toLowerCase()==='s'){e.preventDefault();editor.commands.toggleStrike();return true;}
      if(e.key.toLowerCase()==='a'){e.preventDefault();editor.commands.selectAll();return true;}
    }
    if(e.altKey&&e.shiftKey&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();api.checkpoint();moveSubtree(p.blocks,i,e.key==='ArrowUp'?-1:1);redraw();return true;}
    if(e.key==='['&&empty&&doc.textBetween(Math.max(0,from-1),from)==='['&&doc.textBetween(from,Math.min(from+2,doc.content.size))!==']]'){
      e.preventDefault();editor.chain().insertContent('[]]').setTextSelection(from+1).run();dismissed=false;suggest();return true;
    }
    if(e.key===']'&&empty&&doc.textBetween(from,Math.min(from+1,doc.content.size))===']'){e.preventDefault();editor.commands.setTextSelection(from+1);suggest();return true;}
    if(e.key==='Enter'&&!e.shiftKey){
      // Inside fenced code and tables, Enter belongs to the rich editor.
      if(editor.isActive('codeBlock')||editor.isActive('table'))return false;
      e.preventDefault();api.checkpoint();
      if(!doc.textContent&&b.depth>0){indent(p.blocks,i,-1);redraw();return true;}
      b.text=serialize(doc.cut(0,from));
      let remainder=doc.cut(to).toJSON();
      if(atEnd)remainder={type:'doc',content:[{type:'paragraph'}]};
      const next=block(serialize(remainder),p.blocks[i+1]?.depth>b.depth?b.depth+1:b.depth);
      p.blocks.splice(i+1,0,next);api.expand(b.id);redraw(next.id,0);return true;
    }
    if(e.key==='Tab'){
      if(editor.isActive('codeBlock')){e.preventDefault();editor.commands.insertContent('  ');return true;}
      if(editor.isActive('table'))return false;
      e.preventDefault();api.checkpoint();indent(p.blocks,i,e.shiftKey?-1:1);redraw();return true;
    }
    if(e.key==='Backspace'&&atStart){
      if(p.blocks[i-1]?.pdfQuote||p.blocks[i-1]?.learning){e.preventDefault();return true;}
      if(editor.isActive('heading')||editor.isActive('blockquote')||editor.isActive('codeBlock')||editor.isActive('listItem'))return false;
      if(b.depth>0){e.preventDefault();api.checkpoint();indent(p.blocks,i,-1);redraw();return true;}
      if(i>0){e.preventDefault();api.checkpoint();const previous=p.blocks[i-1];const size=editor.schema.nodeFromJSON(editor.markdown.parse(previous.text)).content.size-1;previous.text=joinMarkdown(previous.text,b.text);p.blocks.splice(i,1);api.expand(previous.id);redraw(previous.id,size);return true;}
    }
    if(e.key==='Delete'&&atEnd&&(p.blocks[i+1]?.pdfQuote||p.blocks[i+1]?.learning)){e.preventDefault();return true;}
    if(e.key==='Delete'&&atEnd&&p.blocks[i+1]&&p.blocks[i+1].depth===b.depth){
      e.preventDefault();api.checkpoint();b.text=joinMarkdown(b.text,p.blocks[i+1].text);p.blocks.splice(i+1,1);redraw(b.id,from);return true;
    }
    if(['ArrowUp','ArrowDown'].includes(e.key)&&!e.shiftKey&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&empty&&((e.key==='ArrowUp'&&atStart)||(e.key==='ArrowDown'&&atEnd))){
      const rows=[...el.closest('.blocks').querySelectorAll('[data-edit]')],at=rows.indexOf(el),target=rows[at+(e.key==='ArrowUp'?-1:1)];if(target){e.preventDefault();finish(true);api.focus(target.dataset.edit,p.id,e.key==='ArrowUp'?Infinity:0);return true;}
    }
    if(e.key==='Escape'){e.preventDefault();finish(true);el.focus();return true;}
    return false;
  }
  editor=new Editor({element:el,extensions:extensions(),content:b.text,contentType:'markdown',
    editorProps:{attributes:{'data-rich-editor':'true',role:'textbox','aria-label':'Edit block','aria-multiline':'true',spellcheck:'true'},handleKeyDown:keydown,handlePaste:paste,handleDOMEvents:{cut:()=>{forceNext=true;return false;}}},
    onUpdate(){save();dismissed=false;suggest();},
    onSelectionUpdate(){if(!initializing&&!disposed){dismissed=false;suggest();}},
    onBlur(){queueMicrotask(()=>{if(!disposed&&!el.contains(document.activeElement))finish(true);});}
  });
  input=editor.view.dom;input.athensEditor=editor;initializing=false;
  input.addEventListener('focus',refreshCaret);
  input.addEventListener('pointerup',refreshCaret);
  function placeCaret(caret){
    if(caret?.coords){
      const hit=editor.view.posAtCoords(caret.coords);
      focus(hit?.pos??Infinity);
    }else if(typeof caret==='object'&&caret){
      const positionFor=offset=>{let remaining=offset,position=TextSelection.atEnd(editor.state.doc).to;editor.state.doc.descendants((node,pos)=>{if(node.isText&&remaining>=0){if(remaining<=node.text.length){position=pos+remaining;remaining=-1;}else remaining-=node.text.length;}});return position;};
      focus(positionFor(caret.textOffset));
      if(caret.textEnd!==undefined)editor.commands.setTextSelection({from:positionFor(caret.textOffset),to:positionFor(caret.textEnd)});
    }else focus(caret);
  }
  active={editor,el,finish,insertBlocks,focus:placeCaret};
  placeCaret(caret);
  input.scrollIntoView({block:'nearest'});
}
