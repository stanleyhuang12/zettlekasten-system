import {searchCrossref,searchPreprintTitles,parsePaperQuery} from './interactions.js';
const identity=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function arxivID(value){return String(value).trim().match(/^(?:(?:https?:\/\/(?:export\.)?arxiv\.org\/(?:abs|pdf)\/)|arxiv:\s*)?((?:\d{4}\.\d{4,5}|[a-z-]+(?:\.[A-Z]{2})?\/\d{7})(?:v\d+)?)(?:\.pdf)?(?:[?#].*)?$/i)?.[1]||null;}
export function safePDF(value){const id=arxivID(value);if(id)return 'https://arxiv.org/pdf/'+id;try{const url=new URL(value);return url.protocol==='https:'||url.protocol==='http:'?url.href:null;}catch{return null;}}
export function articlePDF(item){
 if(item?.pdfURL)return safePDF(item.pdfURL);
 const id=arxivID((item?.doi||'').replace(/^10\.48550\/arxiv\./i,''));if(id)return 'https://arxiv.org/pdf/'+id;
 if(/^10\.18653\/v1\/[a-z\d.-]+$/i.test(item?.doi||''))return 'https://aclanthology.org/'+item.doi.split('/').at(-1)+'.pdf';
 return null;
}
export async function resolveArticle(title,{fetcher=fetch,signal}={}){
 const {doi}=parsePaperQuery(title);
 const direct=articlePDF({doi})||(arxivID(title)||/\.pdf(?:[?#]|$)/i.test(title)?safePDF(title):null);
 if(direct)return {pdfURL:direct};
 if(doi){
  const [result]=await searchCrossref(title,{fetcher,signal});
  const pdfURL=articlePDF(result);
  if(pdfURL)return {pdfURL};
  throw Error('No open PDF for this DOI. Paste the article’s PDF link below.');
 }
 const lead=title.split(':')[0].trim(),lookup=lead.length>=3?lead:title;
 // Explicit opens can query both indexes at once. Typeahead still uses a
 // sequential fallback to keep partial queries off the rate-limited queue.
 const controller=new AbortController();
 const options={fetcher,signal:signal?AbortSignal.any([signal,controller.signal]):controller.signal};
 const short=new Map(),target=identity(title);
 let unavailable=0;
 async function find(search){
  let results;
  try{results=await search(lookup,options);}catch(error){unavailable++;throw error;}
  for(const item of results){
   const pdfURL=articlePDF(item);
   if(!pdfURL)continue;
   if(identity(item.label)===target)return {pdfURL};
   if(identity(item.label.split(':')[0])===target)short.set(identity(item.label),pdfURL);
  }
  throw Error('No exact match');
 }
 try{return await Promise.any([find(searchCrossref),find(searchPreprintTitles)]);}
 catch{
  signal?.throwIfAborted();
  // A subtitle match must be unambiguous across the responding indexes.
  if(short.size===1)return {pdfURL:short.values().next().value};
  if(unavailable===2)throw Error('Article lookup is unavailable. You can paste a PDF link below.');
  throw Error('No exact open PDF found. Paste the article’s PDF link below.');
 }finally{controller.abort();}
}
