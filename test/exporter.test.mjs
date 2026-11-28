import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdir, writeFile, readFile, symlink, stat, appendFile } from 'node:fs/promises';
import { Exporter, safeName } from '../app/exporter.mjs';
import { scanLibrary, hashFile } from '../app/scanner.mjs';
import { workspace } from './helpers.mjs';
async function setup(t){const w=await workspace(t);await scanLibrary(w);const event=w.catalog.saveEvent({name:'Fiesta / prueba',date:'2026-12-31'});const list=w.catalog.savePlaylist({name:'Electrónica',date:'2026-12-30',event_id:event.id,intent:'Electrónica'});w.catalog.addToPlaylist(list.id,w.catalog.allTracks().map(t=>t.id));return {...w,event,list,exporter:new Exporter(w.catalog,w.source)};}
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
