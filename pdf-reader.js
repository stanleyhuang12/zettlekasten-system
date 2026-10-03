import {bindPDFResize} from './resize.js';
import {getDocument,GlobalWorkerOptions,TextLayer} from '/node_modules/pdfjs-dist/legacy/build/pdf.mjs';
GlobalWorkerOptions.workerSrc='/node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs';
const readers=new WeakMap();
export async function revealPDFQuote(el,quote){return readers.get(el)?.reveal(quote);}
export function disposePDFReader(root){for(const el of root.querySelectorAll('[data-pdf-url]')){readers.get(el)?.destroy();readers.delete(el);}}
export function mountPDFReaders(root,onQuote,getHighlights=()=>[]){for(const el of root.querySelectorAll('[data-pdf-url]')){if(readers.has(el)){readers.get(el).refresh();continue;}mount(el,onQuote,getHighlights);}}
function mount(el,onQuote,getHighlights){
 const url=el.dataset.pdfUrl,source=new URL(url,location.href);
 const proxied=['arxiv.org','export.arxiv.org','aclanthology.org'].includes(source.hostname);
 const task=getDocument({url:proxied?'/api/pdf?url='+encodeURIComponent(url):url,isEvalSupported:false,
  cMapUrl:'/node_modules/pdfjs-dist/cmaps/',cMapPacked:true,
  standardFontDataUrl:'/node_modules/pdfjs-dist/standard_fonts/',wasmUrl:'/node_modules/pdfjs-dist/wasm/'});
 let zoom=1,pdf=null,pageNumber=1,job=null,disposed=false,version=0,resizeTimer,lastWidth=el.clientWidth,selecting=false;
 const observer=new ResizeObserver(()=>{
  const width=el.clientWidth;if(width<=0||Math.abs(width-lastWidth)<1)return;lastWidth=width;
  clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(pdf&&!disposed&&el.isConnected&&!selecting)show(pageNumber);},150);
 });observer.observe(el);
 const events=new AbortController();
 readers.set(el,{reveal,refresh:()=>paintHighlights(),destroy(){disposed=true;version++;observer.disconnect();events.abort();clearTimeout(resizeTimer);job?.render?.cancel();job?.text?.cancel();task.destroy();}});
 el.innerHTML='<div class="pdf-controls"><button data-prev aria-label="Previous PDF page">‹</button><button data-zoom-out aria-label="Zoom out PDF">−</button><span role="status">Loading PDF…</span><button data-retry hidden>Retry</button><button data-zoom-in aria-label="Zoom in PDF">+</button><button data-next aria-label="Next PDF page">›</button></div><div class="pdf-scroll"><div class="pdf-page" tabindex="0" aria-label="PDF text: drag to highlight and add a note"></div></div><div class="pdf-resize-handle" data-resize-pdf role="separator" aria-label="Resize PDF height" aria-orientation="horizontal" tabindex="0" title="Drag to resize PDF · Arrow keys to adjust · Double-click to reset"><span></span></div>';
 bindPDFResize(el,events.signal);
 const status=el.querySelector('[role=status]'),surface=el.querySelector('.pdf-page'),retry=el.querySelector('[data-retry]');
 const prev=el.querySelector('[data-prev]'),next=el.querySelector('[data-next]');prev.disabled=next.disabled=true;
 function paintHighlights(){
  surface.querySelectorAll('.pdf-highlight').forEach(mark=>mark.remove());
  for(const quote of getHighlights(el.dataset.pdfPage,url,pageNumber))for(const rect of quote.rects||[]){
   const mark=document.createElement('span');mark.className='pdf-highlight';mark.dataset.sourceText=quote.text;mark.style.cssText=`left:${rect.x*100}%;top:${rect.y*100}%;width:${rect.width*100}%;height:${rect.height*100}%`;surface.append(mark);
  }
 }
 async function show(number){
  const token=++version;pageNumber=number;job?.render?.cancel();job?.text?.cancel();const current=job={};
  const stale=()=>disposed||token!==version;
  el.dataset.renderState='loading';retry.hidden=true;prev.disabled=number===1;next.disabled=number===pdf.numPages;status.textContent=`Page ${number} of ${pdf.numPages}`;
  try{
   const page=await pdf.getPage(number);if(stale())return;
   const scale=Math.max(.25,(el.clientWidth-20)/page.getViewport({scale:1}).width)*zoom,viewport=page.getViewport({scale});
   surface.replaceChildren();surface.style.width=viewport.width+'px';surface.style.height=viewport.height+'px';surface.style.setProperty('--total-scale-factor',scale);
   const canvas=document.createElement('canvas'),layer=document.createElement('div');layer.className='textLayer';surface.append(canvas,layer);
   const ratio=Math.min(devicePixelRatio||1,2);canvas.width=Math.floor(viewport.width*ratio);canvas.height=Math.floor(viewport.height*ratio);canvas.style.width=viewport.width+'px';canvas.style.height=viewport.height+'px';
   current.render=page.render({canvasContext:canvas.getContext('2d'),viewport,transform:ratio===1?null:[ratio,0,0,ratio,0,0]});
   // Text remains selectable even if drawing an image or font fails.
   const textReady=(async()=>{if(stale())return;current.text=new TextLayer({textContentSource:page.streamTextContent(),container:layer,viewport});await current.text.render();if(!stale()){paintHighlights();if(!layer.textContent.trim())status.textContent=`Page ${number} of ${pdf.numPages} · No selectable text`;}})();
   const results=await Promise.allSettled([current.render.promise,textReady]);if(stale())return;
   const failed=results.find(result=>result.status==='rejected');
   if(failed){console.warn('PDF page could not fully render:',failed.reason);status.textContent=results[1].status==='fulfilled'?'Page image unavailable · text can still be selected':'Text selection unavailable on this page';retry.hidden=false;el.dataset.renderState='error';}
   else el.dataset.renderState='ready';
  }catch(error){if(!stale()&&error.name!=='RenderingCancelledException'){console.warn('PDF page failed:',error);status.textContent='Could not render this page.';retry.hidden=false;el.dataset.renderState='error';}}
 }
 let revealVersion=0;
 async function reveal(quote){
  const request=++revealVersion;await ready;if(disposed||!pdf||request!==revealVersion)return;
  const number=Math.max(1,Math.min(pdf.numPages,Number(quote.page)||1));
  if(number!==pageNumber||el.dataset.renderState!=='ready')await show(number);
  if(disposed||request!==revealVersion)return;
  paintHighlights();const marks=[...surface.querySelectorAll('.pdf-highlight')].filter(mark=>mark.dataset.sourceText===quote.text);
  marks.forEach(mark=>mark.classList.add('pdf-highlight-active'));
  const target=marks[0]||[...surface.querySelectorAll('.textLayer span')].find(span=>span.textContent.trim()&&quote.text.startsWith(span.textContent.trim()))||surface;
  target.scrollIntoView({block:'center',inline:'nearest'});
 }
 retry.onclick=()=>{if(pdf)show(pageNumber);};
 el.querySelector('[data-zoom-out]').onclick=()=>{if(pdf){zoom=Math.max(1,zoom-.5);show(pageNumber);}};
 el.querySelector('[data-zoom-in]').onclick=()=>{if(pdf){zoom=Math.min(4,zoom+.5);show(pageNumber);}};
 prev.onclick=()=>show(Math.max(1,pageNumber-1));next.onclick=()=>show(Math.min(pdf.numPages,pageNumber+1));
 function capture(){
  if(disposed||!surface.isConnected)return;
  const selection=window.getSelection();if(!selection||selection.isCollapsed||!surface.contains(selection.anchorNode)||!surface.contains(selection.focusNode))return;
  const text=selection.toString().replace(/\s+/g,' ').trim();if(text.length<2)return;
  const bounds=surface.getBoundingClientRect();
  const rects=[...selection.getRangeAt(0).getClientRects()].filter(r=>r.width>0&&r.height>0).map(r=>({x:(r.left-bounds.left)/bounds.width,y:(r.top-bounds.top)/bounds.height,width:r.width/bounds.width,height:r.height/bounds.height}));
  // Clear the PDF selection before focusing the new comment, not afterwards.
  selection.removeAllRanges();onQuote({pageId:el.dataset.pdfPage,text,pageNumber,url,rects});paintHighlights();
 }
 surface.addEventListener('pointerdown',()=>{selecting=true;});
 document.addEventListener('pointerup',()=>{if(selecting){selecting=false;setTimeout(capture,0);}},{signal:events.signal});
 document.addEventListener('pointercancel',()=>{selecting=false;},{signal:events.signal});
 surface.addEventListener('keyup',e=>{if(e.key==='Shift')capture();});
 const ready=task.promise.then(result=>{if(disposed)return;pdf=result;return show(1);}).catch(error=>{if(!disposed){console.warn('PDF loading failed:',error);el.dataset.renderState='error';status.textContent='PDF unavailable here. Use Open PDF or change the link.';}});
}
