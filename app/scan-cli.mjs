import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './database.mjs';
import { scanLibrary } from './scanner.mjs';
import { Catalog } from './catalog.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=path.resolve(process.env.MUSIC_SOURCE || path.join(root,'src'));
const db=openDatabase(path.join(process.env.DATA_DIR || path.join(root,'data'),'library.sqlite'));
let last=-1;
try {
 const result=await scanLibrary({db,source,learned:new Catalog(db).learnedRules(),onProgress:s=>{
   if(Math.floor(s.processed/100)!==last || !s.running) {last=Math.floor(s.processed/100);process.stdout.write(`${s.processed}/${s.total} · nuevos/actualizados ${s.imported} · sin cambios ${s.unchanged} · errores ${s.errors}\n`);}
 }});
 console.log(JSON.stringify(result,null,2));
} catch(e) { console.error(e.message); process.exitCode=1; }
finally {db.close();}
