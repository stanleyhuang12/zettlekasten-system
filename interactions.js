import {scholarURL} from './tags.js';
import {dailyTitle} from './model.js';

// Find only the token enclosing the caret; never consume following prose.
export function completionContext(text, caret) {
  const before = text.slice(0, caret);
  const page = before.match(/\[\[([^\]\n[]*)$/);
  if (page) return {kind:'page', start:caret-page[0].length, end:caret, query:page[1], prefix:before.slice(0,caret-page[0].length).endsWith('@')?'person':before.slice(0,caret-page[0].length).endsWith('--')?'scholar':'page'};
  const slash = before.match(/(?:^|\s)\/([^\s/]*)$/);
  if (slash) return {kind:'command', start:caret-slash[1].length-1, end:caret, query:slash[1]};
  return null;
}
export function completionItems(context, pages) {
  if (!context) return [];
  const q=context.query.toLowerCase();
  if(context.prefix==='scholar'){const query=context.query.trim();return query?[{label:`Search Google Scholar for “${query}”`,detail:'↗ Google Scholar',value:`[[${query}]]`,url:scholarURL(query)}]:[];}
  if(context.kind==='command') return [
    {label:'TODO', detail:'Add a task', value:'TODO '},
    {label:'Heading 1', detail:'Large heading', value:'# '},
    {label:'Heading 2', detail:'Medium heading', value:'## '},
    {label:'Heading 3', detail:'Small heading', value:'### '},
    {label:'Quote', detail:'Block quote', value:'> '},
    {label:'Image', detail:'Choose an image to insert', value:'', action:'image'},
    {label:'Code block', detail:'Fenced code', value:'```\n\n```'},
    {label:'Today', detail:'Link to today’s daily note', value:`[[${dailyTitle()}]]`},
    {label:'Current time', detail:'Insert the current time', value:new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})},
    {label:'interactive-code-learn', detail:'Open your learning workspace', value:'', action:'learning'},
  ].filter(i=>i.label.toLowerCase().includes(q));
  const titles=[...new Set(pages.filter(p=>context.prefix!=='person'||p.kind==='person').map(p=>p.title))];
  const items=titles.filter(t=>t.toLowerCase().includes(q)).sort((a,b)=>Number(b.toLowerCase()===q)*2+Number(b.toLowerCase().startsWith(q))-Number(a.toLowerCase()===q)*2-Number(a.toLowerCase().startsWith(q))||a.localeCompare(b)).slice(0,7).map(title=>({label:title,detail:'Page',value:`[[${title}]]`,title}));
  if(context.query.trim()&&!titles.some(t=>t.toLowerCase()===context.query.trim().toLowerCase()))items.push({label:`Create “${context.query.trim()}”`,detail:context.prefix==='person'?'New person':context.prefix==='scholar'?'Scholar topic':'New page',value:`[[${context.query.trim()}]]`,title:context.query.trim()});
  return items;
}
export function insertCompletion(text, context, value) {
  const end=context.end+(context.kind==='page'&&text.slice(context.end,context.end+2)===']]'?2:0);
  return {text:text.slice(0,context.start)+value+text.slice(end),caret:context.start+value.length};
}
export function subtreeEnd(blocks, index) {
  let end=index+1;while(end<blocks.length&&blocks[end].depth>blocks[index].depth)end++;return end;
}
export function moveSubtree(blocks,index,direction) {
  const end=subtreeEnd(blocks,index),depth=blocks[index].depth;
  if(direction<0){let previous=index-1;while(previous>=0&&blocks[previous].depth>depth)previous--;if(previous<0||blocks[previous].depth!==depth)return false;const tree=blocks.splice(index,end-index);blocks.splice(previous,0,...tree);}
  else{if(end>=blocks.length||blocks[end].depth!==depth)return false;const nextEnd=subtreeEnd(blocks,end);const tree=blocks.splice(index,end-index);blocks.splice(nextEnd-tree.length,0,...tree);}
  return true;
}

const normalize = text => String(text).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
// Keep punctuation for identity: ‘Mechanistic’ and ‘Mechanistic?’ are different works.
const titleIdentity=text=>String(text).normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
const stopwords=new Set(['a','an','the','of','on','in','and','to','for','with','by']);
export function parsePaperQuery(raw){
 const author=raw.match(/\bauthor:(?:"([^"]+)"|(\S+))/i);
 const year=raw.match(/\byear:(\d{4})(?:-(\d{4}))?/i);
 const text=raw.replace(/\bauthor:(?:"[^"]+"|\S+)/ig,'').replace(/\byear:\d{4}(?:-\d{4})?/ig,'').trim();
 const phrases=[...text.matchAll(/"([^"]+)"/g)].map(m=>normalize(m[1]));
 const title=text.replace(/"/g,'').trim();
 const doi=title.match(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)?(10\.\d{4,9}\/\S+)$/i)?.[1];
 return {title,phrases,doi,author:author?.[1]||author?.[2]||'',from:year?+year[1]:null,to:year?+(year[2]||year[1]):null};
}
export function paperSuggestions(payload,query=''){
 const parsed=parsePaperQuery(query),terms=normalize(parsed.title).split(' ').filter(t=>t&&!stopwords.has(t)),seen=new Set();
 const candidates=(payload?.message?.items||[]).flatMap((paper,order)=>{
   const title=(paper.title?.[0]||'').replace(/<[^>]*>/g,'').replace(/[\[\]\r\n]/g,' ').replace(/\s+/g,' ').trim();
   if(!title)return [];
   const normalized=normalize(title),words=normalized.split(' ');
   const year=paper.published?.['date-parts']?.[0]?.[0]||paper.issued?.['date-parts']?.[0]?.[0]||'';
   const authors=paper.author||[];
   if(parsed.author&&!authors.some(a=>{const name=normalize([a.given,a.family,a.name].filter(Boolean).join(' '));return normalize(parsed.author).split(' ').every(t=>name.split(' ').includes(t));}))return [];
   if(parsed.from&&(!year||year<parsed.from||year>parsed.to))return [];
   if(parsed.phrases.some(phrase=>!(' '+normalized+' ').includes(' '+phrase+' ')))return [];
   const coverage=terms.length?terms.filter((term,i)=>words.some(w=>w===term||(i===terms.length-1&&term.length>=4&&w.startsWith(term)))).length/terms.length:1;
   if(!parsed.doi&&coverage<.75)return [];
   const exact=normalized===normalize(parsed.title),phrase=normalized.includes(normalize(parsed.title));
   const noise=/^(forthcoming articles|table of contents|editorial board|reviewers|index to volume|front matter|back matter)/i.test(title);
   if(noise&&!exact)return [];
   const identity=paper.DOI?paper.DOI.toLowerCase():titleIdentity(title);if(seen.has(identity))return [];seen.add(identity);
   const names=authors.map(a=>a.family||a.name||'').filter(Boolean);
   const author=names.length===2?names.join(' & '):(names[0]||'')+(names.length>2?' et al.':'');
   const venue=paper['container-title']?.[0]||'';
   const score=(titleIdentity(title)===titleIdentity(parsed.title)?200:0)+(exact?1000:0)+(phrase&&parsed.title?150:0)+coverage*100+terms.length/Math.max(terms.length,words.length)*25-order*.01;
   return [{label:title,detail:[author,year,venue].filter(Boolean).join(' · ')||'Crossref',value:`[[${title}]]`,paper:true,...(paper.pdfURL?{pdfURL:paper.pdfURL}:{}),...(paper.DOI?{doi:paper.DOI}:{}),...(paper.link?.find(l=>l['content-type']==='application/pdf')?{pdfURL:paper.link.find(l=>l['content-type']==='application/pdf').URL}:{}),score}];
 });
 return candidates.sort((a,b)=>b.score-a.score).slice(0,6).map(({score,...item})=>item);
}
export async function searchPapers(query,{signal,fetcher=fetch}={}){
 const bounded=ms=>signal?AbortSignal.any([signal,AbortSignal.timeout(ms)]):AbortSignal.timeout(ms);
 const parsed=parsePaperQuery(query);
 const params=new URLSearchParams({rows:'40',select:'title,author,published,DOI,container-title,type,link',sort:'relevance'});
 if(parsed.title)params.set('query.title',parsed.title);
 if(parsed.author)params.set('query.author',parsed.author);
 if(parsed.from)params.set('filter',`from-pub-date:${parsed.from}-01-01,until-pub-date:${parsed.to}-12-31`);
 if(!parsed.title&&!parsed.author)return [];
 const url=parsed.doi?'https://api.crossref.org/works/'+encodeURIComponent(parsed.doi):'https://api.crossref.org/works?'+params;
 let crossrefFailed=false;
 try{const response=await fetcher(url,{signal:bounded(1800)});
   if(!response.ok&&response.status!==404)throw Error('Crossref unavailable');
   if(response.ok){const payload=await response.json();const results=paperSuggestions(parsed.doi?{message:{items:[payload.message]}}:payload,query);if(results.length||parsed.doi)return results;}
 }catch(error){if(signal?.aborted)throw error;crossrefFailed=true;}
 if(parsed.doi){if(crossrefFailed)throw Error('Article search unavailable');return [];}
 const fallback=await fetcher('/api/arxiv?q='+encodeURIComponent(query),{signal:bounded(20000)});
 if(!fallback.ok)throw Error('Preprint search unavailable; try again shortly');
 return paperSuggestions(await fallback.json(),query);
}

const sharedPaperCache=new Map();
// Leading + trailing throttling: continued typing never postpones a lookup forever.
export function createPaperTypeahead(search,onUpdate,{interval=180,now=()=>Date.now(),schedule=setTimeout,cancel=clearTimeout,cache=sharedPaperCache}={}){
 let query='',timer=null,request=null,anchor=null,lastStart=-Infinity,epoch=0,attempted='';
 function cachedMatches(q){if(cache.has(q))return cache.get(q);const terms=normalize(parsePaperQuery(q).title).split(' ').filter(Boolean);if(!terms.length||/\b(author|year):/i.test(q))return [];const seen=new Set();return [...cache.values()].flat().filter(item=>{const name=normalize(item.label),identity=titleIdentity(item.label);if(seen.has(identity)||!terms.every(t=>name.includes(t)))return false;seen.add(identity);return true;}).slice(0,6);}
 function publish(status,error=false){onUpdate({query,items:cachedMatches(query),status,error});}
 function kick(){
   if(timer!==null||query.length<3||query===attempted||cache.has(query))return;
   const delay=Math.max(0,interval-(now()-lastStart));
   if(delay){timer=schedule(()=>{timer=null;kick();},delay);return;}
   if(request&&request!==anchor)request.abort();const searched=query,version=epoch,controller=new AbortController();request=controller;if(!anchor)anchor=controller;attempted=searched;lastStart=now();
   Promise.resolve().then(()=>search(searched,{signal:controller.signal})).then(results=>{
     if(controller.signal.aborted||version!==epoch)return;
     cache.set(searched,results);if(cache.size>30)cache.delete(cache.keys().next().value);
     if(query!==searched&&cachedMatches(query).length)publish('Updating paper suggestions…');
     if(query===searched)publish(results.length?'Live results · ↑ ↓ choose · Enter inserts':'No close matches · Try a title or author');
   }).catch(()=>{if(version===epoch&&!controller.signal.aborted&&query===searched)publish('Search unavailable · Direct Scholar search still works',true);}).finally(()=>{if(version!==epoch)return;if(anchor===controller)anchor=null;if(request===controller)request=null;kick();});
 }
 return {update(value){const next=value.trim();if(next===query)return;query=next;if(query.length<3){publish('Type 3 characters to search papers');return;}publish(cache.has(query)?'Live results · ↑ ↓ choose · Enter inserts':'Updating paper suggestions…');kick();},stop(){epoch++;query='';attempted='';request?.abort();anchor?.abort();request=null;anchor=null;if(timer!==null)cancel(timer);timer=null;},};
}
