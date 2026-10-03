// Rebuild a standard Athens backup from a local clone of the notes repository.
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {validData} from '../model.js';
const [repo,out]=process.argv.slice(2);
if(!repo||!out)throw Error('Usage: node scripts/restore-github.mjs /path/to/personal-digital-notes /path/to/backup.json');
const root=path.resolve(repo),manifest=JSON.parse(await readFile(path.join(root,'athens/notes/index.json'),'utf8'));
if(manifest.format!=='athens-notes-v1'||!Array.isArray(manifest.pages))throw Error('Invalid Athens notes index');
const pages=[];
for(const entry of manifest.pages){
 const expected='athens/notes/pages/'+createHash('sha256').update(entry.id).digest('hex')+'.json';
 if(entry.path!==expected)throw Error('Invalid note path');
 const content=await readFile(path.join(root,entry.path));
 if(createHash('sha256').update(content).digest('hex')!==entry.hash)throw Error('Note checksum mismatch: '+entry.title);
 const page=JSON.parse(content);if(page.id!==entry.id)throw Error('Note ID mismatch');pages.push(page);
}
const data={version:1,pages};if(!validData(data))throw Error('Invalid or empty notes backup');
await writeFile(path.resolve(out),JSON.stringify(data,null,2)+'\n',{flag:'wx'});
console.log(`Restorable backup written to ${path.resolve(out)} (${pages.length} pages)`);
