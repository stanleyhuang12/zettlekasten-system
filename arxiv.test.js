import test from 'node:test';
import assert from 'node:assert/strict';
import {arxivRecords,arxivQuery} from './arxiv.js';
import {searchPapers} from './interactions.js';
const title='CircuitSteer: Geometrically Aligned Multi-Layer Steering via Sparse Autoencoder Circuits';
test('arXiv Atom metadata becomes ranked paper suggestions when Crossref is empty',async()=>{const xml=`<feed><entry><id>http://arxiv.org/abs/2608.05732v1</id><title>${title}</title><published>2026-08-06</published><author><name>Mehrshad Saadatinia</name></author></entry></feed>`;const records=arxivRecords(xml);const calls=[];const result=await searchPapers('circuitsteer',{fetcher:async url=>{calls.push(url);return {ok:true,json:async()=>({message:{items:calls.length===1?[]:records}})};}});assert.equal(calls[1],'/api/arxiv?q=circuitsteer');assert.equal(result[0].label,title);assert.match(result[0].detail,/arXiv preprint/);assert.equal(result[0].title,undefined);});
test('arXiv queries constrain title and author without accepting query operators',()=>{assert.equal(arxivQuery('circuitsteer author:Saadatinia year:2026'),'ti:circuitsteer AND au:"Saadatinia"');assert.deepEqual(arxivRecords('<feed><entry><id>error</id><title>Error</title></entry></feed>'),[]);});
test('a Crossref timeout still permits the arXiv lookup',async()=>{let calls=0;const result=await searchPapers('circuitsteer',{fetcher:async(url,{signal})=>{calls++;if(calls===1)throw new DOMException('Timeout','TimeoutError');assert.equal(signal.aborted,false);assert.ok(url.startsWith('/api/arxiv?'));return {ok:true,json:async()=>({message:{items:[{title:[title],'container-title':['arXiv preprint']}]}})};}});assert.equal(result[0].label,title);assert.equal(calls,2);});

test('arXiv host failures and invalid feeds automatically fail over',async()=>{
 const {fetchArxivRecords}=await import('./arxiv.js');
 const xml='<feed><opensearch:totalResults>1</opensearch:totalResults><entry><id>https://arxiv.org/abs/2609.25518</id><title>Matryoshka attribution</title><author><name>Aryaman Arora</name></author></entry></feed>';
 for(const failure of ['status','timeout','html','error-feed']){
  const calls=[];
  const items=await fetchArxivRecords('ti:matryoshka AND ti:attribution',{fetcher:async url=>{
   calls.push(url);
   if(calls.length===1){if(failure==='timeout')throw new DOMException('Timeout','TimeoutError');return {ok:failure!=='status',status:503,text:async()=>failure==='html'?'<html>Unavailable</html>':'<feed><entry><id>error</id></entry></feed>'};}
   return {ok:true,text:async()=>xml};
  }});
  assert.equal(items[0].title[0],'Matryoshka attribution');assert.equal(calls.length,2);
  assert.ok(calls[1].startsWith('https://export.arxiv.org/api/query?'));
 }
});
test('valid empty arXiv feeds do not retry, but a complete outage remains an error',async()=>{
 const {fetchArxivRecords}=await import('./arxiv.js');let calls=0;
 assert.deepEqual(await fetchArxivRecords('ti:missing',{fetcher:async()=>{calls++;return {ok:true,text:async()=>'<feed><opensearch:totalResults>0</opensearch:totalResults></feed>'};}}),[]);
 assert.equal(calls,1);
 await assert.rejects(fetchArxivRecords('ti:missing',{fetcher:async()=>({ok:false,status:503})}),/503/);
});

test('independent paper index recovers a complete arXiv outage',async()=>{
 const {searchPreprints}=await import('./arxiv.js');
 const {paperSuggestions}=await import('./interactions.js');
 const items=await searchPreprints('matryoshka attribution',{arxiv:async()=>{throw Error('Outage');},fetcher:async url=>{
  assert.match(url,/huggingface.co\/api\/papers\/search\?q=matryoshka%20attribution/);
  return {ok:true,json:async()=>[{paper:{title:'Matryoshka attribution: Learning to attribute language model outputs to representations and weights',authors:[{name:'Aryaman Arora'}],publishedAt:'2026-09-22'}}]};
 }});
 assert.match(paperSuggestions({message:{items}},'matryoshka attribution')[0].label,/^Matryoshka attribution:/);
});
