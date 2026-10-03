function recoveryId(page){let hash=2166136261;for(const char of JSON.stringify(page)){hash^=char.charCodeAt(0);hash=Math.imul(hash,16777619);}return page.id+'-recovered-'+(hash>>>0).toString(16);}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Three-way page merge. Concurrent edits retain both versions as separate pages.
export function mergeWorkspace(base,local,remote){
 if(!remote)return structuredClone(local);
 const result=structuredClone(remote),prior=new Map((base?.pages||[]).map(p=>[p.id,p]));
 const incoming=new Map(local.pages.map(p=>[p.id,p]));
 for(const old of prior.values())if(!incoming.has(old.id)){
  const index=result.pages.findIndex(p=>p.id===old.id);
  if(index>=0&&same(result.pages[index],old))result.pages.splice(index,1);
 }
 for(const page of local.pages){
  const old=prior.get(page.id);if(same(page,old))continue;
  let index=result.pages.findIndex(p=>p.id===page.id);
  // Independently created daily pages refer to the same calendar day.
  if(index<0&&!old&&page.daily)index=result.pages.findIndex(p=>p.daily&&p.title===page.title);
  const other=result.pages[index];
  if(same(page,other))continue;
  if(!other&&!old){result.pages.push(structuredClone(page));continue;}
  if(other&&same(other,old)){result.pages[index]=structuredClone(page);continue;}
  if(!old&&other?.daily&&page.daily&&other.id!==page.id){
   const signature=b=>JSON.stringify({...b,id:undefined});
   if(same(page.blocks.map(signature),other.blocks.map(signature)))continue;
  }
  const copy=structuredClone(page);
  copy.id=recoveryId(page);if(result.pages.some(p=>p.id===copy.id))continue;copy.title+=' (recovered copy)';delete copy.daily;delete copy.sourceFile;
  copy.blocks=copy.blocks.map((b,i)=>({...b,id:copy.id+'-block-'+i}));
  result.pages.push(copy);
 }
 // Workspace preferences are browser-local; only pages are shared.
 return {...local,pages:result.pages.length?result.pages:structuredClone(local.pages)};
}
