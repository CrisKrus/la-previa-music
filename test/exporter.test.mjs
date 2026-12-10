import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { copyFile, mkdir, writeFile, readFile, readdir, symlink, stat, appendFile, utimes, rm } from 'node:fs/promises';
import { Exporter, safeName } from '../app/exporter.mjs';
import { inspectExportSource, sourceFailure } from '../app/export-validation.mjs';
import { scanLibrary, hashFile } from '../app/scanner.mjs';
import { workspace } from './helpers.mjs';
async function setup(t){const w=await workspace(t);await scanLibrary(w);const event=w.catalog.saveEvent({name:'Fiesta / prueba',date:'2026-12-31'});const list=w.catalog.savePlaylist({name:'Electrónica',date:'2026-12-30',event_id:event.id,intent:'Electrónica'});w.catalog.addToPlaylist(list.id,w.catalog.allTracks().map(t=>t.id));return {...w,event,list,exporter:new Exporter(w.catalog,w.source)};}
test('cancela antes de iniciar durante la revalidación y rechaza cancelaciones después de terminar',async t=>{
 const w=await setup(t),plan=await w.exporter.preview({scope:'playlist',id:w.list.id,destination:w.destination});
 const revalidate=w.exporter.preview.bind(w.exporter);let release;const gate=new Promise(resolve=>release=resolve);w.exporter.preview=async input=>{await gate;return revalidate(input);};
 const starting=w.exporter.execute(plan.token);assert.equal(w.exporter.starting,true);
 assert.equal(w.exporter.cancel().accepted,true);release();const started=await starting;
 assert.equal(started.status,'cancelled');assert.equal(started.copied,0);assert.equal(w.exporter.job.running,false);
 const fresh=await revalidate({scope:'playlist',id:w.list.id,destination:w.destination});await w.exporter.execute(fresh.token);await w.exporter.pending;
 const after=w.exporter.cancel();assert.equal(after.accepted,false);assert.equal(w.exporter.job.status,'completed');
});

test('cancela en un límite seguro tras completar el archivo actual y no genera auxiliares de éxito',async t=>{
 const w=await setup(t);let entered,release;const copying=new Promise(resolve=>entered=resolve),gate=new Promise(resolve=>release=resolve);
 w.exporter=new Exporter(w.catalog,w.source,{copyFile:async(source,target,flags)=>{entered();await gate;return copyFile(source,target,flags);}});
 const plan=await w.exporter.preview({scope:'playlist',id:w.list.id,destination:w.destination});await w.exporter.execute(plan.token);await copying;
 assert.equal(w.exporter.cancel().accepted,true);assert.equal(w.exporter.cancel().accepted,true);release();await w.exporter.pending;
 assert.equal(w.exporter.job.status,'cancelled',JSON.stringify(w.exporter.job));assert.equal(w.exporter.job.copied,1);assert.equal(w.exporter.job.errors.length,0);
 assert.ok(await readFile(path.join(w.destination,plan.files[0].relative)));
 await assert.rejects(readFile(path.join(w.destination,plan.files[1].relative)),{code:'ENOENT'});
 await assert.rejects(readFile(path.join(w.destination,plan.root,'La Previa.m3u8')),{code:'ENOENT'});
 const entries=await readdir(path.join(w.destination,plan.root));assert.ok(!entries.some(name=>name.startsWith('la-previa-')&&name.endsWith('.json')));
});

test('reanuda tras reiniciar solo archivos completos cuya huella coincide con el progreso',async t=>{
 const w=await setup(t);let entered,release;const copying=new Promise(resolve=>entered=resolve),gate=new Promise(resolve=>release=resolve);
 const interrupted=new Exporter(w.catalog,w.source,{copyFile:async(source,target,flags)=>{entered();await gate;return copyFile(source,target,flags);}});
 const first=await interrupted.preview({scope:'playlist',id:w.list.id,destination:w.destination});await interrupted.execute(first.token);await copying;interrupted.cancel();release();await interrupted.pending;
 const resumed=new Exporter(w.catalog,w.source);const damaged=path.join(w.destination,first.files[0].relative);await writeFile(damaged,'alterado');
 const blocked=await resumed.preview({scope:'playlist',id:w.list.id,destination:w.destination});assert.equal(blocked.resumable,false);assert.equal(blocked.canExport,false);assert.ok(blocked.conflicts.includes(first.files[0].relative));
 await copyFile(path.join(w.source,'tema-1.mp3'),damaged);const preview=await resumed.preview({scope:'playlist',id:w.list.id,destination:w.destination});
 assert.equal(preview.resumable,true);assert.equal(preview.completed.length,1);assert.equal(preview.canExport,true);
 await resumed.execute(preview.token);await resumed.pending;assert.equal(resumed.job.status,'completed');assert.equal(resumed.job.copied,2);
 const tamper=new Exporter(w.catalog,w.source);const after=await tamper.preview({scope:'playlist',id:w.list.id,destination:w.destination});assert.equal(after.resumable,false);assert.equal(after.canExport,false);assert.ok(after.conflicts.length>=2);
});

test('una desconexión concurrente con la cancelación conserva el parcial y no empieza otra canción',async t=>{
 const w=await setup(t);let entered,release;const copying=new Promise(resolve=>entered=resolve),gate=new Promise(resolve=>release=resolve);let calls=0;
 w.exporter=new Exporter(w.catalog,w.source,{copyFile:async(_source,target)=>{calls++;entered();await gate;await writeFile(target,'parcial');throw Object.assign(new Error('un detalle que no debe mostrarse'),{code:'EIO'});}});
 const plan=await w.exporter.preview({scope:'playlist',id:w.list.id,destination:w.destination});await w.exporter.execute(plan.token);await copying;assert.equal(w.exporter.cancel().accepted,true);release();await w.exporter.pending;
 assert.equal(w.exporter.job.status,'failed');assert.equal(w.exporter.job.copied,0);assert.equal(calls,1);
 assert.equal(await readFile(path.join(w.destination,plan.files[0].relative),'utf8'),'parcial');
 assert.ok(w.exporter.job.errors[0].includes('archivo parcial'));assert.ok(!w.exporter.job.errors[0].includes('detalle que no debe mostrarse'));
});
test('vista previa no escribe; copia con fecha y orden, M3U8 y originales intactos',async t=>{
 const w=await setup(t);const before=await hashFile(path.join(w.source,'tema-1.mp3'));
 const p=await w.exporter.preview({scope:'event',id:w.event.id,destination:w.destination});assert.equal(p.canExport,true);assert.equal(p.files.length,2);assert.match(p.files[0].relative,/2026-12-31/);assert.match(p.files[0].relative,/2026-12-30/);assert.match(p.files[0].relative,/001 - /);assert.equal(p.files[0].source,undefined);
 await assert.rejects(stat(path.join(w.destination,p.root)));await w.exporter.execute(p.token);await w.exporter.pending;assert.equal(w.exporter.job.errors.length,0);assert.equal(w.exporter.job.copied,2);
 const first=p.files[0];assert.equal(await hashFile(path.join(w.destination,first.relative)),w.catalog.track(first.trackId).sha256);
 const m3u=await readFile(path.join(w.destination,path.dirname(first.relative),'La Previa.m3u8'),'utf8');assert.match(m3u,/#EXTM3U/);assert.ok(m3u.indexOf(path.basename(p.files[0].relative))<m3u.indexOf(path.basename(p.files[1].relative)));
 assert.equal(await hashFile(path.join(w.source,'tema-1.mp3')),before);
 const repeated=await w.exporter.preview({scope:'event',id:w.event.id,destination:w.destination});assert.equal(repeated.canExport,false);assert.ok(repeated.conflicts.length>=2);await assert.rejects(w.exporter.execute(repeated.token),/conflictos/);
});
test('rechaza destinos dentro de la fuente y enlaces simbólicos en las carpetas de salida',async t=>{
 const w=await setup(t);await assert.rejects(w.exporter.preview({scope:'playlist',id:w.list.id,destination:w.source}),/original/);
 const p=await w.exporter.preview({scope:'playlist',id:w.list.id,destination:w.destination});await symlink(w.source,path.join(w.destination,p.root));await assert.rejects(w.exporter.preview({scope:'playlist',id:w.list.id,destination:w.destination}),/simbólicos/);assert.equal(await hashFile(path.join(w.source,'tema-1.mp3')),w.catalog.allTracks()[0].sha256);
});
test('detecta cambios de selección o de archivo después de la vista previa',async t=>{
 const w=await setup(t);const p=await w.exporter.preview({scope:'playlist',id:w.list.id,destination:w.destination});w.catalog.setPlaylistTracks(w.list.id,w.catalog.playlist(w.list.id).tracks.map(t=>t.id).reverse());await assert.rejects(w.exporter.execute(p.token),/selección ha cambiado/);
 const p2=await w.exporter.preview({scope:'playlist',id:w.list.id,destination:w.destination});await appendFile(path.join(w.source,'tema-1.mp3'),'changed');await assert.rejects(w.exporter.execute(p2.token),/han cambiado/);
});
test('detecta M3U8 ya existente antes de copiar y evita exportaciones concurrentes',async t=>{
 const w=await setup(t);const p=await w.exporter.preview({scope:'playlist',id:w.list.id,destination:w.destination});await mkdir(path.join(w.destination,p.root));await writeFile(path.join(w.destination,p.root,'La Previa.m3u8'),'existing');
 const conflict=await w.exporter.preview({scope:'playlist',id:w.list.id,destination:w.destination});assert.equal(conflict.canExport,false);assert.ok(conflict.conflicts.some(x=>x.endsWith('.m3u8')));
 w.exporter.starting=true;await assert.rejects(w.exporter.execute(p.token),/en curso/);w.exporter.starting=false;
});
test('sanea nombres sin permitir traversal',()=>{assert.equal(safeName('../Noche / prueba\\a'),'-Noche - prueba-a');assert.equal(safeName('..'),'Sin nombre');});

test('nombres Unicode largos respetan el presupuesto de bytes del destino',()=>{const name=safeName('🎶漢字'.repeat(90));assert.ok(Buffer.byteLength(name)<=160);assert.ok(!name.includes('\uFFFD'));});


test('cambiar la fecha de la fiesta invalida la estructura de exportación revisada',async t=>{
 const w=await setup(t);const p=await w.exporter.preview({scope:'event',id:w.event.id,destination:w.destination});
 w.catalog.saveEvent({name:w.event.name,date:'2027-01-01'},w.event.id,true);
 await assert.rejects(w.exporter.execute(p.token),/han cambiado/);
});


test('una fecha distinta con bytes idénticos no bloquea ni modifica el catálogo',async t=>{
 const w=await setup(t),file=path.join(w.source,'tema-1.mp3');
 const before=w.db.prepare('SELECT mtime,sha256 FROM tracks WHERE path=?').get('tema-1.mp3');
 const changed=new Date('2024-01-02T03:04:05Z');await utimes(file,changed,changed);
 assert.notEqual((await stat(file)).mtimeMs,before.mtime);
 const p=await w.exporter.preview({scope:'playlist',id:w.list.id,destination:w.destination});assert.equal(p.canExport,true);assert.deepEqual(p.sourceIssues,[]);
 assert.deepEqual(w.db.prepare('SELECT mtime,sha256 FROM tracks WHERE path=?').get('tema-1.mp3'),before);
 await w.exporter.execute(p.token);await w.exporter.pending;assert.deepEqual(w.exporter.job.errors,[]);
 assert.equal(await hashFile(file),before.sha256);
});
test('cambio de contenido de igual tamaño o fecha no verificable bloquean',async t=>{
 const w=await setup(t),file=path.join(w.source,'tema-1.mp3');const bytes=await readFile(file);bytes[bytes.length-1]^=1;await writeFile(file,bytes);await utimes(file,new Date(),new Date('2024-01-01'));
 let p=await w.exporter.preview({scope:'playlist',id:w.list.id,destination:w.destination});assert.equal(p.canExport,false);assert.equal(p.sourceIssues[0].reason,'content_changed');
 w.db.prepare('UPDATE tracks SET sha256=NULL WHERE path=?').run('tema-1.mp3');
 p=await w.exporter.preview({scope:'playlist',id:w.list.id,destination:w.destination});assert.equal(p.sourceIssues[0].reason,'timestamp_unverified');
 await assert.rejects(w.exporter.execute(p.token),/conflictos/);
});
test('ausente, análisis fallido y marca de ausencia tienen motivos diferentes',async t=>{
 const w=await setup(t);await rm(path.join(w.source,'tema-1.mp3'));w.db.prepare('UPDATE tracks SET error=? WHERE path=?').run('detalle privado','tema-2.mp3');
 let p=await w.exporter.preview({scope:'playlist',id:w.list.id,destination:w.destination});assert.deepEqual(p.sourceIssues.map(i=>i.reason).sort(),['not_found','scan_error']);assert.equal(p.sourceIssues.find(i=>i.reason==='not_found').code,'ENOENT');assert.ok(!JSON.stringify(p.sourceIssues).includes('detalle privado'));
 w.db.prepare('UPDATE tracks SET error=NULL,missing=1 WHERE path=?').run('tema-2.mp3');p=await w.exporter.preview({scope:'playlist',id:w.list.id,destination:w.destination});assert.ok(p.sourceIssues.some(i=>i.reason==='marked_missing'));
});
test('clasifica errores de lectura simulados sin revelar rutas ni mensajes',async()=>{
 for(const [code,reason] of [['EACCES','access_denied'],['EPERM','access_denied'],['EBUSY','busy'],['EIO','read_error'],['SOURCE_OUTSIDE_LIBRARY','outside_library'],['privado','read_error']]){
  const error=Object.assign(new Error('C:\\Users\\privado\\Tema.mp3'),{code});const result=await inspectExportSource('/music',{path:'tema.mp3',size:1},{mtime:1},async()=>'/music/tema.mp3',{statFile:async()=>({isFile:()=>true,size:1,mtimeMs:1}),openFile:async()=>{throw error;}});
  assert.equal(result.issue.reason,reason);assert.ok(!JSON.stringify(result.issue).includes('privado'));assert.deepEqual(result.issue,sourceFailure(error));
 }
});
test('rechaza un cambio durante la verificación de huella',async()=>{
 let calls=0;const result=await inspectExportSource('/music',{path:'tema.mp3',size:1,sha256:'known'},{mtime:1},async()=>'/music/tema.mp3',{statFile:async()=>({isFile:()=>true,size:1,mtimeMs:++calls+1}),openFile:async()=>({close:async()=>{}}),readHash:async()=>'known'});assert.equal(result.issue.reason,'changed_during_check');
});

test('el diagnóstico de copia conserva código y contadores, no el mensaje privado',async t=>{
 const {Diagnostics}=await import('../app/diagnostics.mjs');const w=await setup(t),diagnostics=new Diagnostics();w.exporter.diagnostics=diagnostics;
 const p=await w.exporter.preview({scope:'playlist',id:w.list.id,destination:w.destination});
 // Simulate disconnect after execute's preflight but before the asynchronous copy.
 w.exporter.copy=async()=>{throw Object.assign(new Error('ruta privada de usuario'),{code:'EIO'});};
 await w.exporter.execute(p.token);await w.exporter.pending;
 const events=diagnostics.report().events;assert.ok(events.some(e=>e.type==='export_started'));assert.ok(events.some(e=>e.type==='export_failed'&&e.code==='EIO'&&e.copied===0));assert.ok(!JSON.stringify(events).includes('ruta privada'));
});
test('un conflicto durante la copia registra el fallo con las copias completadas intactas',async t=>{
 const {Diagnostics}=await import('../app/diagnostics.mjs');const w=await setup(t),diagnostics=new Diagnostics();w.exporter.diagnostics=diagnostics;
 const p=await w.exporter.preview({scope:'playlist',id:w.list.id,destination:w.destination}),plan=w.exporter.plans.get(p.token);
 await mkdir(path.dirname(path.join(w.destination,p.files[1].relative)),{recursive:true});await writeFile(path.join(w.destination,p.files[1].relative),'no sobrescribir');
 w.exporter.job={running:true,total:2,copied:0,bytes:0,errors:[]};await w.exporter.copy(plan);
 assert.equal(w.exporter.job.copied,1);assert.equal(await readFile(path.join(w.destination,p.files[1].relative),'utf8'),'no sobrescribir');assert.ok(diagnostics.report().events.some(e=>e.type==='export_failed'&&e.code==='EEXIST'&&e.copied===1));
});

test('safeSource admite un archivo sintético bajo la raíz del sistema pero no el directorio raíz',async t=>{
 const {safeSource}=await import('../app/exporter.mjs');const w=await workspace(t),file=path.join(w.source,'tema-1.mp3'),anchor=path.parse(file).root;
 const {realpath}=await import('node:fs/promises');assert.equal(await safeSource(anchor,path.relative(anchor,file)),await realpath(file));
 await assert.rejects(safeSource(anchor,'.'),{code:'SOURCE_OUTSIDE_LIBRARY'});
 // With the whole volume selected, every destination on that volume is original library.
 const exporter=new Exporter(w.catalog,anchor);await assert.rejects(exporter.preview({scope:'playlist',id:'unused',destination:w.destination}),/biblioteca original/);
});
