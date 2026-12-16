import {block,uid} from './model.js';
export const DRIVE_SCOPE='https://www.googleapis.com/auth/drive.readonly';
export function documentPage(doc,existing=[]){
  if(!doc.documentId)throw Error('Google returned a document without an ID.');
  const blocks=[];
  function content(elements,base=0){
    const headings=[];
    for(const item of elements||[]){
      if(item.paragraph){
        const p=item.paragraph;
        const text=(p.elements||[]).map(e=>{
          if(e.inlineObjectElement)return '[Image — see original document]';
          const run=e.textRun;if(!run)return '';
          const url=run.textStyle?.link?.url;
          return run.content+(url&&url!==run.content.trim()?` (${url})`:'');
        }).join('').trim();
        if(!text)continue;
        const level=Number(p.paragraphStyle?.namedStyleType?.match(/^HEADING_(\d)$/)?.[1]);
        if(level){while(headings.length&&headings.at(-1)>=level)headings.pop();blocks.push(block(text,Math.min(98,base+headings.length)));headings.push(level);}
        else blocks.push(block(text,Math.min(98,base+headings.length+(p.bullet?.nestingLevel||0))));
      }else if(item.table){
        const depth=Math.min(95,base+headings.length);blocks.push(block('Table',depth));
        for(const [i,row] of (item.table.tableRows||[]).entries()){
          blocks.push(block(`Row ${i+1}`,depth+1));
          for(const [j,cell] of (row.tableCells||[]).entries()){blocks.push(block(`Column ${j+1}`,depth+2));content(cell.content,depth+3);}
        }
      }else if(item.tableOfContents)content(item.tableOfContents.content,base);
    }
  }
  function tabs(items,depth=0){for(const tab of items||[]){blocks.push(block(tab.tabProperties?.title||'Tab',Math.min(98,depth)));content(tab.documentTab?.body?.content,depth+1);tabs(tab.childTabs,depth+1);}}
  if(doc.tabs?.length)tabs(doc.tabs);else content(doc.body?.content);
  if(!blocks.length)blocks.push(block(''));
  // Normalize skipped heading/list levels to the outliner's contiguous depth invariant.
  blocks.forEach((b,i)=>{b.depth=Math.min(b.depth,i?blocks[i-1].depth+1:0);});
  const original=doc.title?.trim()||'Untitled Google Doc';let title=original,n=2;
  while(existing.some(p=>p.title===title))title=`${original} (Google Docs ${n++})`;
  return {id:uid(),title,blocks,source:{type:'google-doc',id:doc.documentId,url:`https://docs.google.com/document/d/${encodeURIComponent(doc.documentId)}/edit`,importedAt:new Date().toISOString()}};
}
export function createDriveClient(fetcher=fetch){
  let token=null,expires=0;
  async function request(url){
    if(!token||Date.now()>=expires){token=null;throw Error('Google session expired. Connect again to continue.');}
    let response;try{response=await fetcher(url,{headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(30000)});}catch{throw Error('Could not reach Google. Check your connection and try again.');}
    if(response.status===401){token=null;throw Error('Google session expired. Connect again to continue.');}
    if(!response.ok)throw Error(({403:'Google denied access. Check Drive and Docs APIs are enabled, account permissions, and MIT administrator restrictions.',404:'This document is no longer available.',429:'Google is rate limiting requests. Wait a moment and try again.'})[response.status]||`Google request failed (${response.status}). Try again.`);
    return response.json();
  }
  return {
    get connected(){return !!token&&Date.now()<expires;},
    authorize(response){if(!response.access_token||!response.scope?.split(' ').includes(DRIVE_SCOPE))throw Error('Read-only Google Drive access was not granted. Please connect again and allow it.');token=response.access_token;expires=Date.now()+Number(response.expires_in||3600)*1000-30000;},
    disconnect(){token=null;expires=0;},
    profile:()=>request('https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)'),
    list(query='',pageToken=''){
      const escaped=query.replace(/\\/g,'\\\\').replace(/'/g,"\\'");
      const params=new URLSearchParams({q:`trashed = false and mimeType = 'application/vnd.google-apps.document'${query?` and name contains '${escaped}'`:''}`,fields:'nextPageToken,files(id,name,modifiedTime)',pageSize:'100',orderBy:'modifiedTime desc',includeItemsFromAllDrives:'true',supportsAllDrives:'true',...(pageToken?{pageToken}:{})});
      return request('https://www.googleapis.com/drive/v3/files?'+params);
    },
    document:id=>request('https://docs.googleapis.com/v1/documents/'+encodeURIComponent(id)+'?includeTabsContent=true')
  };
}
let scriptPromise;
export function loadGoogle(){
  if(globalThis.google?.accounts?.oauth2)return Promise.resolve();
  if(!scriptPromise)scriptPromise=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;
    const timer=setTimeout(()=>{script.remove();scriptPromise=null;reject(Error('Google sign-in timed out. Reopen this dialog to retry.'));},20000);
    script.onload=()=>{clearTimeout(timer);resolve();};script.onerror=()=>{clearTimeout(timer);script.remove();scriptPromise=null;reject(Error('Could not load Google sign-in. Check your connection and reopen this dialog.'));};document.head.append(script);
  });
  return scriptPromise;
}
const client=createDriveClient();let account='';
export function openGoogleDrive(getData,commit){
  if(document.querySelector('.drive-dialog'))return;
  const previous=document.activeElement;previous?.blur();
  const dialog=document.createElement('dialog');dialog.className='drive-dialog';dialog.setAttribute('aria-labelledby','drive-title');
  dialog.innerHTML=`<div class="drive-heading"><h2 id="drive-title">Google Drive</h2><button id="drive-close" aria-label="Close Google Drive">×</button></div>
  <p class="drive-help">Bring Google Docs into Athens as editable pages. Imports are snapshots; your original documents stay in Google Drive.</p>
  <section id="drive-auth"><details id="drive-setup"><summary>One-time Google setup</summary><ol><li>Open <a href="https://console.cloud.google.com/apis/dashboard" target="_blank" rel="noopener noreferrer">Google Cloud Console ↗</a> and select or create a project.</li><li>Enable <strong>Google Drive API</strong> and <strong>Google Docs API</strong>.</li><li>In Google Auth Platform, configure the consent screen. For an External app in Testing, add <strong>stanleyh@media.mit.edu</strong> as a test user. Add the <code>https://www.googleapis.com/auth/drive.readonly</code> scope.</li><li>Create an OAuth client of type <strong>Web application</strong>. Add <code>http://localhost</code> and <code id="drive-origin"></code> to Authorized JavaScript origins.</li><li>Paste its client ID below. No client secret is needed.</li></ol></details>
  <label class="drive-label">Google OAuth client ID<input id="drive-client" placeholder="…apps.googleusercontent.com" autocomplete="off" spellcheck="false"></label>
  <p class="drive-help">Athens requests read-only access to browse your Drive and import selected Docs. The access token stays in memory until you disconnect or reload.</p>
  <button id="drive-connect" class="drive-primary" disabled>Loading Google sign-in…</button></section>
  <section id="drive-browser" hidden><div class="drive-account"><span id="drive-account"></span><button id="drive-disconnect">Disconnect</button></div><form id="drive-search"><input id="drive-query" aria-label="Search Google Docs by title" placeholder="Search document titles…"><button type="submit">Search</button></form><p class="drive-help">Headings, lists, tab text, and table text become blocks. Images and rich formatting stay in the original.</p><div class="drive-selection"><button id="drive-select">Select all shown</button><span id="drive-count">0 selected</span></div><div id="drive-files"></div><button id="drive-more" hidden>Load more</button><div class="drive-actions"><button id="drive-import" class="drive-primary" disabled>Import selected</button></div></section><p id="drive-status" role="status" aria-live="polite"></p>`;
  document.body.append(dialog);dialog.showModal();
  const el=id=>dialog.querySelector('#drive-'+id);el('origin').textContent=location.origin;
  let pending=false,ready=false,files=[],next='',query='',selected=new Set();
  try{el('client').value=localStorage.getItem('athens.google.clientId')||'';}catch{}
  el('setup').open=!el('client').value;
  function status(message){el('status').textContent=message;}
  function close(){if(pending)return;dialog.close();dialog.remove();previous?.focus();}
  el('close').onclick=close;dialog.oncancel=e=>{e.preventDefault();close();};
  dialog.onkeydown=e=>e.stopPropagation();
  function busy(value){pending=value;dialog.querySelectorAll('button,input').forEach(b=>b.disabled=value);if(!value){el('connect').disabled=!ready;el('import').disabled=!selected.size;}}
  function show(){el('auth').hidden=client.connected;el('browser').hidden=!client.connected;el('account').textContent=account;}
  function draw(){
    const imported=new Set(getData().pages.filter(p=>p.source?.type==='google-doc').map(p=>p.source.id));
    const list=el('files');list.replaceChildren();
    for(const file of files){const label=document.createElement('label');label.className='drive-file';const check=document.createElement('input');check.type='checkbox';check.disabled=imported.has(file.id);check.checked=selected.has(file.id);check.onchange=()=>{if(check.checked)selected.add(file.id);else selected.delete(file.id);count();};const text=document.createElement('span');text.textContent=file.name;const sub=document.createElement('small');sub.textContent=imported.has(file.id)?'Already imported':file.modifiedTime?`Modified ${new Date(file.modifiedTime).toLocaleDateString()}`:'';text.append(sub);label.append(check,text);list.append(label);}
    if(!files.length)list.textContent='No Google Docs found.';
    el('more').hidden=!next;count();
  }
  function count(){el('count').textContent=`${selected.size} selected`;el('import').disabled=pending||!selected.size;}
  async function list(more=false){if(!more){files=[];next='';selected.clear();}busy(true);status('Loading documents…');try{const result=await client.list(query,more?next:'');files=more?[...files,...(result.files||[])]:result.files||[];next=result.nextPageToken||'';if(!more)selected.clear();draw();status('Choose the documents to import.');}catch(error){status(error.message);}finally{busy(false);draw();show();}}
  el('search').onsubmit=e=>{e.preventDefault();if(pending)return;query=el('query').value.trim();list();};
  el('more').onclick=()=>list(true);
  el('select').onclick=()=>{const available=files.filter(f=>!getData().pages.some(p=>p.source?.type==='google-doc'&&p.source.id===f.id));const all=available.every(f=>selected.has(f.id));for(const file of available){if(all)selected.delete(file.id);else selected.add(file.id);}draw();};
  el('disconnect').onclick=()=>{client.disconnect();account='';files=[];selected.clear();show();status('Disconnected from Athens. Imported notes remain. Google access can also be removed in your Google Account permissions.');el('connect').focus();};
  el('connect').onclick=()=>{
    const clientId=el('client').value.trim();
    if(!/^[\w-]+\.apps\.googleusercontent\.com$/.test(clientId)){status('Paste a valid Google OAuth client ID from the setup above.');el('setup').open=true;el('client').focus();return;}
    busy(true);status('Choose your Google account in the sign-in window…');
    try{globalThis.google.accounts.oauth2.initTokenClient({client_id:clientId,scope:DRIVE_SCOPE,include_granted_scopes:false,hint:'stanleyh@media.mit.edu',error_callback:()=>{busy(false);status('Google sign-in was closed or blocked. Allow popups and try again.');},callback:async response=>{
      try{if(response.error)throw Error('Google sign-in was not completed: '+response.error);client.authorize(response);const profile=await client.profile();account=profile.user?.emailAddress||profile.user?.displayName||'Connected Google account';try{localStorage.setItem('athens.google.clientId',clientId);}catch{}show();await list();}
      catch(error){client.disconnect();show();status(error.message);}finally{busy(false);draw();}
    }}).requestAccessToken({prompt:'select_account'});}catch(error){busy(false);status(error.message);}
  };
  el('import').onclick=async()=>{
    busy(true);const failures=[];let imported=0;
    for(const file of files.filter(f=>selected.has(f.id))){
      status(`Importing ${file.name}…`);
      try{if(getData().pages.some(p=>p.source?.type==='google-doc'&&p.source.id===file.id)){selected.delete(file.id);continue;}const doc=await client.document(file.id);commit(documentPage(doc,getData().pages));imported++;selected.delete(file.id);}
      catch(error){failures.push(`${file.name}: ${error.message}`);if(!client.connected)break;}
    }
    busy(false);draw();show();status(`${imported} document${imported===1?'':'s'} imported.${failures.length?' Could not import: '+failures.join(' • '):' Your pages are ready in Athens.'}`);
  };
  show();
  loadGoogle().then(()=>{if(!dialog.isConnected)return;ready=true;el('connect').textContent='Connect Google Drive';el('connect').disabled=pending;}).catch(error=>{if(dialog.isConnected)status(error.message);});
  if(client.connected)list();else el('client').focus();
}
