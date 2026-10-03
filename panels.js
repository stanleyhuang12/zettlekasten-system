// Layout is independent of note content and editor state. A page appears once,
// inside a stable column whose width survives stacking and rearrangement.
export class PanelLayout {
  columns=[];
  sequence=0;
  get pages(){return this.columns.flatMap(column=>column.pages);}
  columnFor(page){return this.columns.find(column=>column.pages.includes(page));}
  open(page,columnId){
    if(this.columnFor(page))return;
    let column=this.columns.find(c=>c.id===columnId)||this.columns[0];
    if(!column){column={id:`column-${++this.sequence}`,pages:[]};this.columns.push(column);}
    column.pages.unshift(page);
  }
  remove(page){for(const column of this.columns)column.pages=column.pages.filter(id=>id!==page);this.columns=this.columns.filter(c=>c.pages.length);}
  prune(ids){for(const page of this.pages)if(!ids.has(page))this.remove(page);}
  move(page,{columnId,before=null,newColumn=false,edge='right'}={}){
    const source=this.columnFor(page),target=this.columns.find(c=>c.id===columnId);
    if(!source||!target||before===page)return;
    if(newColumn&&source===target&&source.pages.length===1)return;
    // Insert before removing an empty source so the target position stays valid.
    let destination=target;
    if(newColumn){destination={id:`column-${++this.sequence}`,pages:[]};this.columns.splice(this.columns.indexOf(target)+(edge==='right'?1:0),0,destination);}
    source.pages=source.pages.filter(id=>id!==page);
    const index=before?destination.pages.indexOf(before):-1;
    destination.pages.splice(index<0?destination.pages.length:index,0,page);
    this.columns=this.columns.filter(c=>c.pages.length);
  }
  clear(){this.columns=[];}
}
