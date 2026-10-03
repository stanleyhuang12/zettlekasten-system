import {Editor,markInputRule,markPasteRule,Node} from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Highlight from '@tiptap/extension-highlight';
import {Markdown} from '@tiptap/markdown';
import {TableKit} from '@tiptap/extension-table';
import Image from '@tiptap/extension-image';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import {common,createLowlight} from 'lowlight';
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
export function extensions(){return [StarterKit.configure({codeBlock:false,undoRedo:false,trailingNode:false,underline:false,link:{openOnClick:false,autolink:true,protocols:['https','http','mailto']}}),FencedCode,LogseqHighlight,WikiText,TableKit,Image.configure({allowBase64:false}),TaskList,TaskItem.configure({nested:true}),Markdown.configure({markedOptions:{gfm:true,breaks:true}})];}

// Wiki links are ordinary editable text, but must not be backslash-escaped when
// Markdown is saved. Protect them only in the JSON passed to the serializer.
export function markdownFor(editor,doc=editor.getJSON()){
  function protect(node){
    if(node.type==='codeBlock')return node;
    if(node.type==='text'&&!node.marks?.some(m=>m.type==='code')){
      const pieces=[];let last=0;
      for(const m of node.text.matchAll(/\[[^\]\n]+\]\(\[\[[^\]\n]+\]\]\)|(?:--|@)?\[\[[^\]\n]+\]\]/g)){
        if(m.index>last)pieces.push({...node,text:node.text.slice(last,m.index)});
        pieces.push({type:'wikiText',attrs:{raw:m[0]},marks:node.marks});last=m.index+m[0].length;
      }
      if(!pieces.length)return node;if(last<node.text.length)pieces.push({...node,text:node.text.slice(last)});return pieces;
    }
    return node.content?{...node,content:node.content.flatMap(protect)}:node;
  }
  return editor.markdown.serialize(protect(doc.toJSON?doc.toJSON():doc));
}
