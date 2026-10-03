import {Editor,extensions,DOMParser,markdownFor} from './rich.bundle.js';
export const BLOCK_MIME='application/x-athens-blocks+json';
export function normalizeBlocks(blocks){
  if(!Array.isArray(blocks)||!blocks.length||blocks.some(b=>typeof b.text!=='string'||!Number.isInteger(b.depth)||b.depth<0||b.depth>99))return null;
  const base=blocks[0].depth;
  return blocks.map((b,i)=>({text:b.text,depth:i?Math.max(0,b.depth-base):0}));
}
export function plainBlocks(text){
  const lines=text.replace(/\r\n?/g,'\n').split('\n'),result=[],levels=[];
  for(let i=0;i<lines.length;i++){
    if(!lines[i].trim())continue;
    const m=/^(\s*)(?:[-+*]|\d+[.)])\s+(.*)$/.exec(lines[i]);
    let value=m?m[2]:lines[i],depth=0;
    if(m){const spaces=m[1].replace(/\t/g,'  ').length;while(levels.length&&levels.at(-1)>spaces)levels.pop();if(!levels.length||levels.at(-1)<spaces)levels.push(spaces);depth=levels.length-1;}
    else levels.length=0;
    const fence=/^\s*(`{3,}|~{3,})/.exec(value);
    if(fence){while(++i<lines.length){value+='\n'+lines[i];if(lines[i].trim().startsWith(fence[1]))break;}}
    else if(i+1<lines.length&&/^\s*\|?\s*:?-{3,}/.test(lines[i+1])){while(i+1<lines.length&&lines[i+1].includes('|'))value+='\n'+lines[++i];}
    value=value.replace(/^\[([ xX])\] /,(_,state)=>state===' '?'TODO ':'DONE ');
    result.push({text:value,depth});
  }
  return result;
}
export function outlineText(blocks){return blocks.map(b=>'  '.repeat(b.depth)+'- '+b.text.replace(/\n/g,'\n'+'  '.repeat(b.depth+1))).join('\n');}
function jsonBlocks(doc,serialize){
  const blocks=[];
  function visit(nodes,depth=0){for(const node of nodes||[]){
    if(['bulletList','orderedList','taskList'].includes(node.type)){visit(node.content,depth);continue;}
    if(['listItem','taskItem'].includes(node.type)){
      const own=(node.content||[]).filter(n=>!['bulletList','orderedList','taskList'].includes(n.type));
      blocks.push({text:(node.type==='taskItem'?(node.attrs?.checked?'DONE ':'TODO '):'')+serialize({type:'doc',content:own}),depth});
      for(const child of node.content||[])if(['bulletList','orderedList','taskList'].includes(child.type))visit(child.content,depth+1);
    }else blocks.push({text:serialize({type:'doc',content:[node]}),depth});
  }}
  visit(doc.content);return blocks;
}
export function readClipboard(data){
  try{const own=normalizeBlocks(JSON.parse(data.getData(BLOCK_MIME)));if(own)return {blocks:own,structured:true};}catch{}
  const text=data.getData('text/plain'),html=data.getData('text/html');
  if(html){
    const editor=new Editor({element:document.createElement('div'),extensions:extensions(),content:''});
    try{const root=document.createElement('div');root.innerHTML=html;root.querySelectorAll('script,style,iframe,object,embed').forEach(n=>n.remove());
      const doc=DOMParser.fromSchema(editor.schema).parse(root).toJSON();
      const blocks=jsonBlocks(doc,json=>markdownFor(editor,json));
      if(blocks.some(b=>b.text))return {blocks,structured:blocks.length>1||/\b(?:ul|ol)\b/i.test(html)};
    }finally{editor.destroy();}
  }
  const structured=/\n|^\s*(?:[-+*]|\d+[.)])\s/.test(text);
  return {blocks:structured?plainBlocks(text):text?[{text,depth:0}]:[],structured};
}
export function writeClipboard(data,blocks,html=''){
  const normalized=normalizeBlocks(blocks);if(!normalized)return;
  data.setData(BLOCK_MIME,JSON.stringify(normalized));data.setData('text/plain',outlineText(normalized));if(html)data.setData('text/html',html);
}
export function outlineHTML(blocks,format){
  const root=[],stack=[root];let previous=null;
  for(const b of normalizeBlocks(blocks)||[]){
    while(stack.length>b.depth+1)stack.pop();
    if(b.depth>=stack.length&&previous)stack.push(previous.children);
    const node={text:b.text,children:[]};stack.at(-1).push(node);previous=node;
  }
  const render=nodes=>'<ul>'+nodes.map(n=>'<li>'+format(n.text)+(n.children.length?render(n.children):'')+'</li>').join('')+'</ul>';
  return render(root);
}
