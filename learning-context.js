// Only the current outline branch is supplied, never the entire notebook.
export function learningContext(page,blockId){
  const index=page.blocks.findIndex(b=>b.id===blockId);if(index<0)return '';
  const current=page.blocks[index],ancestors=[];let depth=current.depth;
  for(let i=index-1;i>=0&&depth>0;i--)if(page.blocks[i].depth<depth){ancestors.unshift(i);depth=page.blocks[i].depth;}
  let start=ancestors[0];
  if(start===undefined){start=index;for(let i=index-1;i>=0;i--){start=i;if(page.blocks[i].depth===0)break;}}
  const notes=page.blocks.slice(start,index+1).filter(b=>!b.learning&&b.text.trim()).map(b=>'  '.repeat(Math.min(b.depth,8))+b.text).join('\n');
  return notes?`Page: ${page.title}\nSection notes:\n${notes}`.slice(0,6000):'';
}
