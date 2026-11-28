import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { writeFile, rm, symlink, appendFile, rename } from 'node:fs/promises';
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
