import {learningHandler} from './learning-server.js';
const handleLearning=learningHandler();
import {fetchPaperPDF} from './pdf-proxy.js';
import {searchPreprints} from './arxiv.js';
import {githubHandler} from './github-local.js';
const handleGitHub=githubHandler();
import http from 'node:http';
import {calendarHandler} from './calendar-server.js';
const handleCalendar=calendarHandler();
import {workspaceHandler} from './workspace-server.js';
import {imageHandler} from './image-server.js';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('.', import.meta.url));
const handleWorkspace=workspaceHandler(process.env.ATHENS_WORKSPACE_FILE||path.join(root,'.local/workspace.json'));
const handleImage=imageHandler(path.join(root,'.local/images'));
const types = {'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml'};
http.createServer(async (req,res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(/^\/assets\/fonts\/IBMPlexMono-(?:Regular|Italic|Bold)\.woff2$/.test(pathname)){
      const body=await readFile(path.join(root,'assets/fonts',path.basename(pathname)));
      res.writeHead(200,{'Content-Type':'font/woff2','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'});res.end(body);return;
    }
    // Public, fixed runtime assets only. CORS lets the opaque learning sandbox load CPython.
    if(/^\/runtime\/pyodide\/(?:pyodide\.mjs|pyodide\.asm\.mjs|pyodide\.asm\.wasm|python_stdlib\.zip|pyodide-lock\.json)$/.test(pathname)){
      const file=path.basename(pathname),body=await readFile(path.join(root,'node_modules/pyodide',file));
      const contentType=file.endsWith('.mjs')?'text/javascript':file.endsWith('.wasm')?'application/wasm':file.endsWith('.json')?'application/json':'application/zip';
      res.writeHead(200,{'Content-Type':contentType,'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'});res.end(body);return;
    }
    if(await handleLearning(req,res,pathname))return;
    if(await handleCalendar(req,res,pathname))return;
    if(await handleWorkspace(req,res,pathname))return;
    if(await handleImage(req,res,pathname))return;
    if(await handleGitHub(req,res,pathname))return;
    if(pathname==='/api/pdf'){
      try{const body=await fetchPaperPDF(new URL(req.url,'http://localhost').searchParams.get('url'));res.writeHead(200,{'Content-Type':'application/pdf','Cache-Control':'private, max-age=3600'});res.end(body);}catch{res.writeHead(502);res.end('PDF unavailable');}return;
    }
    if(/^\/node_modules\/pdfjs-dist\/(?:legacy\/)?build\/pdf(?:\.worker)?\.mjs$/.test(pathname)){const body=await readFile(path.join(root,pathname));res.writeHead(200,{'Content-Type':'text/javascript'});res.end(body);return;}
    if(/^\/node_modules\/pdfjs-dist\/(?:cmaps|standard_fonts|wasm)\/[a-zA-Z0-9_.-]+$/.test(pathname)){
      const body=await readFile(path.join(root,pathname));res.writeHead(200,{'Content-Type':pathname.endsWith('.wasm')?'application/wasm':pathname.endsWith('.js')?'text/javascript':'application/octet-stream'});res.end(body);return;
    }
    if(pathname==='/node_modules/katex/dist/katex.mjs'||pathname==='/node_modules/katex/dist/katex.min.css'||/^\/node_modules\/katex\/dist\/fonts\/KaTeX_[A-Za-z0-9_-]+\.(?:woff2?|ttf)$/.test(pathname)){
      const body=await readFile(path.join(root,pathname));const ext=path.extname(pathname);
      res.writeHead(200,{'Content-Type':ext==='.css'?'text/css':ext==='.woff2'?'font/woff2':ext==='.woff'?'font/woff':ext==='.ttf'?'font/ttf':'text/javascript','Cache-Control':'public, max-age=31536000, immutable'});res.end(body);return;
    }
    if(pathname==='/api/arxiv'){
      const query=new URL(req.url,'http://localhost').searchParams.get('q')||'';
      if(query.length<3||query.length>300){res.writeHead(400);res.end('Invalid query');return;}
      try{const items=await searchPreprints(query);res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({message:{items}}));}catch(error){res.writeHead(error.status||502,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'arXiv search unavailable; try again shortly'}));}return;
    }
    if(pathname==='/api/logseq-import'){
      if(req.headers['x-athens-import']!=='1'){res.writeHead(403);res.end();return;}
      const body=await readFile(path.join(root,'.local/logseq-import.json'));res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(body);return;
    }
    if(/^\/api\/logseq-assets\/[a-f0-9]{16}\.[a-z]+$/.test(pathname)){
      const file=path.basename(pathname);const body=await readFile(path.join(root,'.local/logseq-assets',file));res.writeHead(200,{'Content-Type':{'.pdf':'application/pdf','.jpg':'image/jpeg','.png':'image/png'}[path.extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});res.end(body);return;
    }
    if(pathname==='/node_modules/marked/lib/marked.esm.js'){const body=await readFile(path.join(root,'node_modules/marked/lib/marked.esm.js'));res.writeHead(200,{'Content-Type':'text/javascript'});res.end(body);return;}
    const target = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!target.startsWith(root) || !['learning-context.js','learning-python.js','learning.js','learning.bundle.js','learning-runner.js','learning-model.js','index.html','workspace-merge.js','app.js','shortcuts.js','style.css','model.js','interactions.js','article-reader.js','pdf-reader.js','editor.js','github.js','github-format.js','resize.js','panels.js','panel-drag.js','block-drag.js','google-drive.js','tags.js','logseq.js','graph.js','markdown.js','selection.js','clipboard.js','rich.bundle.js','tree-diagram.js','image-server.js','calendar.js','mac-calendar.js'].includes(path.basename(target))) {res.writeHead(404);res.end();return;}
    const body = await readFile(target);
    res.writeHead(200, {'Content-Type':types[path.extname(target)] || 'text/plain','Cache-Control':'no-store'});res.end(body);
  } catch {res.writeHead(404);res.end('Not found');}
}).listen(Number(process.env.PORT)||3000,'127.0.0.1',()=>console.log('Athens is running at http://localhost:'+(process.env.PORT||3000)));
