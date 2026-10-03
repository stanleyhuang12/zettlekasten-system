import {searchPapers,paperSuggestions} from './interactions.js';
const identity=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function arxivID(value){return String(value).trim().match(/^(?:(?:https?:\/\/(?:export\.)?arxiv\.org\/(?:abs|pdf)\/)|arxiv:\s*)?((?:\d{4}\.\d{4,5}|[a-z-]+(?:\.[A-Z]{2})?\/\d{7})(?:v\d+)?)(?:\.pdf)?(?:[?#].*)?$/i)?.[1]||null;}
export function safePDF(value){const id=arxivID(value);if(id)return 'https://arxiv.org/pdf/'+id;try{const url=new URL(value);return url.protocol==='https:'||url.protocol==='http:'?url.href:null;}catch{return null;}}
export function articlePDF(item){
 if(item?.pdfURL)return safePDF(item.pdfURL);
 const id=arxivID((item?.doi||'').replace(/^10\.48550\/arxiv\./i,''));if(id)return 'https://arxiv.org/pdf/'+id;
 if(/^10\.18653\/v1\/[a-z\d.-]+$/i.test(item?.doi||''))return 'https://aclanthology.org/'+item.doi.split('/').at(-1)+'.pdf';
 return null;
}
function matchArticle(results,title){
 const exact=results.find(p=>identity(p.label)===identity(title)&&articlePDF(p));if(exact)return exact;
 // Accept a complete, unique title before the subtitle, never an arbitrary fuzzy hit.
 const short=results.filter(p=>identity(p.label.split(':')[0])===identity(title)&&articlePDF(p));
 return short.length===1?short[0]:null;
}
export async function resolveArticle(title,{fetcher=fetch,signal}={}){
 const id=arxivID(title);if(id)return {pdfURL:'https://arxiv.org/pdf/'+id};
 const lead=title.split(':')[0].trim(),lookup=lead.length>=3?lead:title;
 let results=[];
 try{results=await searchPapers(lookup,{fetcher,signal});}catch(error){if(signal?.aborted)throw error;}
 const pdfURL=articlePDF(matchArticle(results,title));if(pdfURL)return {pdfURL};
 const response=await fetcher('/api/arxiv?q='+encodeURIComponent(lookup),{signal});
 if(!response.ok)throw Error('Article lookup is unavailable. You can paste a PDF link below.');
 results=paperSuggestions(await response.json(),lookup);
 const pdf=articlePDF(matchArticle(results,title));
 if(!pdf)throw Error('No exact open PDF found. Paste the article’s PDF link below.');
 return {pdfURL:pdf};
}
