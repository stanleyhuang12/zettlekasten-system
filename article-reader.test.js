import test from 'node:test';
import assert from 'node:assert/strict';
import {safePDF,articlePDF,resolveArticle} from './article-reader.js';
test('PDF links accept web URLs only and resolve ACL papers',()=>{
 assert.equal(safePDF('javascript:alert(1)'),null);assert.equal(safePDF('file:///etc/passwd'),null);
 assert.equal(articlePDF({doi:'10.18653/v1/2024.blackboxnlp-1.30'}),'https://aclanthology.org/2024.blackboxnlp-1.30.pdf');
});
test('article lookup requires an exact title before embedding',async()=>{
 const fetcher=async url=>({ok:true,json:async()=>({message:{items:[{title:['Other paper'],pdfURL:'https://arxiv.org/pdf/2609.25518'}]}})});
 await assert.rejects(resolveArticle('Target paper',{fetcher}),/No exact open PDF/);
});
test('article lookup uses exact Crossref PDF metadata',async()=>{
 const result=await resolveArticle('Mechanistic?',{fetcher:async()=>({ok:true,json:async()=>({message:{items:[{title:['Mechanistic?'],DOI:'10.18653/v1/2024.blackboxnlp-1.30'}]}})})});
 assert.equal(result.pdfURL,'https://aclanthology.org/2024.blackboxnlp-1.30.pdf');
});
test('short Matryoshka title resolves its unique full subtitle',async()=>{
 const result=await resolveArticle('matryoshka attribution',{fetcher:async()=>({ok:true,json:async()=>({message:{items:[{title:['Matryoshka attribution: Learning to attribute language model outputs to representations and weights'],pdfURL:'https://arxiv.org/pdf/2609.25518v1'}]}})})});
 assert.equal(result.pdfURL,'https://arxiv.org/pdf/2609.25518v1');
});
test('ambiguous short titles are never silently assigned a PDF',async()=>{
 await assert.rejects(resolveArticle('Shared title',{fetcher:async()=>({ok:true,json:async()=>({message:{items:['One','Two'].map(s=>({title:['Shared title: '+s],pdfURL:'https://arxiv.org/pdf/2609.25518'}))}})})}),/No exact/);
});
test('arXiv links, IDs and DOI metadata bypass fuzzy title lookup',async()=>{
 assert.equal(safePDF('https://arxiv.org/abs/2609.25518v1'),'https://arxiv.org/pdf/2609.25518v1');
 assert.equal(articlePDF({doi:'10.48550/arXiv.2609.25518'}),'https://arxiv.org/pdf/2609.25518');
 assert.deepEqual(await resolveArticle('arXiv:2609.25518',{fetcher:()=>{throw Error('unnecessary lookup');}}),{pdfURL:'https://arxiv.org/pdf/2609.25518'});
});
