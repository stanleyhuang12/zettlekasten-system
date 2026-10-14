import {block,uid} from './model.js';
export function tags(text){return [...text.replace(/\{\{\[\[(?:TODO|DONE)\]\]\}\}/g,'').matchAll(/(--|@)?\[\[([^\]\n]+)\]\]/g)].filter(m=>m[2].trim()).map(m=>({kind:m[1]==='--'?'scholar':m[1]==='@'?'person':'page',title:m[2],index:m.index,raw:m[0]}));}
export function scholarURL(title){return 'https://scholar.google.com/scholar?q='+encodeURIComponent(title);}
export function referenceIndex(pages){const index=new Map();for(const p of pages)for(const b of p.blocks){if(b.generatedPerson)continue;for(const title of new Set(tags(b.text).map(t=>t.title))){if(!index.has(title))index.set(title,[]);index.get(title).push({page:p,block:b});}}return index;}
export function referenceColor(count){const strength=Math.min(1,Math.log2(1+Math.max(0,count))/5);return `hsl(210, ${Math.round(15+strength*70)}%, ${Math.round(43-strength*9)}%)`;}
export function syncPeople(data){const names=new Set();for(const p of data.pages)for(const b of p.blocks)if(!b.generatedPerson)for(const tag of tags(b.text))if(tag.kind==='person')names.add(tag.title);if(!names.size)return;for(const name of names){let p=data.pages.find(p=>p.title===name);if(!p){p={id:uid(),title:name,blocks:[block()]};data.pages.push(p);}p.kind='person';}let index=data.pages.find(p=>p.title==='People');if(!index){index={id:uid(),title:'People',blocks:[]};data.pages.push(index);}for(const name of names)if(name!=='People'&&!index.blocks.some(b=>tags(b.text).some(t=>t.title===name)))index.blocks.push({...block(`@[[${name}]]`),generatedPerson:true});}

// Ordinary wiki links always have a page, including links added by typing or paste.
export function syncLinkedPages(data,deferred=null){
 const titles=new Set(),existing=new Set(data.pages.map(p=>p.title.trim().toLocaleLowerCase()));
 for(const p of data.pages)for(const b of p.blocks)if(!b.generatedPerson)
  for(const tag of tags(b.text))if(tag.kind==='page'&&tag.title.trim()&&!(deferred?.blockId===b.id&&deferred.index===tag.index&&deferred.title===tag.title))titles.add(tag.title.trim());
 let changed=false;
 for(const title of titles)if(!existing.has(title.toLocaleLowerCase())){
  existing.add(title.toLocaleLowerCase());
  data.pages.push({id:uid(),title,blocks:[block()]});changed=true;
 }
 return changed;
}
