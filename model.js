export const uid = () => crypto.randomUUID();
export const block = (text='',depth=0) => ({id:uid(),text,depth});
export function links(text) { return [...text.replace(/\{\{\[\[(?:TODO|DONE)\]\]\}\}/g,'').matchAll(/\[\[([^\]\n]+)\]\]/g)].map(m=>m[1]); }
export function dailyTitle(date = new Date()) {return date.toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});}
// Match calendar dates explicitly so ordinary page titles never become journals.
export function dailyPages(pages, today = new Date()) {
 const cutoff=new Date(today.getFullYear(),today.getMonth(),today.getDate(),12).getTime();
 return pages.map(page=>{
  const source=page.sourceFile?.match(/(?:^|\/)journals\/(\d{4})[_-](\d{2})[_-](\d{2})\.(?:md|org)$/i);
  const numeric=source||(page.daily&&page.title.match(/^(\d{4})[_-](\d{2})[_-](\d{2})$/));
  let date;
  if(numeric){date=new Date(+numeric[1],+numeric[2]-1,+numeric[3],12);if(date.getFullYear()!==+numeric[1]||date.getMonth()!==+numeric[2]-1||date.getDate()!==+numeric[3])return null;}
  else {date=new Date(page.title);if(!Number.isFinite(date.getTime())||dailyTitle(date)!==page.title)return null;date.setHours(12,0,0,0);}
  return {page,time:date.getTime()};
 }).filter(entry=>entry&&entry.time<=cutoff).sort((a,b)=>b.time-a.time).map(entry=>entry.page);
}
export function backlinks(pages,title) {return pages.flatMap(p=>p.blocks.filter(b=>links(b.text).includes(title)).map(b=>({page:p,block:b})));}
export function indent(blocks,index,direction) {
 const current=blocks[index]; if (!current) return;
 const depth=Math.max(0,Math.min(current.depth+direction,index ? blocks[index-1].depth+1 : 0));
 const delta=depth-current.depth, old=current.depth;
 current.depth=depth;
 for(let i=index+1;i<blocks.length && blocks[i].depth>old;i++) blocks[i].depth+=delta;
}
export function validData(data) {return data?.version===1 && Array.isArray(data.pages) && data.pages.length>0 && data.pages.every(p=>typeof p.id==='string'&&typeof p.title==='string'&&p.title.trim()&&Array.isArray(p.blocks)&&p.blocks.every(b=>typeof b.id==='string'&&typeof b.text==='string'&&Number.isInteger(b.depth)&&b.depth>=0&&b.depth<100));}

export function pageIconName(page) {
 if(page.kind==='person'||page.title==='People')return 'person';
 if(page.article)return 'book';
 if(page.daily||/(?:^|\/)journals\//.test(page.sourceFile||''))return 'calendar';
 if(page.source?.type==='google-doc')return 'pages';
 return 'page';
}
