import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../app/database.mjs';
import { Catalog, dateOnly } from '../app/catalog.mjs';
import { classify, validateClassification } from '../app/classifier.mjs';
import { insertTrack, classification } from './helpers.mjs';
function setup(t) {const db=openDatabase(':memory:');t.after(()=>db.close());return {db,catalog:new Catalog(db)};}
test('clasificación conservadora, trazable y sin energía inventada',()=>{
 const p=classify({artist:'Artista desconocido',genre_raw:'Dance',bpm:180});
 assert.deepEqual(p.classification.genres,['Electrónica']);assert.equal(p.classification.energy,null);assert.deepEqual(p.classification.functions,[]);assert.match(p.evidence[0].reason,/etiqueta del archivo/);
 const unknown=classify({artist:'Sin datos',genre_raw:'',bpm:200});assert.deepEqual(unknown.classification.genres,[]);assert.equal(unknown.confidence,'sin datos');
 const specific=classify({artist:'Prince Royce',genre_raw:'Pop'});assert.deepEqual(specific.classification.genres,['Bachata']);assert.equal(specific.confidence,'baja');
});
test('validación de fechas reales y clasificación',()=>{
 assert.equal(dateOnly('2028-02-29'),'2028-02-29');for(const d of ['2026-02-29','2026-13-01','27/11/2026',null,'2026-2-01'])assert.throws(()=>dateOnly(d));
 assert.throws(()=>validateClassification(classification({energy:6})));assert.throws(()=>validateClassification(classification({genres:['Inventado']})));assert.throws(()=>validateClassification(classification({tags:'no'})));
});
test('confirmar/corregir conserva propuesta y permite deshacer con control de versiones',t=>{
 const {db,catalog:c}=setup(t);insertTrack(db,'a');
 const initial=c.track('a').proposal;
 c.saveClassification('a',null,true);assert.equal(c.track('a').status,'confirmed');assert.deepEqual(c.track('a').proposal,initial);
 const first=c.history()[0];c.saveClassification('a',classification());const second=c.history()[0];
 assert.throws(()=>c.undo(first.id),/posteriores/);c.undo(second.id);assert.equal(c.track('a').classification.energy,null);c.undo(first.id);assert.equal(c.track('a').verified,false);assert.throws(()=>c.undo(first.id));
});
test('aceptación por lotes es atómica, incluyendo el historial',t=>{
 const {db,catalog:c}=setup(t);insertTrack(db,'a');insertTrack(db,'b',{genre_raw:''});
 assert.throws(()=>c.batchAccept(['a','b']),/No hay propuesta/);assert.equal(c.track('a').verified,false);assert.equal(c.history().length,0);
 assert.throws(()=>c.batchAccept(['a','a']));c.batchAccept(['a']);assert.equal(c.track('a').verified,true);
});
test('aprende de dos verificaciones y nunca sobrescribe canciones verificadas',t=>{
 const {db,catalog:c}=setup(t);for(const id of ['a','b','c'])insertTrack(db,id,{artist:'DJ Ejemplo'});
 c.saveClassification('a',classification({genres:['Pop']}));assert.equal(c.learnedRules().length,0);
 c.saveClassification('b',classification({genres:['Pop']}));assert.equal(c.learnedRules().length,1);
 const result=c.refreshProposals();assert.equal(result.updated,1);assert.deepEqual(c.track('c').classification.genres,['Pop']);assert.match(c.track('c').proposal.evidence[0].reason,/confirmadas por ti/);assert.equal(c.track('a').classification.energy,3);
});
test('fiestas y listas exigen fecha; la fecha de lista es independiente',t=>{
 const {catalog:c}=setup(t);assert.throws(()=>c.saveEvent({name:'Fiesta'}));assert.throws(()=>c.savePlaylist({name:'Lista'}));
 const e=c.saveEvent({name:'Nochevieja',date:'2026-12-31',audience:'Amigos'});
 const p=c.savePlaylist({name:'Electrónica',date:'2026-12-30',event_id:e.id,intent:'Electrónica'});
 c.saveEvent({name:'Nochevieja',date:'2027-01-01'},e.id,true);assert.equal(c.playlist(p.id).date,'2026-12-30');assert.equal(c.playlist(p.id).events[0].name,'Nochevieja');
});
test('listas reutilizan canciones y ordenan sin alterar géneros; cambios reversibles',t=>{
 const {db,catalog:c}=setup(t);for(const id of ['a','b','c'])insertTrack(db,id);
 const p=c.savePlaylist({name:'Mi lista',date:'2026-11-27',intent:'Electrónica'}),q=c.savePlaylist({name:'Otra',date:'2026-11-28'});
 c.addToPlaylist(p.id,['a','b']);c.addToPlaylist(p.id,['a']);assert.equal(c.playlist(p.id).tracks.length,2);c.addToPlaylist(q.id,['a']);assert.equal(c.allTracks().length,3);
 assert.throws(()=>c.setPlaylistTracks(p.id,['a','c']),/exactamente/);c.setPlaylistTracks(p.id,['b','a']);assert.deepEqual(c.playlist(p.id).tracks.map(t=>t.id),['b','a']);const change=c.history()[0];c.undo(change.id);assert.deepEqual(c.playlist(p.id).tracks.map(t=>t.id),['a','b']);
 c.removeFromPlaylist(p.id,'a');assert.equal(c.track('a').verified,false);assert.equal(c.playlist(q.id).tracks.length,1);
});
test('sugerencias contextuales no se convierten en géneros; reutiliza secuencias',t=>{
 const {db,catalog:c}=setup(t);for(const id of ['a','b','c'])insertTrack(db,id,{artist:'Artista '+id});
 const p=c.savePlaylist({name:'Antes',date:'2026-11-20',intent:'Electrónica'}),q=c.savePlaylist({name:'Ahora',date:'2026-11-27',intent:'Electrónica'});
 c.addToPlaylist(p.id,['a','b']);c.addToPlaylist(q.id,['a']);const recommendations=c.recommendations(q.id);assert.equal(recommendations[0].id,'b');assert.match(recommendations[0].reasons.join(' '),/después/);assert.equal(c.track('b').verified,false);
 c.removeFromPlaylist(p.id,'b');assert.ok(!c.recommendations(q.id).find(t=>t.id==='b').reasons.some(r=>r.includes('después')));
});
test('búsqueda sin acentos, filtros y paginación',t=>{
 const {db,catalog:c}=setup(t);insertTrack(db,'a',{title:'Canción',artist:'Ñengo'});insertTrack(db,'b',{artist:'Otro'});
 assert.equal(c.listTracks({q:'cancion'}).total,1);assert.equal(c.listTracks({q:'nengo'}).tracks[0].id,'a');assert.equal(c.listTracks({limit:'1',page:'2'}).tracks.length,1);assert.equal(c.listTracks({status:'verified'}).total,0);
 c.saveClassification('a',classification());assert.equal(c.listTracks({energy:'3',status:'verified'}).total,1);
});

test('historial pagina de forma estable por fecha e ID de fila, incluso con entradas nuevas',t=>{
 const {db,catalog:c}=setup(t),timestamp='2026-12-10T12:00:00.000Z';
 const insert=db.prepare('INSERT INTO history(id,kind,before_json,after_json,created_at) VALUES(?,?,?,?,?)');
 for(let i=0;i<1205;i++)insert.run(`h${i}`,'membership','[]','[]',timestamp);
 const first=c.history({limit:70});assert.equal(first.history.length,70);assert.equal(first.hasMore,true);assert.ok(first.nextCursor);
 insert.run('newer','membership','[]','[]','2026-12-11T12:00:00.000Z');
 insert.run('backdated-newer-id','membership','[]','[]','2026-12-09T12:00:00.000Z');
 const ids=first.history.map(row=>row.id),seen=new Set(ids);let cursor=first.nextCursor,hasMore=true;
 while(hasMore){const page=c.history({limit:70,cursor});for(const row of page.history){assert.ok(!seen.has(row.id),`duplicate ${row.id}`);seen.add(row.id);ids.push(row.id);}cursor=page.nextCursor;hasMore=page.hasMore;}
 assert.equal(ids.length,1205);assert.equal(seen.size,1205);assert.ok(!seen.has('newer'));assert.ok(!seen.has('backdated-newer-id'));
 assert.equal(c.history({limit:10}).history[0].id,'newer');
});

test('historial rechaza cursores y límites inválidos',t=>{
 const {catalog:c}=setup(t);
 assert.throws(()=>c.history({limit:0}),/límite/);assert.throws(()=>c.history({limit:101}),/límite/);
 assert.throws(()=>c.history({limit:'10abc'}),/límite/);assert.throws(()=>c.history({cursor:'no válido'}),/cursor/);
 assert.throws(()=>c.history({cursor:Buffer.from(JSON.stringify({createdAt:'not-a-date',rowid:1})).toString('base64url')}),/cursor/);
});


test('una aceptación obsoleta no sobrescribe una corrección ya verificada',t=>{
 const {db,catalog:c}=setup(t);insertTrack(db,'a');c.saveClassification('a',classification({genres:['Pop']}));
 assert.throws(()=>c.saveClassification('a',null,true),/ya está verificada/);assert.deepEqual(c.track('a').classification.genres,['Pop']);
 c.saveClassification('a',classification({genres:['Pop']}));assert.equal(c.history().length,1);
});
