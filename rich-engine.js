import {Editor,InputRule,markInputRule,markPasteRule,Node} from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Highlight from '@tiptap/extension-highlight';
import {Markdown} from '@tiptap/markdown';
import {TableKit} from '@tiptap/extension-table';
import Image from '@tiptap/extension-image';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import {common,createLowlight} from 'lowlight';
import katex from 'katex';
const mathCache=new Map();
export function renderMath(formula){
 if(mathCache.has(formula))return mathCache.get(formula);
 const html=katex.renderToString(formula,{throwOnError:false,strict:'ignore',trust:false});
 if(mathCache.size>=256)mathCache.delete(mathCache.keys().next().value);
 mathCache.set(formula,html);return html;
}
const lowlight=createLowlight(common);
// Explicit language fences only; unknown languages remain readable plain text.
lowlight.highlightAuto=()=>({children:[]});
const escapeCode=text=>String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function highlightCode(text,language){
  if(!language||!lowlight.registered(language))return escapeCode(text);
  const render=node=>node.type==='text'?escapeCode(node.value):`<span class="${escapeCode((node.properties?.className||[]).join(' '))}">${(node.children||[]).map(render).join('')}</span>`;
  return lowlight.highlight(language,text).children.map(render).join('');
}
const FencedCode=CodeBlockLowlight.extend({
  renderHTML({node,HTMLAttributes}){
    return ['pre',{...HTMLAttributes,'data-language':node.attrs.language||'code',spellcheck:'false'},['code',{class:node.attrs.language?'language-'+node.attrs.language:null},0]];
  },
  renderMarkdown(node){
    const text=(node.content||[]).map(child=>child.text||'').join('');
    const longest=Math.max(2,...[...text.matchAll(/`+/g)].map(match=>match[0].length));
    const fence='`'.repeat(longest+1);
    return `${fence}${node.attrs?.language||''}\n${text}\n${fence}`;
  }
}).configure({lowlight,enableTabIndentation:true,tabSize:2});
export {Editor};
export {DOMParser,Fragment} from '@tiptap/pm/model';
export {TextSelection} from '@tiptap/pm/state';
const LogseqHighlight=Highlight.extend({
  renderMarkdown:(node,h)=>`^^${h.renderChildren(node)}^^`,
  markdownTokenizer:{name:'highlight',level:'inline',start:src=>src.indexOf('^^'),tokenize(src,_,h){const m=/^\^\^([^\n]+?)\^\^/.exec(src);if(m)return {type:'highlight',raw:m[0],tokens:h.inlineTokens(m[1])};}},
  addInputRules(){return [markInputRule({find:/(?:^|\s)(\^\^([^\n]+?)\^\^)$/,type:this.type})];},
  addPasteRules(){return [markPasteRule({find:/(\^\^([^\n]+?)\^\^)/g,type:this.type})];}
});
// Keep wiki syntax as editable text instead of interpreting it as a Markdown link.
const WikiText=Node.create({name:'wikiText',inline:true,group:'inline',atom:true,
  addAttributes(){return {raw:{default:''}};},
  parseHTML(){return [{tag:'span[data-wiki]',getAttrs:el=>({raw:el.getAttribute('data-wiki')})}];},
  renderHTML({node}){return ['span',{'data-wiki':node.attrs.raw,class:'page-link'},node.attrs.raw];},
  renderText({node}){return node.attrs.raw;},
  markdownTokenizer:{name:'wikiText',level:'inline',start:src=>src.search(/\[[^\]\n]+\]\(\[\[|(?:--|@)?\[\[/),tokenize(src){const m=/^(?:\[[^\]\n]+\]\(\[\[[^\]\n]+\]\]\)|(?:--|@)?\[\[[^\]\n]+\]\])/.exec(src);if(m)return {type:'wikiText',raw:m[0]};}},
  parseMarkdown:token=>({type:'text',text:token.raw}),
  renderMarkdown:node=>node.attrs.raw
});
const InlineMath=Node.create({name:'inlineMath',inline:true,group:'inline',atom:true,selectable:true,
  addAttributes(){return {formula:{default:''}};},
  parseHTML(){return [{tag:'span[data-inline-math]',getAttrs:el=>({formula:el.getAttribute('data-inline-math')||''})}];},
  renderHTML({node}){return ['span',{'data-inline-math':node.attrs.formula,class:'math-inline'},node.attrs.formula];},
  addNodeView(){return ({node,editor,getPos})=>{const dom=document.createElement('span');dom.className='math-inline';dom.contentEditable='false';try{dom.innerHTML=renderMath(node.attrs.formula);}catch{dom.textContent='$'+node.attrs.formula+'$';}dom.dataset.inlineMath=node.attrs.formula;
    dom.title='Click to edit formula';
    dom.addEventListener('mousedown',event=>{event.preventDefault();const pos=getPos();if(typeof pos!=='number')return;editor.chain().focus().insertContentAt({from:pos,to:pos+node.nodeSize},{type:'text',text:'$'+node.attrs.formula+'$'}).setTextSelection(pos+1+node.attrs.formula.length).run();});
    return {dom};};},
  addInputRules(){return [new InputRule({find:/(?<![\\$])\$([^$\n]+)\$$/,handler:({state,range,match})=>{if(!match[1].trim()||state.selection.$from.parent.type.spec.code||state.selection.$from.marks().some(mark=>mark.type.name==='code'))return null;state.tr.replaceWith(range.from,range.to,this.type.create({formula:match[1]}));}})];},
  renderText({node}){return '$'+node.attrs.formula+'$';},
  markdownTokenizer:{name:'inlineMath',level:'inline',start:src=>src.indexOf('$'),tokenize(src){if(src[0]!=='$'||src[1]==='$'||src.startsWith('\\$'))return;const m=/^\$([^$\n]+?)\$(?!\$)/.exec(src);if(m&&m[1].trim())return {type:'inlineMath',raw:m[0],formula:m[1]};}},
  parseMarkdown:token=>({type:'inlineMath',attrs:{formula:token.formula}}),
  renderMarkdown:node=>`$${node.attrs.formula}$`
});
export function extensions({writer=false}={}){
 const wiki=writer?WikiText.extend({
  parseHTML(){return ['a','span'].map(tag=>({tag:tag+'[data-wiki]',getAttrs:el=>({raw:el.getAttribute('data-wiki')})}));},
  parseMarkdown:token=>({type:'wikiText',attrs:{raw:token.raw}}),
  renderHTML({node}){const alias=/^\[([^\]]+)\]\(/.exec(node.attrs.raw),title=/\[\[([^\]]+)\]\]/.exec(node.attrs.raw);return ['a',{'data-wiki':node.attrs.raw,'data-link':title?.[1],href:'#',class:'page-link',title:title?.[1]},alias?.[1]||title?.[1]||node.attrs.raw];},
  addInputRules(){return [new InputRule({find:/(?:--|@)?\[\[([^\]\n]+)\]\]$/,handler:({state,range,match})=>{if(state.selection.$from.parent.type.spec.code||state.selection.$from.marks().some(mark=>mark.type.name==='code'))return null;state.tr.replaceWith(range.from,range.to,this.type.create({raw:match[0]}));}})];}
 }):WikiText;
 return [StarterKit.configure({codeBlock:false,undoRedo:false,trailingNode:false,underline:false,link:{openOnClick:false,autolink:true,protocols:['https','http','mailto']}}),FencedCode,LogseqHighlight,InlineMath,wiki,TableKit,Image.configure({allowBase64:false}),TaskList,TaskItem.configure({nested:true}),Markdown.configure({markedOptions:{gfm:true,breaks:true}})];
}

// Wiki links are ordinary editable text, but must not be backslash-escaped when
// Markdown is saved. Protect them only in the JSON passed to the serializer.
export function markdownFor(editor,doc=editor.getJSON()){
  function protect(node){
    if(node.type==='codeBlock')return node;
    if(node.type==='text'&&!node.marks?.some(m=>m.type==='code')){
      const pieces=[];let last=0;
      for(const m of node.text.matchAll(/\[[^\]\n]+\]\(\[\[[^\]\n]+\]\]\)|(?:--|@)?\[\[[^\]\n]+\]\]|(?<![\\$])\$[^$\n]+?\$(?!\$)/g)){
        if(m.index>last)pieces.push({...node,text:node.text.slice(last,m.index)});
        pieces.push(m[0].startsWith('$')?{type:'inlineMath',attrs:{formula:m[0].slice(1,-1)},marks:node.marks}:{type:'wikiText',attrs:{raw:m[0]},marks:node.marks});last=m.index+m[0].length;
      }
      if(!pieces.length)return node;if(last<node.text.length)pieces.push({...node,text:node.text.slice(last)});return pieces;
    }
    return node.content?{...node,content:node.content.flatMap(protect)}:node;
  }
  return editor.markdown.serialize(protect(doc.toJSON?doc.toJSON():doc));
}
