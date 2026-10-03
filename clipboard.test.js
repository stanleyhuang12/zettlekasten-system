import test from 'node:test';
import assert from 'node:assert/strict';
import {plainBlocks,normalizeBlocks,outlineText,BLOCK_MIME,writeClipboard,readClipboard} from './clipboard.js';
test('multiline Markdown becomes outline blocks with list nesting and tasks',()=>{
 assert.deepEqual(plainBlocks('- Parent\n  - **Child**\n    - Grandchild\n- [x] Done\n\nParagraph'),[{text:'Parent',depth:0},{text:'**Child**',depth:1},{text:'Grandchild',depth:2},{text:'DONE Done',depth:0},{text:'Paragraph',depth:0}]);
});
test('fenced code and tables stay in one block when pasting',()=>{
 assert.deepEqual(plainBlocks('```js\nconst a = 1;\n\nconsole.log(a);\n```\nAfter').map(b=>b.text),['```js\nconst a = 1;\n\nconsole.log(a);\n```','After']);
 assert.equal(plainBlocks('| A | B |\n| --- | --- |\n| 1 | 2 |').length,1);
});
test('copy/paste preserves multiline Markdown and relative depths with fresh data only',()=>{
 const data=new Map(),clipboard={setData:(k,v)=>data.set(k,v),getData:k=>data.get(k)||''};
 writeClipboard(clipboard,[{id:'old',text:'**Parent**\nline two',depth:2},{id:'old-child',text:'Child',depth:3}]);
 assert.deepEqual(readClipboard(clipboard),{structured:true,blocks:[{text:'**Parent**\nline two',depth:0},{text:'Child',depth:1}]});
 assert.ok(data.has(BLOCK_MIME));assert.match(data.get('text/plain'),/  - Child/);
 assert.equal(normalizeBlocks([{text:1,depth:0}]),null);assert.equal(normalizeBlocks([{text:'bad',depth:-1}]),null);
});
test('HTML copies retain list nesting for other rich-text applications',async()=>{
 const {outlineHTML}=await import('./clipboard.js');
 assert.equal(outlineHTML([{text:'Parent',depth:1},{text:'Child',depth:2},{text:'Next',depth:1}],s=>s),'<ul><li>Parent<ul><li>Child</li></ul></li><li>Next</li></ul>');
});
test('single-line paste preserves whitespace',()=>{
 assert.deepEqual(readClipboard({getData:type=>type==='text/plain'?'   ':''}),{blocks:[{text:'   ',depth:0}],structured:false});
});
