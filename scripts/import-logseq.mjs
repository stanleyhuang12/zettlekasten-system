import {readdir,readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {parseLogseq} from '../logseq.js';
const roots=process.argv.slice(2);if(!roots.length)throw Error('Pass one or more Logseq graph directories.');
const pages=[],assets=[];await mkdir('.local/logseq-assets',{recursive:true});
for(const root of roots){
 const replacements=new Map();
 try{for(const name of await readdir(path.join(root,'assets'))){const source=path.join(root,'assets',name);const id=createHash('sha256').update(root+name).digest('hex').slice(0,16)+path.extname(name);await copyFile(source,path.join('.local/logseq-assets',id));replacements.set('../assets/'+name,'/api/logseq-assets/'+id);assets.push({name,id});}}catch(e){if(e.code!=='ENOENT')throw e;}
 for(const dir of ['pages','journals']){let names;try{names=await readdir(path.join(root,dir));}catch(e){if(e.code==='ENOENT')continue;throw e;}for(const name of names.sort()){if(!/\.(md|org)$/i.test(name))continue;const original=await readFile(path.join(root,dir,name),'utf8');let content=original;for(const [from,to] of replacements)content=content.split(from).join(to);const page=parseLogseq(content,dir+'/'+name);page.sourceId=createHash('sha256').update(root+'/'+dir+'/'+name).digest('hex');page.sourceFile=dir+'/'+name;pages.push(page);}}
}
const bundle={version:1,pages,assets,createdAt:new Date().toISOString()};await writeFile('.local/logseq-import.json',JSON.stringify(bundle));console.log(JSON.stringify({pages:pages.length,blocks:pages.reduce((n,p)=>n+p.blocks.length,0),assets:assets.length,bytes:JSON.stringify(bundle).length}));
