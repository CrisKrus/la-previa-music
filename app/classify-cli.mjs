import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir,writeFile,rename } from 'node:fs/promises';
import { openDatabase } from './database.mjs';
import { Catalog } from './catalog.mjs';
import { enrichLibrary } from './enrichment.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=path.resolve(process.env.MUSIC_SOURCE||path.join(root,'src'));
const data=path.resolve(process.env.DATA_DIR||path.join(root,'data'));
const db=openDatabase(path.join(data,'library.sqlite'));
let last=-1;
try{
 await mkdir(path.join(data,'backups'),{recursive:true});
 const backup=path.join(data,'backups',new Date().toISOString().replace(/[:.]/g,'-')+'-before-classification.sqlite');
 db.prepare('VACUUM INTO ?').run(backup);console.log('Copia de seguridad:',backup);
 const report=await enrichLibrary({catalog:new Catalog(db),source,onProgress:s=>{
  if(Math.floor(s.processed/100)!==last||!s.running){last=Math.floor(s.processed/100);console.log(`${s.processed}/${s.total} · guardadas ${s.updated} · audio ${s.analyzed} · caché ${s.cached} · verificadas conservadas ${s.verifiedSkipped}`);}
 }});
 const file=path.join(data,'classification-report.json');await writeFile(file+'.tmp',JSON.stringify(report,null,2));await rename(file+'.tmp',file);
 console.log(JSON.stringify(report,null,2));
}catch(e){console.error(e.message);process.exitCode=1;}finally{db.close();}
