import {block,indent} from './model.js';
import {completionContext,completionItems,insertCompletion,moveSubtree,searchPapers,createPaperTypeahead} from './interactions.js';

let active=null;
export function activeEditor(){return active;}
export function finishEditor(){active?.finish(false);}

export function mountEditor(el,p,b,api,caret) {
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
  function choose(index){const item=items[index];if(!item)return;api.checkpoint();const inserted=insertCompletion(input.value,context,item.value);input.value=inserted.text;b.text=inserted.text;if(item.paper){const paper=api.ensure(item.label);if(item.pdfURL)paper.article={...paper.article,pdfURL:item.pdfURL};}if(item.title)api.ensure(item.title);if(item.url)window.open(item.url,'_blank','noopener,noreferrer');input.setSelectionRange(inserted.caret,inserted.caret);resize();api.save();close();dismissed=true;input.focus();}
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
    if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();api.checkpoint();input.value=/^\{\{\[\[(TODO|DONE)\]\]\}\} /.test(input.value)?input.value.replace(/^\{\{\[\[(TODO|DONE)\]\]\}\} /,(_,state)=>state==='TODO'?'{{[[DONE]]}} ':''):'{{[[TODO]]}} '+input.value;b.text=input.value;redraw(b.id,input.value.length);return;}
    if(e.altKey&&e.shiftKey&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();api.checkpoint();moveSubtree(p.blocks,i,e.key==='ArrowUp'?-1:1);redraw();return;}
    if(e.key==='['&&collapsed&&start>0&&input.value[start-1]==='['&&input.value.slice(start,start+2)!==']]'){
      e.preventDefault();api.checkpoint();input.setRangeText('[]]',start,end,'end');input.setSelectionRange(start+1,start+1);b.text=input.value;api.save();resize();dismissed=false;suggest();return;
    }
    if(e.key===']'&&collapsed&&input.value[start]===']'){e.preventDefault();input.setSelectionRange(start+1,start+1);suggest();return;}
    if(e.key==='Enter'&&!e.shiftKey){
      e.preventDefault();api.checkpoint();
      if(!input.value&&b.depth>0){indent(p.blocks,i,-1);redraw();return;}
      b.text=input.value.slice(0,start);const next=block(input.value.slice(end),p.blocks[i+1]?.depth>b.depth?b.depth+1:b.depth);p.blocks.splice(i+1,0,next);api.expand(b.id);redraw(next.id,0);return;
    }
    if(e.key==='Tab'){e.preventDefault();api.checkpoint();indent(p.blocks,i,e.shiftKey?-1:1);redraw();const focused=document.activeElement;if(focused?.tagName==='TEXTAREA')focused.setSelectionRange(start,end);return;}
    if(e.key==='Backspace'&&collapsed&&start===0){
      if(b.depth>0){e.preventDefault();api.checkpoint();indent(p.blocks,i,-1);redraw();return;}
      if(i>0){e.preventDefault();api.checkpoint();const previous=p.blocks[i-1],position=previous.text.length;previous.text+=b.text;p.blocks.splice(i,1);api.expand(previous.id);redraw(previous.id,position);return;}
    }
    if(['ArrowUp','ArrowDown'].includes(e.key)&&!e.shiftKey&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&collapsed&&((e.key==='ArrowUp'&&start===0)||(e.key==='ArrowDown'&&end===input.value.length))){
      const rows=[...el.closest('.blocks').querySelectorAll('[data-edit]')],at=rows.indexOf(el),target=rows[at+(e.key==='ArrowUp'?-1:1)];if(target){e.preventDefault();input.blur();api.focus(target.dataset.edit,p.id,e.key==='ArrowUp'?Infinity:0);}return;
    }
    if(e.key==='Escape'){e.preventDefault();input.blur();el.focus();}
  };
  input.focus();resize();const position=caret===undefined?input.value.length:Math.min(caret,input.value.length);input.setSelectionRange(position,position);
  input.scrollIntoView({block:'nearest'});
}
