import {mkdir,writeFile,readFile} from 'node:fs/promises';
import path from 'node:path';

const types={'image/png':'png','image/jpeg':'jpg','image/gif':'gif','image/webp':'webp'};
export function imageHandler(directory){
 return async(req,res,pathname)=>{
  const match=/^\/api\/images\/([a-f0-9]{32})\.(png|jpg|gif|webp)$/.exec(pathname);
  const reply=(status,body,type='application/json')=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(body);};
  if(pathname==='/api/images'&&req.method==='POST'){
   if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host||'')||req.headers['x-athens-image']!=='1'||(req.headers.origin&&req.headers.origin!==`http://${req.headers.host}`)){reply(403,JSON.stringify({error:'Forbidden'}));return true;}
   const ext=types[req.headers['content-type']];if(!ext){reply(415,JSON.stringify({error:'Unsupported image type'}));return true;}
   try{const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>10*1024*1024){reply(413,JSON.stringify({error:'Image is too large'}));return true;}chunks.push(chunk);}if(!size){reply(400,JSON.stringify({error:'Empty image'}));return true;}const id=crypto.randomUUID().replaceAll('-',''),name=`${id}.${ext}`;await mkdir(directory,{recursive:true});await writeFile(path.join(directory,name),Buffer.concat(chunks),{flag:'wx',mode:0o600});reply(200,JSON.stringify({url:`/api/images/${name}`}));}catch{reply(500,JSON.stringify({error:'Image could not be saved'}));}
   return true;
  }
  if(!match)return false;
  if(req.method!=='GET'){reply(405,'');return true;}
  try{const body=await readFile(path.join(directory,path.basename(pathname))),mime={png:'image/png',jpg:'image/jpeg',gif:'image/gif',webp:'image/webp'}[match[2]];reply(200,body,mime);}catch{reply(404,'');}
  return true;
 };
}
