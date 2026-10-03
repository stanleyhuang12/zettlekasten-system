import {parsePaperQuery} from './interactions.js';
const decode=s=>s.replace(/&#(x[0-9a-f]+|\d+);/gi,(_,v)=>String.fromCodePoint(v[0].toLowerCase()==='x'?parseInt(v.slice(1),16):Number(v))).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&');
export function arxivRecords(xml){return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].flatMap(([,entry])=>{const title=entry.match(/<title>([\s\S]*?)<\/title>/)?.[1],id=entry.match(/<id>(.*?)<\/id>/)?.[1];if(!title||!id?.includes('/abs/'))return [];const published=entry.match(/<published>(.*?)<\/published>/)?.[1]||entry.match(/<updated>(.*?)<\/updated>/)?.[1];return [{pdfURL:'https://arxiv.org/pdf/'+id.split('/abs/')[1],title:[decode(title).replace(/\s+/g,' ').trim()],author:[...entry.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/g)].map(m=>({name:decode(m[1]).trim()})),published:{'date-parts':[[Number(published?.slice(0,4))||0]]},'container-title':['arXiv preprint']}];});}
export function arxivQuery(raw){const parsed=parsePaperQuery(raw);const safe=value=>value.replace(/[^\p{L}\p{N}\s-]/gu,' ').trim();const terms=safe(parsed.title).split(/\s+/).filter(Boolean);const query=terms.map(t=>'ti:'+t).join(' AND ');return [query,parsed.author?'au:"'+safe(parsed.author)+'"':''].filter(Boolean).join(' AND ');}
// Both official API hosts serve Atom metadata. Fail over on outages or malformed responses.
export async function fetchArxivRecords(query,{fetcher=fetch}={}){
 const params=new URLSearchParams({search_query:query,max_results:'20',sortBy:'relevance'});
 let failure;
 for(const host of ['https://arxiv.org','https://export.arxiv.org']){
  try{
   const response=await fetcher(host+'/api/query?'+params,{signal:AbortSignal.timeout(5000),headers:{'User-Agent':'AthensLocal/1.0'}});
   if(!response.ok)throw Error('arXiv returned '+response.status);
   const xml=await response.text();
   if(!/<feed[\s>]/.test(xml)||!/<opensearch:totalResults>\d+<\/opensearch:totalResults>/.test(xml))throw Error('Invalid arXiv response');
   return arxivRecords(xml);
  }catch(error){failure=error;}
 }
 throw failure;
}
let lastRequest=0,working=false;
const cache=new Map(),pending=new Map();
async function drain(){if(working)return;working=true;try{while(pending.size){const wait=Math.max(0,3000-(Date.now()-lastRequest));if(wait)await new Promise(r=>setTimeout(r,wait));const entries=[...pending.entries()];pending.clear();const [query,list]=entries.pop();for(const [,old]of entries)for(const job of old)job.resolve([]);lastRequest=Date.now();try{const items=await fetchArxivRecords(query);cache.set(query,{items,time:Date.now()});if(cache.size>100)cache.delete(cache.keys().next().value);for(const job of list)job.resolve(items);}catch(error){for(const job of list)job.reject(error);}}}finally{working=false;}}
export async function searchArxiv(raw){const query=arxivQuery(raw);if(!query)return [];const cached=cache.get(query);if(cached&&Date.now()-cached.time<900000)return cached.items;return new Promise((resolve,reject)=>{if(!pending.has(query))pending.set(query,[]);pending.get(query).push({resolve,reject});drain();});}

// An independent index keeps recent preprints discoverable when both arXiv hosts fail.
export async function searchPreprints(raw,{arxiv=searchArxiv,fetcher=fetch}={}){
 let failure;try{const results=await arxiv(raw);if(results.length)return results;}catch(error){failure=error;}
 {const error=failure||Error('Preprint search unavailable');
  const {title,author}=parsePaperQuery(raw);
  const response=await fetcher('https://huggingface.co/api/papers/search?q='+encodeURIComponent([title,author].filter(Boolean).join(' ')),{signal:AbortSignal.timeout(4000)});
  if(!response.ok)throw error;
  const payload=await response.json();
  if(!Array.isArray(payload))throw error;
  return payload.flatMap(item=>{
   const paper=item.paper;
   if(!paper?.title)return [];
   return [{pdfURL:/^\d{4}\.\d{4,5}$/.test(paper.id||'')?'https://arxiv.org/pdf/'+paper.id:undefined,title:[paper.title],author:(paper.authors||[]).map(a=>({name:a.name})),published:{'date-parts':[[Number(paper.publishedAt?.slice(0,4))||0]]},'container-title':['arXiv · Hugging Face Papers']}];
  });
 }
}
