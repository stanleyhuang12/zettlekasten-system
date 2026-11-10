import {Marked} from './node_modules/marked/lib/marked.esm.js';
import {highlightCode,renderMath} from './rich.bundle.js';

export const escapeHTML = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function safeURL(href) {
  return /^(https?:\/\/|mailto:)/i.test(href) || /^\/api\/(?:logseq-assets\/[a-f0-9]+\.[a-z]+|images\/[a-f0-9]{32}\.(?:png|jpg|gif|webp))$/.test(href);
}

// Only parser-generated HTML is emitted. Notes never execute raw HTML or unsafe URLs.
export function createMarkdown(renderPageLink) {
  const markdown = new Marked({gfm:true,breaks:true,renderer:{
    code({text,lang}) {
      const language=(lang||'').trim().split(/\s+/)[0];
      return `<pre data-language="${escapeHTML(language||'code')}"><code${language?` class="language-${escapeHTML(language)}"`:''}>${highlightCode(text,language)}</code></pre>\n`;
    },
    html({text}) { return escapeHTML(text); },
    link({href,title,tokens}) {
      const label=this.parser.parseInline(tokens);
      const page=/^\[\[([^\]\n]+)\]\]$/.exec(href);
      if(page)return `<a href="#" data-link="${escapeHTML(page[1])}" class="page-link">${label}</a>`;
      if(!safeURL(href))return label;
      return `<a class="page-link" href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer"${title?` title="${escapeHTML(title)}"`:''}>${label}</a>`;
    },
    image({href,text}) {
      if(/^\/api\/images\//.test(href))return `<img class="note-image" src="${escapeHTML(href)}" alt="${escapeHTML(text||'')}">`;
      // Keep remote attachments as explicit links instead of loading them on view.
      return safeURL(href)?`<a class="page-link" href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer">${escapeHTML(text||'Image')} ↗</a>`:escapeHTML(text);
    }
  },extensions:[{
    name:'inlineMath',level:'inline',
    start(src){return src.indexOf('$');},
    tokenizer(src){
      if(src[0]!=='$'||src[1]==='$'||src.startsWith('\\$'))return;
      const m=/^\$([^$\n]+?)\$(?!\$)/.exec(src);
      if(!m||!m[1].trim())return;
      return {type:'inlineMath',raw:m[0],formula:m[1]};
    },
    renderer(token){return renderMath(token.formula);}
  },{
    name:'athensAlias',level:'inline',
    start(src){return src.search(/\[[^\]\n]+\]\(\[\[/);},
    tokenizer(src){const m=/^\[([^\]\n]+)\]\(\[\[([^\]\n]+)\]\]\)/.exec(src);if(m)return {type:'athensAlias',raw:m[0],label:m[1],title:m[2]};},
    renderer(token){return `<a href="#" data-link="${escapeHTML(token.title)}" class="page-link">${escapeHTML(token.label)}</a>`;}
  },{
    name:'highlight',level:'inline',
    start(src){return src.indexOf('^^');},
    tokenizer(src){const m=/^\^\^([^\n]+?)\^\^/.exec(src);if(m)return {type:'highlight',raw:m[0],tokens:this.lexer.inlineTokens(m[1])};},
    renderer(token){return `<mark>${this.parser.parseInline(token.tokens)}</mark>`;}
  },{
    name:'athensPage',level:'inline',
    start(src){return src.search(/(?:--|@)?\[\[/);},
    tokenizer(src){const m=/^(--|@)?\[\[([^\]\n]+)\]\]/.exec(src);if(m)return {type:'athensPage',raw:m[0],prefix:m[1]||'',title:m[2]};},
    renderer(token){return renderPageLink(token.title,token.prefix);}
  }]});
  return text=>markdown.parse(text);
}

export function toggleFormat(text,start,end,marker) {
  const n=marker.length,selected=text.slice(start,end);
  if(start>=n&&text.slice(start-n,start)===marker&&text.slice(end,end+n)===marker)
    return {text:text.slice(0,start-n)+selected+text.slice(end+n),start:start-n,end:end-n};
  if(selected.length>=n*2&&selected.startsWith(marker)&&selected.endsWith(marker))
    return {text:text.slice(0,start)+selected.slice(n,-n)+text.slice(end),start,end:end-n*2};
  return {text:text.slice(0,start)+marker+selected+marker+text.slice(end),start:start+n,end:end+n};
}
export function taskMarker(text) {
  const m=/^(?:(TODO|DOING|DONE|LATER|NOW|WAITING|CANCELED)(?:\s+|$)|\{\{\[\[(TODO|DONE)\]\]\}\} ?)/.exec(text);
  return m?{state:m[1]||m[2],length:m[0].length,legacy:!!m[2]}:null;
}
export function cycleTask(text) {
  const task=taskMarker(text),body=task?text.slice(task.length):text;
  const next=!task?'TODO':task.state==='TODO'?'DOING':task.state==='DONE'?'':'DONE';
  return (next?next+' ':'')+body;
}
export function toggleTask(text) {
  const task=taskMarker(text);if(!task)return text;
  const next=task.state==='DONE'?'TODO':'DONE';
  return (task.legacy?'{{[['+next+']]}} ':next+' ')+text.slice(task.length);
}
