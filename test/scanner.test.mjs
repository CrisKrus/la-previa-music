import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { writeFile, rm, symlink, appendFile, rename, mkdir, cp } from 'node:fs/promises';
import { scanLibrary, hashFile } from '../app/scanner.mjs';
import { workspace, classification } from './helpers.mjs';
test('importación real, duplicados exactos, reanálisis incremental y originales intactos',async t=>{
 const w=await workspace(t);const original=await hashFile(path.join(w.source,'tema-1.mp3'));
 const first=await scanLibrary(w);assert.equal(first.imported,2);assert.equal(first.errors,0);assert.equal(w.catalog.stats().duplicates,1);
 const track=w.catalog.allTracks()[0];assert.equal(track.title,'Prueba de sonido');assert.equal(track.artist,'DJ Ejemplo');assert.equal(track.year,2020);assert.equal(track.bpm,128);assert.deepEqual(track.classification.genres,['Electrónica']);
 w.catalog.saveClassification(track.id,classification({genres:['Pop']}));const second=await scanLibrary(w);assert.equal(second.unchanged,2);assert.equal(w.catalog.track(track.id).verified,true);
 await appendFile(path.join(w.source,track.path),'\n');await scanLibrary(w);assert.deepEqual(w.catalog.track(track.id).classification.genres,['Pop']);assert.equal(w.catalog.track(track.id).status,'corrected');
 // Scanner didn't write to the other source file.
 assert.equal(await hashFile(path.join(w.source,'tema-2.mp3')),track.path==='tema-2.mp3'?w.catalog.track(track.id).sha256:original);
});
test('detecta nuevas incorporaciones, ausencias y errores; ignora enlaces',async t=>{
 const w=await workspace(t,{files:1});await scanLibrary(w);const track=w.catalog.allTracks()[0];
 await writeFile(path.join(w.source,'roto.mp3'),'not audio');await symlink(path.join(w.source,'tema-1.mp3'),path.join(w.source,'enlace.mp3'));
 const scan=await scanLibrary(w);assert.equal(scan.errors,1);assert.equal(w.catalog.stats().total,2);assert.equal(w.catalog.stats().issues,1);
 await rm(path.join(w.source,'tema-1.mp3'));await scanLibrary(w);assert.equal(w.catalog.track(track.id).missing,1);assert.equal(w.catalog.stats().issues,2);
});
test('rechaza mezclar dos fuentes en la misma base de datos',async t=>{
 const w=await workspace(t);await scanLibrary(w);await assert.rejects(scanLibrary({...w,source:w.destination}),/otra fuente/);
});

test('un movimiento inequívoco conserva identidad, verificación, listas e historial',async t=>{
 const w=await workspace(t,{files:1});await scanLibrary(w);const track=w.catalog.allTracks()[0];
 w.catalog.saveClassification(track.id,classification({genres:['Pop'],notes:'verificada antes del movimiento'}));
 const playlist=w.catalog.savePlaylist({name:'Calentamiento',date:'2026-12-10',intent:'Calentar'});
 w.catalog.addToPlaylist(playlist.id,[track.id]);
 const sourceFile=path.join(w.source,track.path),targetDir=path.join(w.source,'subcarpeta');await mkdir(targetDir);
 await rename(sourceFile,path.join(targetDir,'renombrada.mp3'));
 const scan=await scanLibrary(w);const moved=w.catalog.track(track.id);
 assert.equal(scan.renamed,1);assert.equal(scan.imported,0);assert.equal(w.catalog.allTracks().length,1);
 assert.equal(moved.path,path.join('subcarpeta','renombrada.mp3'));assert.equal(moved.missing,0);
 assert.equal(moved.verified,true);assert.deepEqual(moved.classification.genres,['Pop']);
 assert.deepEqual(w.catalog.playlist(playlist.id).tracks.map(item=>item.id),[track.id]);
 assert.equal(w.db.prepare("SELECT count(*) n FROM history WHERE track_id=?").get(track.id).n,2);
 const again=await scanLibrary(w);assert.equal(again.renamed,0);assert.equal(again.unchanged,1);assert.equal(w.catalog.allTracks().length,1);
});

test('no confunde una canción movida con otra copia idéntica ya catalogada',async t=>{
 const w=await workspace(t,{files:2});await scanLibrary(w);const original=w.catalog.allTracks().find(track=>track.path==='tema-1.mp3');
 await rename(path.join(w.source,'tema-1.mp3'),path.join(w.source,'nuevo-nombre.mp3'));
 const scan=await scanLibrary(w);
 assert.equal(scan.renamed,0);assert.equal(scan.imported,1);assert.equal(w.catalog.allTracks().length,3);
 assert.equal(w.catalog.track(original.id).missing,1);
 assert.notEqual(w.catalog.allTracks().find(track=>track.path==='nuevo-nombre.mp3').id,original.id);
});

test('no elige entre varios destinos nuevos con contenido idéntico',async t=>{
 const w=await workspace(t,{files:1});await scanLibrary(w);const original=w.catalog.allTracks()[0];
 await rm(path.join(w.source,original.path));
 await cp(new URL('./fixtures/tone.mp3',import.meta.url),path.join(w.source,'copia-a.mp3'));
 await cp(path.join(w.source,'copia-a.mp3'),path.join(w.source,'copia-b.mp3'));
 const scan=await scanLibrary(w);
 assert.equal(scan.renamed,0);assert.equal(scan.imported,2);assert.equal(w.catalog.allTracks().length,3);
 assert.equal(w.catalog.track(original.id).missing,1);
 assert.notEqual(w.catalog.allTracks().find(track=>track.path==='copia-a.mp3').id,original.id);
 assert.notEqual(w.catalog.allTracks().find(track=>track.path==='copia-b.mp3').id,original.id);
});

test('un archivo modificado no se fusiona por semejanza con el contenido anterior',async t=>{
 const w=await workspace(t,{files:1});await scanLibrary(w);const original=w.catalog.allTracks()[0];
 await rename(path.join(w.source,original.path),path.join(w.source,'archivo-distinto.mp3'));
 await appendFile(path.join(w.source,'archivo-distinto.mp3'),'contenido diferente');
 const scan=await scanLibrary(w);
 assert.equal(scan.renamed,0);assert.equal(scan.imported,1);assert.equal(w.catalog.allTracks().length,2);
 assert.equal(w.catalog.track(original.id).missing,1);
 assert.notEqual(w.catalog.allTracks().find(track=>track.path==='archivo-distinto.mp3').id,original.id);
});

test('si se reutiliza la ruta original, conserva el ID del audio movido e importa el nuevo archivo aparte',async t=>{
 const w=await workspace(t,{files:1});await scanLibrary(w);const original=w.catalog.allTracks()[0];
 await rename(path.join(w.source,original.path),path.join(w.source,'movida.mp3'));
 await cp(new URL('./fixtures/playback.mp3',import.meta.url),path.join(w.source,original.path));
 const scan=await scanLibrary(w);
 assert.equal(scan.renamed,1);assert.equal(scan.imported,1);assert.equal(w.catalog.allTracks().length,2);
 assert.equal(w.catalog.track(original.id).path,'movida.mp3');assert.equal(w.catalog.track(original.id).missing,0);
 const replacement=w.catalog.allTracks().find(track=>track.path===original.path);
 assert.ok(replacement);assert.notEqual(replacement.id,original.id);
});

test('reconcilia un intercambio de rutas sin violar unicidad ni intercambiar identidades',async t=>{
 const w=await workspace(t,{files:2});await cp(new URL('./fixtures/playback.mp3',import.meta.url),path.join(w.source,'tema-2.mp3'));await scanLibrary(w);
 const first=w.catalog.allTracks().find(track=>track.path==='tema-1.mp3');
 const second=w.catalog.allTracks().find(track=>track.path==='tema-2.mp3');
 const temp=path.join(w.source,'temporal.mp3');
 await rename(path.join(w.source,'tema-1.mp3'),temp);
 await rename(path.join(w.source,'tema-2.mp3'),path.join(w.source,'tema-1.mp3'));
 await rename(temp,path.join(w.source,'tema-2.mp3'));
 const scan=await scanLibrary(w);
 assert.equal(scan.renamed,2);assert.equal(scan.imported,0);assert.equal(w.catalog.allTracks().length,2);
 assert.equal(w.catalog.track(first.id).path,'tema-2.mp3');
 assert.equal(w.catalog.track(second.id).path,'tema-1.mp3');
});
