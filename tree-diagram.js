const NODE_WIDTH=184,NODE_HEIGHT=112,X_GAP=228,Y_GAP=182;
function subtree(page,root){
 const index=page.blocks.findIndex(block=>block.id===root.id),items=[];
 for(let i=index;i<page.blocks.length&& (i===index||page.blocks[i].depth>root.depth);i++){
  const block=page.blocks[i],node={id:block.id,text:block.text,depth:block.depth-root.depth,children:[]};
  while(items.length&&items.at(-1).depth>=node.depth)items.pop();
  if(items.length)items.at(-1).children.push(node);
  items.push(node);if(i===index)items.root=node;
 }
 return items.root;
}

function layout(root){
 let leaf=0,maxDepth=0;const positioned=[];
 function place(node,depth){
  maxDepth=Math.max(maxDepth,depth);
  const childXs=node.children.map(child=>place(child,depth+1));
  const x=childXs.length?childXs.reduce((a,b)=>a+b,0)/childXs.length:leaf++*X_GAP;
  positioned.push({node,x:x+14,y:depth*Y_GAP+14});return x;
 }
 place(root,0);
 return {positioned,width:Math.max(NODE_WIDTH+28,leaf*X_GAP+NODE_WIDTH+28),height:(maxDepth+1)*Y_GAP+NODE_HEIGHT+28};
}

export function treeDiagramHTML(page,root,escapeHtml,renderText=text=>escapeHtml(text)){
 const tree=subtree(page,root);if(!tree)return '';
 const {positioned,width,height}=layout(tree),byId=new Map(positioned.map(item=>[item.node.id,item]));
 const paths=[],lineControls=[];
 for(const item of positioned)for(const child of item.node.children){
  const target=byId.get(child.id),startX=item.x+NODE_WIDTH/2,startY=item.y+NODE_HEIGHT,endX=target.x+NODE_WIDTH/2,endY=target.y,curve=(endY-startY)*.48;
  paths.push(`<path d="M${startX} ${startY}C${startX} ${startY+curve},${endX} ${endY-curve},${endX} ${endY}"/>`);
  lineControls.push(`<button class="tree-node-plus tree-line-plus" style="left:${startX}px;top:${startY}px" type="button" data-tree-owner="${escapeHtml(item.node.id)}" data-tree-add-child="${escapeHtml(item.node.id)}" aria-label="Add child" title="Add child">+</button><button class="tree-node-plus tree-line-plus" style="left:${endX}px;top:${endY}px" type="button" data-tree-owner="${escapeHtml(child.id)}" data-tree-add-sibling="${escapeHtml(child.id)}" aria-label="Add sibling" title="Add sibling">+</button>`);
 }
 for(const item of positioned.filter(({node})=>!node.children.length)){
  const x=item.x+NODE_WIDTH/2,y=item.y+NODE_HEIGHT+15;paths.push(`<path d="M${x} ${item.y+NODE_HEIGHT}L${x} ${y-9}"/>`);
  lineControls.push(`<button class="tree-node-plus tree-line-plus" style="left:${x}px;top:${item.y+NODE_HEIGHT}px" type="button" data-tree-owner="${escapeHtml(item.node.id)}" data-tree-add-child="${escapeHtml(item.node.id)}" aria-label="Add child" title="Add child">+</button>`);
 }
 const nodes=positioned.map(({node,x,y})=>`<div class="tree-diagram-node" data-tree-node="${escapeHtml(node.id)}" data-x="${x}" data-y="${y}" style="left:${x}px;top:${y}px"><div class="tree-node-preview" data-tree-preview="${escapeHtml(node.id)}" tabindex="0" title="Click to edit">${renderText(node.text)}</div><div class="tree-node-editor" data-tree-editor="${escapeHtml(node.id)}" hidden><textarea aria-label="Edit diagram node" data-tree-label="${escapeHtml(node.id)}" rows="2">${escapeHtml(node.text)}</textarea><button type="button" data-tree-done="${escapeHtml(node.id)}">Done</button></div></div>`).join('');
 return `<section class="tree-diagram" data-tree-root="${escapeHtml(root.id)}" aria-label="Editable tree diagram"><div class="tree-diagram-toolbar"><span>Tree diagram</span><button type="button" data-tree-export="${escapeHtml(root.id)}">Save as PNG</button><button type="button" data-tree-toggle="${escapeHtml(root.id)}">Return to outline</button></div><div class="tree-diagram-scroll"><div class="tree-diagram-canvas" style="width:${width}px;height:${height}px"><svg aria-hidden="true" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" class="tree-diagram-connectors">${paths.join('')}</svg>${lineControls.join('')}${nodes}</div></div></section>`;
}

function wrapLines(value,max=21){
 const lines=[];for(const paragraph of String(value||'').split('\n')){let line='';for(const word of paragraph.split(/\s+/)){if(!line)line=word;else if((line+' '+word).length<=max)line+=' '+word;else{lines.push(line);line=word;}}lines.push(line);}return lines.slice(0,4);
}
const xml=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]));

export async function exportTreeDiagram(section,title='Tree diagram'){
 const canvasEl=section.querySelector('.tree-diagram-canvas');if(!canvasEl)return;
 const width=Number.parseFloat(canvasEl.style.width),height=Number.parseFloat(canvasEl.style.height),nodes=[...section.querySelectorAll('[data-tree-node]')];
 const paths=[...section.querySelectorAll('.tree-diagram-connectors path')].map(path=>`<path d="${path.getAttribute('d')}" fill="none" stroke="#9aaab5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
 const cards=nodes.map(node=>{
  const x=Number(node.dataset.x),y=Number(node.dataset.y),editor=node.querySelector('.tree-node-editor'),label=editor&&!editor.hidden?node.querySelector('textarea')?.value||'':node.querySelector('.tree-node-preview')?.innerText||'',lines=wrapLines(label),firstY=y+NODE_HEIGHT/2-(lines.length-1)*9;
  const text=lines.map((line,index)=>`<text x="${x+NODE_WIDTH/2}" y="${firstY+index*18}" text-anchor="middle">${xml(line)}</text>`).join('');
  return `<g><rect x="${x}" y="${y}" width="${NODE_WIDTH}" height="${NODE_HEIGHT}" rx="8" fill="#fff" stroke="#cbd6dd" stroke-width="1.5"/>${text}</g>`;
 }).join('');
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#fafafa"/>${paths}${cards}<style>text{font:14px Arial,sans-serif;fill:#263746}</style></svg>`;
 const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
 try{const image=new Image();image.src=url;await image.decode();const canvas=document.createElement('canvas');canvas.width=width*2;canvas.height=height*2;canvas.getContext('2d').scale(2,2);canvas.getContext('2d').drawImage(image,0,0);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw new Error('PNG export failed');const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`${title.replace(/[^a-z0-9-_]+/gi,'-').replace(/^-|-$/g,'')||'tree-diagram'}.png`;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);}finally{URL.revokeObjectURL(url);}
}
