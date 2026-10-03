export const MANIFEST_PATH='athens/notes/index.json';
export const PAGE_LIMIT=16*1024*1024;
export const pageJSON=page=>JSON.stringify(page)+'\n';
export async function pageHash(page){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(pageJSON(page))))].map(b=>b.toString(16).padStart(2,'0')).join('');}
export function defaultNoteSelection(page){
  // Legacy demo pages have no provenance. Exclude their known titles, but let the user opt in.
  return !page.demo&&!['Welcome to Athens','Connected thinking','Small rituals'].includes(page.title);
}
const starterDaily=new Set(['A little space to slow down and think.','What’s on my mind today?','Explore how [[Connected thinking]] can turn scattered ideas into something meaningful.','Make room for a few [[Small rituals]].','Build something worth coming back to.','Start with a thought. Follow the connections.']);
export function prepareNote(page){
  if(!page.daily)return page;
  const blocks=page.blocks.filter(b=>!starterDaily.has(b.text.trim())).map(b=>({...b}));
  blocks.forEach((b,i)=>{b.depth=Math.min(b.depth,i?blocks[i-1].depth+1:0);});
  return {...page,blocks};
}

export function noteBatches(pages){
 const batches=[];let batch=[],bytes=0;
 for(const page of pages){const size=new TextEncoder().encode(JSON.stringify(page)).length;if(batch.length&&(bytes+size>2*1024*1024||batch.length>=100)){batches.push(batch);batch=[];bytes=0;}batch.push(page);bytes+=size;}
 if(batch.length)batches.push(batch);return batches;
}
export function noteStatus(hash,remoteHash){return remoteHash===undefined?'new':hash===remoteHash?'unchanged':'edited';}
