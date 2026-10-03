import {block,uid,dailyTitle} from './model.js';
export function parseLogseq(text,filename){
  let title=filename.split('/').pop().replace(/\.(md|org)$/i,'');try{title=decodeURIComponent(title).replace(/___/g,'/');}catch{}
  const journal=filename.includes('/journals/')||filename.startsWith('journals/');
  const date=journal&&title.match(/^(\d{4})[_-](\d{2})[_-](\d{2})$/);
  if(date)title=dailyTitle(new Date(+date[1],+date[2]-1,+date[3],12));
  const declared=text.match(/^(?:title::|#\+TITLE:)\s*(.+)$/im);if(declared)title=declared[1].trim();
  const blocks=[],levels=[];let fenced=false;
  for(const line of text.replace(/\r\n/g,'\n').split('\n')){
    const match=!fenced&&line.match(/^(\s*)(?:[-+] |-(?=$)|\*+ )(.+)?$/);
    if(match){const width=match[1].replace(/\t/g,'  ').length;while(levels.length&&levels.at(-1)>width)levels.pop();if(!levels.length||levels.at(-1)<width)levels.push(width);blocks.push(block(match[2]||'',Math.min(98,levels.length-1)));}
    else if(line.trim()||fenced){if(blocks.length)blocks.at(-1).text+='\n'+line.replace(/^\s+/,'');else blocks.push(block(line));}
    if(/^\s*(?:- )?```/.test(line))fenced=!fenced;
  }
  return {id:uid(),title,daily:!!date,blocks:blocks.length?blocks:[block()]};
}
export function mergeLogseq(data,bundle){
  const seen=new Set(data.logseqImports||[]);let added=0,merged=0;
  for(const source of bundle.pages){if(seen.has(source.sourceId))continue;const existing=data.pages.find(p=>p.title===source.title);if(existing){const same=existing.blocks.map(b=>b.text).join('\n')===source.blocks.map(b=>b.text).join('\n');if(!same){existing.blocks.push(block('Imported from Logseq'),...source.blocks);merged++;}}else{data.pages.push(structuredClone(source));added++;}seen.add(source.sourceId);}
  data.logseqImports=[...seen];return {added,merged};
}
