import test from 'node:test';
import http from 'node:http';
import assert from 'node:assert/strict';
import path from 'node:path';
import { mkdtemp, mkdir, cp, rm, readFile } from 'node:fs/promises';
import os from 'node:os';
import { createApp } from '../app/server.mjs';
async function setup(t) {
 const root=await mkdtemp(path.join(os.tmpdir(),'la-previa-http-')),source=path.join(root,'source'),dataDir=path.join(root,'data'),destination=path.join(root,'USB');
 await mkdir(source);await mkdir(destination);await cp(new URL('./fixtures/tone.mp3',import.meta.url),path.join(source,'Prueba.mp3'));
 const app=createApp({source,dataDir});await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
 const base=`http://127.0.0.1:${app.server.address().port}`;
 t.after(async()=>{await app.close();await rm(root,{recursive:true,force:true});});
 async function request(url,method='GET',body){const res=await fetch(base+url,{method,headers:{'X-App-Token':app.token,...(body!==undefined?{'Content-Type':'application/json'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});return {status:res.status,data:await res.json()};}
 return {root,source,dataDir,destination,app,base,request};
}
async function until(fn){for(let i=0;i<100;i++){const value=await fn();if(value)return value;await new Promise(r=>setTimeout(r,10));}throw new Error('Timeout');}
test('servidor local: protección de origen, token y archivos privados',async t=>{
 const w=await setup(t);
 const index=await fetch(w.base);assert.equal(index.status,200);const html=await index.text();assert.ok(html.includes(w.app.token));assert.ok(!html.includes('__APP_TOKEN__'));assert.match(index.headers.get('content-security-policy'),/frame-ancestors 'none'/);
 assert.equal((await fetch(w.base+'/api/state')).status,403);
 assert.equal((await fetch(w.base+'/api/state',{headers:{'X-App-Token':w.app.token,Origin:'https://otro-sitio.example'}})).status,403);
 const badHost=await new Promise((resolve,reject)=>{const req=http.get(w.base+'/api/state',{headers:{'X-App-Token':w.app.token,Host:'evil.example'}},res=>{res.resume();resolve(res.statusCode);});req.on('error',reject);});
 assert.equal(badHost,403);
 assert.equal((await fetch(w.base+'/src/Prueba.mp3')).status,404);assert.equal((await fetch(w.base+'/data/library.sqlite')).status,404);
 assert.equal((await w.request('/api/events','POST',{name:'Sin fecha'})).status,400);
});
test('flujo HTTP completo: importar, revisar, fechar, organizar y copiar',async t=>{
 const w=await setup(t);assert.equal((await w.request('/api/state')).data.stats.total,0);
 assert.equal((await w.request('/api/scan','POST',{})).status,202);
 await until(async()=>!(await w.request('/api/jobs')).data.scan.running);
 const state=(await w.request('/api/state')).data;assert.equal(state.stats.total,1);assert.equal(state.stats.issues,0);
 const track=(await w.request('/api/tracks')).data.tracks[0];assert.equal((await w.request('/api/tracks/'+track.id,'PATCH',{accept:true})).data.track.verified,true);
 const event=(await w.request('/api/events','POST',{name:'Fiesta test',date:'2026-12-31',audience:'Amigos'})).data.event;
 const list=(await w.request('/api/playlists','POST',{name:'Arranque',date:'2026-12-31',event_id:event.id,intent:'Electrónica'})).data.playlist;
 assert.equal((await w.request('/api/playlists/'+list.id+'/tracks','POST',{ids:[track.id]})).data.playlist.tracks.length,1);
 const p=(await w.request('/api/export/preview','POST',{scope:'event',id:event.id,destination:w.destination})).data.plan;assert.equal(p.canExport,true);
 assert.equal((await w.request('/api/export/execute','POST',{token:p.token})).status,202);await until(async()=>!(await w.request('/api/jobs')).data.exportJob.running);
 const job=(await w.request('/api/jobs')).data.exportJob;assert.equal(job.copied,1);assert.deepEqual(job.errors,[]);assert.equal((await readFile(path.join(w.destination,p.files[0].relative))).length,track.size);
 const h=(await w.request('/api/history')).data.history;const membership=h.find(x=>x.kind==='membership');assert.equal((await w.request('/api/history/'+membership.id+'/undo','POST',{})).status,200);assert.equal((await w.request('/api/playlists/'+list.id)).data.playlist.tracks.length,0);
});
test('cancelación de exportación exige token y origen local y rechaza cuando no hay copia activa',async t=>{
 const w=await setup(t);
 assert.equal((await fetch(w.base+'/api/export/cancel',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,403);
 assert.equal((await fetch(w.base+'/api/export/cancel',{method:'POST',headers:{'Content-Type':'application/json','X-App-Token':w.app.token,Origin:'https://otro.example'},body:'{}'})).status,403);
 const idle=await w.request('/api/export/cancel','POST',{});assert.equal(idle.status,200);assert.equal(idle.data.accepted,false);assert.equal(idle.data.status,'idle');
});
test('directorio de destino: navegar y crear sin escribir en la fuente',async t=>{
 const w=await setup(t);const dirs=await w.request('/api/directories?path='+encodeURIComponent(w.root));assert.equal(dirs.status,200);assert.ok(dirs.data.directories.some(d=>d.name==='USB'));
 assert.equal((await w.request('/api/directories','POST',{parent:w.destination,name:'Mi fiesta'})).status,201);
 assert.equal((await w.request('/api/directories','POST',{parent:w.source,name:'Prohibida'})).status,400);
 assert.equal((await w.request('/api/directories','POST',{parent:w.destination,name:'../fuera'})).status,400);
});
test('clasificación, fechas e historial persisten tras reiniciar',async t=>{
 const w=await setup(t);const e=(await w.request('/api/events','POST',{name:'Persistente',date:'2027-01-02'})).data.event;
 const p=(await w.request('/api/playlists','POST',{name:'Lista persistente',date:'2027-01-01',event_id:e.id})).data.playlist;
 const second=createApp({source:w.source,dataDir:w.dataDir});assert.equal(second.catalog.events()[0].date,'2027-01-02');assert.equal(second.catalog.playlist(p.id).date,'2027-01-01');second.db.close();
});

test('API entrega historial completo por cursor y rechaza parámetros inválidos',async t=>{
 const w=await setup(t),insert=w.app.db.prepare('INSERT INTO history(id,kind,before_json,after_json,created_at) VALUES(?,?,?,?,?)');
 for(let i=0;i<105;i++)insert.run(`page-${i}`,'membership','[]','[]','2026-12-10T12:00:00.000Z');
 const first=await w.request('/api/history?limit=50');assert.equal(first.status,200);assert.equal(first.data.history.length,50);assert.equal(first.data.hasMore,true);
 insert.run('new-entry','membership','[]','[]','2026-12-11T12:00:00.000Z');
 insert.run('backdated-new-entry','membership','[]','[]','2026-12-09T12:00:00.000Z');
 const ids=first.data.history.map(row=>row.id);let cursor=first.data.nextCursor;
 while(cursor){const page=await w.request('/api/history?limit=50&cursor='+encodeURIComponent(cursor));assert.equal(page.status,200);ids.push(...page.data.history.map(row=>row.id));cursor=page.data.nextCursor;}
 assert.equal(ids.length,105);assert.equal(new Set(ids).size,105);assert.ok(!ids.includes('new-entry'));assert.ok(!ids.includes('backdated-new-entry'));
 assert.equal((await w.request('/api/history?limit=101')).status,400);
 assert.equal((await w.request('/api/history?cursor=nope')).status,400);
 assert.equal((await w.request('/api/history')).data.history[0].id,'new-entry');
});

test('API comparte listas existentes entre fiestas y quita solo la asociación',async t=>{
 const w=await setup(t),request=w.request;
 const a=(await request('/api/events','POST',{name:'Fiesta A',date:'2026-12-31'})).data.event;
 const b=(await request('/api/events','POST',{name:'Fiesta B',date:'2027-01-12'})).data.event;
 const p=(await request('/api/playlists','POST',{name:'Calentamiento',date:'2026-11-28',event_ids:[a.id]})).data.playlist;
 const shared=await request('/api/playlists/'+p.id+'/events','POST',{ids:[b.id,b.id]});assert.equal(shared.status,200);assert.equal(shared.data.playlist.event_count,2);
 assert.equal((await request('/api/events/'+b.id+'/playlists','POST',{ids:[p.id]})).data.event.playlist_count,1);
 const state=(await request('/api/state')).data;assert.equal(state.playlists.length,1);assert.equal(state.playlists[0].event_ids.length,2);assert.equal(state.events.find(e=>e.id===a.id).playlist_count,1);
 assert.equal((await request('/api/events/'+b.id+'/playlists','POST',{ids:[p.id,'missing']})).status,400);
 assert.equal((await request('/api/events/'+a.id+'/playlists/'+p.id,'DELETE')).status,200);
 const remaining=(await request('/api/playlists/'+p.id)).data.playlist;assert.deepEqual(remaining.event_ids,[b.id]);assert.equal(remaining.date,'2026-11-28');assert.equal((await request('/api/state')).data.playlists.length,1);
});

test('diagnóstico autenticado registra fallos y bloqueo sin catálogo ni rutas',async t=>{
 const w=await setup(t);assert.equal((await fetch(w.base+'/api/diagnostics')).status,403);
 assert.equal((await fetch(w.base+'/api/diagnostics',{headers:{'X-App-Token':w.app.token,Origin:'https://otro.example'}})).status,403);
 await w.request('/api/scan','POST',{});await until(async()=>!(await w.request('/api/jobs')).data.scan.running);
 const track=w.app.catalog.allTracks()[0],list=w.app.catalog.savePlaylist({name:'Lista personal secreta',date:'2026-12-01'});w.app.catalog.addToPlaylist(list.id,[track.id]);
 await rm(path.join(w.source,'Prueba.mp3'));
 const plan=(await w.request('/api/export/preview','POST',{scope:'playlist',id:list.id,destination:w.destination})).data.plan;assert.equal(plan.sourceIssues[0].reason,'not_found');
 await w.request('/api/directories?path='+encodeURIComponent(path.join(w.root,'ruta secreta')));
 const {status,data}=await w.request('/api/diagnostics');assert.equal(status,200);assert.equal(data.app.version,(await w.request('/api/state')).data.version);
 assert.ok(data.events.some(e=>e.type==='scan_started'));assert.ok(data.events.some(e=>e.type==='scan_finished'&&e.imported===1));assert.ok(data.events.some(e=>e.type==='export_preview'&&e.reasons.not_found===1));assert.ok(data.events.some(e=>e.type==='api_error'&&e.operation==='directories'&&e.code==='ENOENT'));
 const json=JSON.stringify(data);for(const value of [w.source,w.destination,w.root,'Prueba.mp3',list.id,track.id,w.app.token,'Lista personal secreta','ruta secreta'])assert.ok(!json.includes(value),value);
});
test('un fallo del análisis deja un código seguro en el informe',async t=>{
 const w=await setup(t);await rm(w.source,{recursive:true});await w.request('/api/scan','POST',{});await until(async()=>!(await w.request('/api/jobs')).data.scan.running);
 const report=(await w.request('/api/diagnostics')).data;assert.ok(report.events.some(e=>e.type==='scan_failed'&&e.code==='ENOENT'));assert.ok(!JSON.stringify(report).includes(w.source));
});

test('una raíz de volumen como fuente también bloquea crear directorios dentro de ella',async t=>{
 const w=await setup(t),anchor=path.parse(w.source).root,app=createApp({source:anchor,dataDir:path.join(w.root,'root-data')});
 try {
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
  const response=await fetch(`http://127.0.0.1:${app.server.address().port}/api/directories`,{method:'POST',headers:{'X-App-Token':app.token,'Content-Type':'application/json'},body:JSON.stringify({parent:w.destination,name:'No crear'})});assert.equal(response.status,400);assert.match((await response.json()).error,/biblioteca original/);
 } finally {await app.close();}
});
