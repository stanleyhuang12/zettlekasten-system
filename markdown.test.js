import test from 'node:test';
import assert from 'node:assert/strict';
import {createMarkdown,escapeHTML} from './markdown.js';
const render=createMarkdown((title,prefix)=>`<a data-page="${escapeHTML(title)}">${escapeHTML(prefix+title)}</a>`);
test('fenced code highlights language aliases and safely falls back for unknown languages',()=>{
  for(const language of ['py','python']){
    const html=render('```'+language+'\ndef greet():\n    return "<hello>"\n```');
    assert.match(html,/class="hljs-keyword">def<\/span>/);
    assert.match(html,/&lt;hello&gt;/);
    assert.match(html,new RegExp('data-language="'+language+'"'));
  }
  const html=render('```unknown\n<script>[[literal]]</script>\n```');
  assert.match(html,/&lt;script&gt;\[\[literal\]\]&lt;\/script&gt;/);
  assert.doesNotMatch(html,/<script|hljs-|data-page/);
});
test('Markdown renders headings, nested emphasis, quotes, lists, tables and code',()=>{
  const html=render('# Heading\n\n**bold and *italic*** and ~~gone~~\n\n> quote\n\n- one\n- two\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n```js\n<script>\n```');
  for(const expected of ['<h1>Heading</h1>','<strong>bold and <em>italic</em></strong>','<del>gone</del>','<blockquote>','<ul>','<table>','&lt;script&gt;'])assert.ok(html.includes(expected),expected);
});
test('Athens links work within formatting but code remains literal',()=>{
  const html=render('**[[Ideas]]** @[[Ada]] --[[Science]] `[[literal]]`');
  assert.match(html,/<strong><a data-page="Ideas">Ideas<\/a><\/strong>/);
  assert.match(html,/>@Ada<\/a>/);assert.match(html,/>--Science<\/a>/);
  assert.match(html,/<code>\[\[literal\]\]<\/code>/);
});
test('HTML and unsafe link schemes cannot execute',()=>{
  for(const source of ['<img src=x onerror=alert(1)>','[x](javascript:alert%281%29)','[x](javascript&#58;alert%281%29)','[x](data:text/html,bad)','![x](javascript:alert%281%29)']){
    const html=render(source);assert.doesNotMatch(html,/<img|href="(?:javascript|data):|<script/i);
  }
  assert.match(render('[site](https://example.com) [file](/api/logseq-assets/abc123.pdf)'),/rel="noopener noreferrer"/);
});

test('Logseq highlights and labeled page links render without interpreting code',()=>{
  assert.match(render('^^**important**^^'),/<mark><strong>important<\/strong><\/mark>/);
  assert.match(render('[label]([[A page]])'),/data-link="A page"[^>]*>label<\/a>/);
  assert.match(render('`^^plain^^`'),/<code>\^\^plain\^\^<\/code>/);
});
test('formatting wraps selections and toggles off without losing surrounding prose',async()=>{
  const {toggleFormat}=await import('./markdown.js');
  const bold=toggleFormat('a word here',2,6,'**');
  assert.deepEqual(bold,{text:'a **word** here',start:4,end:8});
  assert.deepEqual(toggleFormat(bold.text,bold.start,bold.end,'**'),{text:'a word here',start:2,end:6});
  assert.deepEqual(toggleFormat('text',2,2,'^^'),{text:'te^^^^xt',start:4,end:4});
});
test('plain Logseq tasks cycle and legacy tasks remain readable and toggleable',async()=>{
  const {cycleTask,taskMarker,toggleTask}=await import('./markdown.js');
  let text='write';for(const expected of ['TODO write','DOING write','DONE write','write']){text=cycleTask(text);assert.equal(text,expected);}
  assert.equal(taskMarker('TODOish text'),null);
  assert.equal(toggleTask('{{[[TODO]]}} legacy'),'{{[[DONE]]}} legacy');
  assert.equal(toggleTask('DOING work'),'DONE work');
});

test('inline LaTeX renders while code and escaped dollar signs stay literal',()=>{
 for(const source of ['$m$','$ m $',String.raw`$\frac{a_1}{b}$`])assert.match(render(source),/class="katex"/);
 for(const source of ['`$m$`','```\n$m$\n```',String.raw`\$m\$`,'$ $'])assert.doesNotMatch(render(source),/class="katex"/);
 assert.doesNotThrow(()=>render(String.raw`$\unknowncommand$`));
});
