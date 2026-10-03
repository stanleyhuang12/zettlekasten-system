import {uid,pageIconName} from './model.js';

const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function shortcutSettings(data){
  if(!data.shortcuts||typeof data.shortcuts!=='object'||Array.isArray(data.shortcuts)){
    data.shortcuts={collapsed:false,pageIds:[],areas:[]};
  }
  const settings=data.shortcuts;
  const pageIds=new Set(data.pages.map(p=>p.id));
  const clean=ids=>[...new Set(Array.isArray(ids)?ids.filter(id=>pageIds.has(id)):[])];
  settings.pageIds=clean(settings.pageIds);
  settings.areas=(Array.isArray(settings.areas)?settings.areas:[]).filter(a=>a&&typeof a.id==='string'&&typeof a.name==='string').map(a=>({...a,pageIds:clean(a.pageIds)}));
  return settings;
}

export function shortcutsHTML(data,current,view,icon){
  const settings=shortcutSettings(data);
  const pages=ids=>ids.map(id=>{const p=data.pages.find(p=>p.id===id);return `<button data-open="${esc(id)}" class="${current===id&&view==='page'?'selected':''}" title="${esc(p.title)}"><span>${icon(pageIconName(p))}</span><span class="shortcut-title">${esc(p.title)}</span></button>`;}).join('');
  return `<section class="shortcut-section" aria-label="Shortcuts"><div class="sidebar-heading"><button data-shortcut-toggle aria-label="Shortcuts" aria-expanded="${!settings.collapsed}" aria-controls="shortcut-content"><span>${settings.collapsed?'›':'⌄'}</span> Shortcuts</button><button data-shortcut-new title="New area" aria-label="New shortcut area">+</button></div><div id="shortcut-content" ${settings.collapsed?'hidden':''}><div class="shortcuts">${pages(settings.pageIds)}</div>${settings.areas.map((area,index)=>`<div class="shortcut-area"><div class="shortcut-area-heading"><button data-shortcut-area="${esc(area.id)}" aria-expanded="${!area.collapsed}" aria-controls="shortcut-area-${index}"><span>${area.collapsed?'›':'⌄'}</span><span class="shortcut-title">${esc(area.name)}</span><small>${area.pageIds.length}</small></button><button data-shortcut-edit="${esc(area.id)}" aria-label="Edit ${esc(area.name)} area" title="Edit area">⋯</button></div><div class="shortcuts" id="shortcut-area-${index}" ${area.collapsed?'hidden':''}>${pages(area.pageIds)}</div></div>`).join('')}</div><div class="shortcut-editor-host"></div></section>`;
}

export function bindShortcuts(root,{getData,checkpoint,save,render}){
  const section=root.querySelector('.shortcut-section');
  const update=change=>{checkpoint();change(shortcutSettings(getData()));save();render();};
  const focus=selector=>root.querySelector(selector)?.focus();
  section.querySelector('[data-shortcut-toggle]').onclick=()=>{update(s=>{s.collapsed=!s.collapsed;});focus('[data-shortcut-toggle]');};
  section.querySelectorAll('[data-shortcut-area]').forEach(button=>button.onclick=()=>{const id=button.dataset.shortcutArea;update(s=>{const area=s.areas.find(a=>a.id===id);area.collapsed=!area.collapsed;});[...root.querySelectorAll('[data-shortcut-area]')].find(b=>b.dataset.shortcutArea===id)?.focus();});
  function edit(id){
    const data=getData(),settings=shortcutSettings(data),isNew=id===null;
    const area=isNew?{name:'',pageIds:[]}:id?settings.areas.find(a=>a.id===id):{pageIds:settings.pageIds};
    const host=section.querySelector('.shortcut-editor-host');
    host.innerHTML=`<form class="shortcut-editor" aria-label="${isNew?'New area':'Edit area'}"><label>Area name<input name="areaName" aria-label="Area name" maxlength="80" required value="${esc(area.name)}" placeholder="e.g. Work, Personal"></label><div class="shortcut-form-actions"><button type="submit">Save</button><button type="button" data-cancel>Cancel</button>${id?'<button type="button" data-delete>Delete area</button>':''}</div></form>`;
    const form=host.querySelector('form');
    form.querySelector('input')?.focus();
    const close=()=>{host.replaceChildren();focus('[data-shortcut-new]');};
    form.querySelector('[data-cancel]').onclick=close;
    form.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}};
    form.onsubmit=e=>{
      e.preventDefault();const fields=new FormData(form),name=String(fields.get('areaName')||'').trim();
      if((isNew||id)&&!name){const input=form.elements.areaName;input.setCustomValidity('Enter an area name.');input.reportValidity();input.oninput=()=>input.setCustomValidity('');return;}
      const pageIds=area.pageIds;
      update(s=>{if(isNew)s.areas.push({id:uid(),name,pageIds,collapsed:false});else if(id)Object.assign(s.areas.find(a=>a.id===id),{name,pageIds});else s.pageIds=pageIds;s.collapsed=false;});
      focus('[data-shortcut-new]');
    };
    form.querySelector('[data-delete]')?.addEventListener('click',()=>{
      update(s=>{s.pageIds=[...new Set([...s.pageIds,...area.pageIds])];s.areas=s.areas.filter(a=>a.id!==id);});focus('[data-shortcut-new]');
    });
  }
  section.querySelector('[data-shortcut-new]').onclick=()=>edit(null);
  section.querySelectorAll('[data-shortcut-edit]').forEach(button=>button.onclick=()=>edit(button.dataset.shortcutEdit));
}


export function pinButtonHTML(data,page,{search=false}={}){
  const s=shortcutSettings(data),pinned=s.pageIds.includes(page.id)||s.areas.some(a=>a.pageIds.includes(page.id));
  return `<button class="page-pin ${search?'search-pin':''} ${pinned?'is-pinned':''}" data-pin-page="${esc(page.id)}" aria-label="Pin ${esc(page.title)} to area" title="Pin to area" aria-haspopup="dialog"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 3 8 0-1 6 3 4v2H6v-2l3-4zM12 15v7"/></svg>${search?'':`<span>${pinned?'Pinned':'Pin'}</span>`}</button>`;
}

export function pageOptionsHTML(page,compact=false){
  const menuId=`page-options-${compact?'side':'main'}-${esc(page.id)}`;
  return `<div class="page-options"><button class="page-options-trigger" data-page-options="${esc(page.id)}" popovertarget="${menuId}" aria-label="Options for ${esc(page.title)}" aria-haspopup="menu" title="Page options">⋯</button><div class="page-options-menu" id="${menuId}" popover role="menu" aria-label="Page options"><button role="menuitem" data-pin-page="${esc(page.id)}" autofocus>Pin to area…</button>${compact?'':`<button role="menuitem" data-open-panel="${esc(page.id)}">Open in side panel</button>`}</div></div>`;
}

export function bindPageOptions(root){
  root.querySelectorAll('.page-options-menu').forEach(menu=>{
    menu.addEventListener('beforetoggle',event=>{
      if(event.newState!=='open')return;
      const rect=menu.previousElementSibling.getBoundingClientRect();
      menu.style.left=Math.max(8,Math.min(rect.right-180,window.innerWidth-188))+'px';
      menu.style.top=Math.max(8,Math.min(rect.bottom+6,window.innerHeight-64))+'px';
    });
  });
}

export function openPinPicker(pageId,{getData,checkpoint,save,render}){
  const sourceOptions=[...document.querySelectorAll('.page-options-menu:popover-open')][0]?.previousElementSibling;
  document.querySelectorAll('.page-options-menu:popover-open').forEach(menu=>menu.hidePopover());
  document.querySelector('.pin-picker')?.close();
  const data=getData(),page=data.pages.find(p=>p.id===pageId);
  if(!page)return;
  const s=shortcutSettings(data),dialog=document.createElement('dialog');
  dialog.className='pin-picker';dialog.setAttribute('aria-labelledby','pin-picker-title');
  const destinations=[{id:'',name:'Shortcuts',pageIds:s.pageIds},...s.areas];
  dialog.innerHTML=`<div class="pin-picker-heading"><h2 id="pin-picker-title">Pin to area</h2><button data-close aria-label="Close pin menu">×</button></div><p class="pin-page-title">${esc(page.title)}</p><div class="pin-destinations">${destinations.map(a=>{const pinned=a.pageIds.includes(pageId);return `<button data-destination="${esc(a.id)}" aria-label="${pinned?'Unpin from':'Pin to'} ${esc(a.name)}"><span>${esc(a.name)}</span><span>${pinned?'✓':'+'}</span></button>`;}).join('')}</div><form><label for="pin-new-area">New area</label><div><input id="pin-new-area" name="name" placeholder="Area name" maxlength="80" required><button type="submit">Create & pin</button></div></form>`;
  document.body.append(dialog);
  const searchInput=document.querySelector('#query'),wasSearch=!!searchInput;
  const restore=()=>{if(wasSearch)document.querySelector('#query')?.focus();else if(sourceOptions?.isConnected)sourceOptions.focus();else [...document.querySelectorAll('[data-page-options]')].find(b=>b.dataset.pageOptions===pageId)?.focus();};
  dialog.onclose=()=>{dialog.remove();restore();};
  dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
  dialog.onkeydown=e=>e.stopPropagation();
  const commit=change=>{checkpoint();change(shortcutSettings(getData()));save();dialog.close();render();restore();};
  dialog.querySelectorAll('[data-destination]').forEach(button=>button.onclick=()=>commit(settings=>{
    const area=button.dataset.destination?settings.areas.find(a=>a.id===button.dataset.destination):settings;
    if(area.pageIds.includes(pageId))area.pageIds=area.pageIds.filter(id=>id!==pageId);
    else{area.pageIds.push(pageId);area.collapsed=false;settings.collapsed=false;}
  }));
  const form=dialog.querySelector('form');
  form.onsubmit=e=>{e.preventDefault();const name=form.elements.name.value.trim();if(!name){form.elements.name.setCustomValidity('Enter an area name.');form.elements.name.reportValidity();return;}commit(settings=>{settings.areas.push({id:uid(),name,pageIds:[pageId],collapsed:false});settings.collapsed=false;});};
  form.elements.name.oninput=()=>form.elements.name.setCustomValidity('');
  dialog.showModal();
}
