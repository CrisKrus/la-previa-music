import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import { mkdtemp, readdir, rm, readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../app/database.mjs';
import { Catalog } from '../app/catalog.mjs';
import { Exporter } from '../app/exporter.mjs';
import { scanLibrary,hashFile } from '../app/scanner.mjs';
import { insertTrack,classification,workspace } from './helpers.mjs';
function catalog(t){const db=openDatabase(':memory:');t.after(()=>db.close());const c=new Catalog(db);const a=c.saveEvent({name:'Nochevieja',date:'2026-12-31'}),b=c.saveEvent({name:'Cumpleaños',date:'2027-01-12'});return {db,c,a,b};}
const list=(c,input={})=>c.savePlaylist({name:'Calentamiento',date:'2026-11-28',intent:'Calentamiento',...input});
test('una lista en varias fiestas mantiene identidad, fecha, orden y recuentos sin multiplicarlos',t=>{
 const {db,c,a,b}=catalog(t);insertTrack(db,'one');insertTrack(db,'two');db.prepare('UPDATE tracks SET duration=180').run();
 const p=list(c,{event_ids:[a.id]});c.addToPlaylist(p.id,['one','two']);c.addPlaylistToEvents(p.id,[a.id,b.id,b.id]);c.addPlaylistsToEvent(a.id,[p.id,p.id]);
 const shared=c.playlist(p.id);assert.equal(shared.event_count,2);assert.deepEqual(new Set(shared.event_ids),new Set([a.id,b.id]));assert.equal(shared.track_count,2);assert.equal(shared.duration,360);assert.equal(shared.date,'2026-11-28');
 assert.equal(c.stats().playlists,1);assert.equal(c.allTracks().length,2);assert.equal(db.prepare('SELECT count(*) n FROM playlist_tracks').get().n,2);assert.equal(db.prepare('SELECT count(*) n FROM event_playlists').get().n,2);
 for(const e of [a,b]){assert.equal(c.event(e.id).playlist_count,1);assert.equal(c.event(e.id).track_count,2);assert.equal(c.playlistsForEvent(e.id)[0].id,p.id);}
 c.setPlaylistTracks(p.id,['two','one']);for(const e of [a,b])assert.deepEqual(c.playlist(c.playlistsForEvent(e.id)[0].id).tracks.map(t=>t.id),['two','one']);
 c.savePlaylist({name:'Mi mejor calentamiento',date:p.date,intent:p.intent},p.id,true);assert.equal(c.playlist(p.id).event_count,2);assert.equal(c.playlistsForEvent(a.id)[0].name,'Mi mejor calentamiento');assert.equal(c.playlistsForEvent(b.id)[0].name,'Mi mejor calentamiento');
});
test('quitar de una fiesta conserva lista, canciones, historial y las demás fiestas',t=>{
 const {db,c,a,b}=catalog(t);insertTrack(db,'one');const p=list(c,{event_ids:[a.id,b.id]});c.addToPlaylist(p.id,['one']);const decisions=c.history().length;
 c.removePlaylistFromEvent(a.id,p.id);c.removePlaylistFromEvent(a.id,p.id);assert.equal(c.event(a.id).playlist_count,0);assert.equal(c.event(b.id).playlist_count,1);assert.equal(c.playlist(p.id).tracks.length,1);assert.deepEqual(c.playlist(p.id).event_ids,[b.id]);assert.equal(c.history().length,decisions);
 c.removePlaylistFromEvent(b.id,p.id);assert.equal(c.playlist(p.id).event_count,0);assert.equal(c.playlist(p.id).tracks[0].id,'one');c.addPlaylistsToEvent(a.id,[p.id]);assert.equal(c.event(a.id).track_count,1);
});
test('asociaciones inválidas son atómicas y editar metadatos no cambia enlaces omitidos',t=>{
 const {c,a,b}=catalog(t);const p=list(c);assert.throws(()=>c.addPlaylistToEvents(p.id,[a.id,'missing']));assert.equal(c.playlist(p.id).event_count,0);
 assert.throws(()=>c.addPlaylistsToEvent(a.id,[p.id,'missing']));assert.equal(c.event(a.id).playlist_count,0);
 for(const bad of [null,[],[''],{},'all'])assert.throws(()=>c.addPlaylistToEvents(p.id,bad));
 c.addPlaylistToEvents(p.id,[a.id,b.id]);assert.throws(()=>c.savePlaylist({name:'No guardar',date:p.date,event_ids:[a.id,'missing']},p.id,true));assert.equal(c.playlist(p.id).name,p.name);assert.equal(c.playlist(p.id).event_count,2);
 assert.throws(()=>c.savePlaylist({name:p.name,date:p.date,event_id:a.id},p.id,true),/compartida/);assert.equal(c.playlist(p.id).event_count,2);
 c.savePlaylist({name:'Actualizada',date:p.date},p.id,true);assert.equal(c.playlist(p.id).event_count,2);
 c.savePlaylist({name:'Independiente',date:p.date,event_ids:[]},p.id,true);assert.equal(c.playlist(p.id).event_count,0);assert.equal(c.events().length,2);
});
test('varias listas y varias fiestas no inflan las duraciones de las listas',t=>{
 const {db,c,a,b}=catalog(t);insertTrack(db,'one');insertTrack(db,'two');db.prepare('UPDATE tracks SET duration=100').run();
 const p=list(c,{event_ids:[a.id,b.id]}),q=list(c,{name:'Cierre',event_ids:[a.id]});c.addToPlaylist(p.id,['one','two']);c.addToPlaylist(q.id,['one']);
 assert.equal(c.event(a.id).track_count,3);assert.equal(c.event(b.id).track_count,2);assert.equal(c.event(a.id).playlist_count,2);assert.equal(c.playlist(p.id).duration,200);assert.equal(c.playlist(q.id).duration,100);
});
test('migración v2 conserva relaciones antiguas y datos; no resucita enlaces quitados al reiniciar',async t=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'la-previa-migration-')),file=path.join(root,'library.sqlite');let db;
 t.after(async()=>{try{db?.close();}catch{}await rm(root,{recursive:true,force:true});});
 db=openDatabase(file);let c=new Catalog(db);const a=c.saveEvent({name:'Ya existente',date:'2026-12-31'});const p=list(c),independent=list(c,{name:'Independiente'});insertTrack(db,'one');insertTrack(db,'two');c.addToPlaylist(p.id,['two','one']);c.saveClassification('one',classification({genres:['Pop']}));
 const beforeHistory=c.history().length,beforeTrack=c.track('one').classification;
 // Recreate the v2 ownership column and remove the v3 join table to exercise migration.
 db.exec('ALTER TABLE playlists ADD COLUMN event_id TEXT REFERENCES events(id)');db.prepare('UPDATE playlists SET event_id=? WHERE id=?').run(a.id,p.id);db.exec('DROP TABLE event_playlists; PRAGMA user_version=2');db.close();
 db=openDatabase(file);c=new Catalog(db);assert.equal(db.prepare('PRAGMA user_version').get().user_version,3);assert.deepEqual(c.playlist(p.id).event_ids,[a.id]);assert.equal(c.playlist(independent.id).event_count,0);assert.deepEqual(c.playlist(p.id).tracks.map(t=>t.id),['two','one']);assert.deepEqual(c.track('one').classification,beforeTrack);assert.equal(c.history().length,beforeHistory);assert.equal(c.playlist(p.id).date,'2026-11-28');assert.equal(db.prepare('SELECT event_id FROM playlists WHERE id=?').get(p.id).event_id,null);
 const backups=await readdir(path.join(root,'backups'));assert.equal(backups.length,1);const backup=new DatabaseSync(path.join(root,'backups',backups[0]),{readOnly:true});assert.equal(backup.prepare('SELECT event_id FROM playlists WHERE id=?').get(p.id).event_id,a.id);backup.close();
 c.removePlaylistFromEvent(a.id,p.id);db.close();db=openDatabase(file);c=new Catalog(db);assert.equal(c.playlist(p.id).event_count,0);assert.equal(c.playlist(p.id).tracks.length,2);assert.equal((await readdir(path.join(root,'backups'))).length,1);assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
});
test('rechaza abrir un esquema futuro sin degradarlo ni modificar los datos',async t=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'la-previa-version-')),file=path.join(root,'library.sqlite');t.after(()=>rm(root,{recursive:true,force:true}));const db=openDatabase(file);db.exec('PRAGMA user_version=4');db.close();assert.throws(()=>openDatabase(file),/más reciente/);const read=new DatabaseSync(file);assert.equal(read.prepare('PRAGMA user_version').get().user_version,4);read.close();
});
test('exporta una lista compartida en cada fiesta con su orden, sin copias duplicadas dentro de una fiesta',async t=>{
 const w=await workspace(t);await scanLibrary(w);const a=w.catalog.saveEvent({name:'Fiesta A',date:'2026-12-31'}),b=w.catalog.saveEvent({name:'Fiesta B',date:'2027-01-12'});const p=list(w.catalog,{event_ids:[a.id,b.id]});const ids=w.catalog.allTracks().map(t=>t.id);w.catalog.addToPlaylist(p.id,ids);w.catalog.setPlaylistTracks(p.id,[...ids].reverse());const exporter=new Exporter(w.catalog,w.source);
 const first=await exporter.preview({scope:'event',id:a.id,destination:w.destination}),second=await exporter.preview({scope:'event',id:b.id,destination:w.destination});assert.equal(first.files.length,2);assert.equal(second.files.length,2);assert.deepEqual(first.files.map(t=>t.trackId),[...ids].reverse());assert.deepEqual(second.files.map(t=>t.trackId),[...ids].reverse());assert.notEqual(first.root,second.root);assert.equal(first.bytes,second.bytes);
 await exporter.execute(first.token);await exporter.pending;assert.deepEqual(exporter.job.errors,[]);await exporter.execute(second.token);await exporter.pending;assert.deepEqual(exporter.job.errors,[]);
 for(const plan of [first,second]){assert.equal(await hashFile(path.join(w.destination,plan.files[0].relative)),w.catalog.track(plan.files[0].trackId).sha256);const m3u=await readFile(path.join(w.destination,path.dirname(plan.files[0].relative),'La Previa.m3u8'),'utf8');assert.ok(m3u.indexOf(path.basename(plan.files[0].relative))<m3u.indexOf(path.basename(plan.files[1].relative)));}
});
test('quitar una lista invalida la vista previa de esa fiesta; compartir con otra no invalida la selección actual',async t=>{
 const w=await workspace(t);await scanLibrary(w);const a=w.catalog.saveEvent({name:'Fiesta A',date:'2026-12-31'}),b=w.catalog.saveEvent({name:'Fiesta B',date:'2027-01-12'});const p=list(w.catalog,{event_ids:[a.id]});w.catalog.addToPlaylist(p.id,w.catalog.allTracks().map(t=>t.id));const exporter=new Exporter(w.catalog,w.source);
 const valid=await exporter.preview({scope:'event',id:a.id,destination:w.destination});w.catalog.addPlaylistToEvents(p.id,[b.id]);await exporter.execute(valid.token);await exporter.pending;assert.equal(exporter.job.errors.length,0);
 const invalid=await exporter.preview({scope:'event',id:b.id,destination:w.destination});w.catalog.removePlaylistFromEvent(b.id,p.id);await assert.rejects(exporter.execute(invalid.token),/selección ha cambiado/);
});
