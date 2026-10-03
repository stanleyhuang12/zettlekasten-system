import test from 'node:test';
import assert from 'node:assert/strict';
import {paperPDFURL,fetchPaperPDF} from './pdf-proxy.js';
test('PDF proxy restricts URLs, credentials, ports and redirects',async()=>{
 for(const url of ['http://arxiv.org/pdf/2609.25518','https://localhost/a.pdf','https://arxiv.org:123/pdf/2609.25518','https://user@arxiv.org/pdf/2609.25518','https://arxiv.org/api/query','https://arxiv.org.evil.org/pdf/2609.25518'])assert.equal(paperPDFURL(url),null);
 assert.ok(paperPDFURL('https://arxiv.org/pdf/hep-th/9901001v2'));
 await assert.rejects(fetchPaperPDF('https://arxiv.org/pdf/2609.25518',{fetcher:async()=>new Response(null,{status:302,headers:{location:'http://127.0.0.1/private'}})}),/redirect/);
});
test('PDF proxy rejects HTML and passes PDF bytes',async()=>{
 await assert.rejects(fetchPaperPDF('https://arxiv.org/pdf/2609.25518',{fetcher:async()=>new Response('<html>not a pdf</html>')}),/did not return a PDF/);
 assert.equal((await fetchPaperPDF('https://arxiv.org/pdf/2609.25518',{fetcher:async()=>new Response('%PDF-1.7 test')})).toString(),'%PDF-1.7 test');
});
