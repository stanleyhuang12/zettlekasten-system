import test from 'node:test';
import assert from 'node:assert/strict';
import {block} from './model.js';
import {completionContext,completionItems,insertCompletion,moveSubtree} from './interactions.js';
test('completion uses the token at the caret and preserves following prose',()=>{const text='See [[Con]] after';const context=completionContext(text,9);assert.equal(context.query,'Con');assert.deepEqual(insertCompletion(text,context,'[[Connected thinking]]'),{text:'See [[Connected thinking]] after',caret:26});assert.equal(completionContext('[[Closed]] text',15),null);assert.equal(completionContext('https://site.test',17),null);});
test('page suggestions offer matching pages and an explicit create option',()=>{const items=completionItems({kind:'page',query:'con'},[{title:'Connected thinking'},{title:'Other'}]);assert.equal(items[0].title,'Connected thinking');assert.equal(items[1].title,'con');assert.equal(completionItems({kind:'page',query:'OTHER'},[{title:'Other'}]).length,1);});
test('slash replacement leaves surrounding text intact',()=>{const text='Plan /tod next';const ctx=completionContext(text,9);assert.equal(ctx.kind,'command');assert.equal(insertCompletion(text,ctx,'{{[[TODO]]}} ').text,'Plan {{[[TODO]]}}  next');assert.equal(completionItems(ctx,[])[0].label,'TODO');});
test('moving blocks preserves complete subtrees and refuses crossing parents',()=>{const blocks=[block('a'),block('child',1),block('b'),block('child b',1),block('c')];assert.ok(moveSubtree(blocks,2,-1));assert.deepEqual(blocks.map(b=>b.text),['b','child b','a','child','c']);assert.ok(moveSubtree(blocks,0,1));assert.deepEqual(blocks.map(b=>b.text),['a','child','b','child b','c']);assert.equal(moveSubtree(blocks,1,1),false);});
test('Scholar autocomplete only offers an external search, never matching local pages',()=>{const text='Read --[[social';const ctx=completionContext(text,text.length);assert.equal(ctx.prefix,'scholar');const items=completionItems(ctx,[{title:'social cognition'},{title:'social'}]);assert.equal(items.length,1);assert.equal(items[0].url,'https://scholar.google.com/scholar?q=social');assert.equal(items[0].title,undefined);assert.match(items[0].label,/Search Google Scholar/);assert.equal(insertCompletion(text+']] afterwards',ctx,items[0].value).text,'Read --[[social]] afterwards');});
test('empty Scholar tags never show local pages; ordinary links still do',()=>{assert.deepEqual(completionItems(completionContext('--[[',4),[{title:'Local note'}]),[]);assert.equal(completionItems(completionContext('[[',2),[{title:'Local note'}])[0].title,'Local note');});

test('article suggestions use real returned titles and metadata without creating local pages',async()=>{
 const {searchPapers}=await import('./interactions.js');let requested;
 const items=await searchPapers('social cognition',{fetcher:async url=>{requested=url;return {ok:true,json:async()=>({message:{items:[{title:['A <i>study</i> of social cognition'],author:[{family:'Smith'}],published:{'date-parts':[[2024]]}},{title:['A <i>study</i> of social cognition']},{title:[]}]}})};}});
 assert.ok(requested.includes('query.title=social+cognition'));assert.equal(items.length,1);assert.equal(items[0].label,'A study of social cognition');assert.equal(items[0].detail,'Smith · 2024');assert.equal(items[0].title,undefined);assert.equal(items[0].url,undefined);assert.equal(items[0].value,'[[A study of social cognition]]');
});
test('paper ranking prioritizes exact titles and rejects partial or irrelevant matches',async()=>{const {paperSuggestions}=await import('./interactions.js');const names=['Social behavior','A review of social cognition in humans','Social cognition','Forthcoming articles in social cognition','Unrelated study'];const result=paperSuggestions({message:{items:names.map(t=>({title:[t]}))}},'social cognition');assert.equal(result[0].label,'Social cognition');assert.equal(result.length,2);});
test('quoted phrases and author/year constrain results',async()=>{const {paperSuggestions}=await import('./interactions.js');const items=[{title:['Social cognition'],author:[{family:'Smith'}],published:{'date-parts':[[2024]]}},{title:['Social cognition'],author:[{family:'Jones'}],published:{'date-parts':[[2024]]}},{title:['Cognition is social'],author:[{family:'Smith'}],published:{'date-parts':[[2024]]}}];assert.equal(paperSuggestions({message:{items}},'"social cognition" author:Smith year:2024').length,1);assert.equal(paperSuggestions({message:{items}},'"social cognition" author:Smith year:2023').length,0);});
test('DOI lookup bypasses fuzzy title search',async()=>{const {searchPapers}=await import('./interactions.js');let url;const result=await searchPapers('10.1234/test',{fetcher:async u=>{url=u;return {ok:true,json:async()=>({message:{title:['Exact paper']}})};}});assert.equal(url,'https://api.crossref.org/works/10.1234%2Ftest');assert.equal(result[0].label,'Exact paper');});

test('punctuation-distinct papers survive deduplication and literal title matches rank first',async()=>{
 const {paperSuggestions}=await import('./interactions.js');
 const items=[{title:['Mechanistic'],DOI:'10.4135/9781446215159.n535'},
 {title:['Mechanistic?'],DOI:'10.18653/v1/2024.blackboxnlp-1.30',author:[{family:'Saphra'},{family:'Wiegreffe'}]},
 {title:['Mechanistic?'],DOI:'10.18653/v1/2024.blackboxnlp-1.30'}];
 const results=paperSuggestions({message:{items}},'mechanistic?');
 assert.deepEqual(results.map(i=>i.label),['Mechanistic?','Mechanistic']);
 assert.equal(results[0].detail,'Saphra & Wiegreffe');
 assert.ok(paperSuggestions({message:{items}},'mechanistic').some(i=>i.label==='Mechanistic?'));
 assert.equal(paperSuggestions({message:{items:items.slice(0,2).map(({DOI,...p})=>p)}},'mechanistic?').length,2);
});
