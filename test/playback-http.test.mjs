import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {mkdtemp,mkdir,copyFile,readFile,rm,symlink,writeFile,rename,lstat,realpath,open} from 'node:fs/promises';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {createApp} from '../app/server.mjs';
import {insertTrack} from './helpers.mjs';
import {audioRange,playbackReadFlags} from '../app/playback.mjs';
async function setup(t){
 const root=await mkdtemp(path.join(os.tmpdir(),'la-previa-audio-')),source=path.join(root,'music');await mkdir(source);
 const bytes=await readFile(new URL('./fixtures/tone.mp3',import.meta.url));await copyFile(new URL('./fixtures/tone.mp3',import.meta.url),path.join(source,'Prueba.mp3'));
 const app=createApp({source,dataDir:path.join(root,'data')});insertTrack(app.db,'test',{path:'Prueba.mp3',size:bytes.length});await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${app.server.address().port}`;
 t.after(async()=>{await app.close();await rm(root,{recursive:true,force:true});});
 const api=(endpoint,method='GET',body)=>fetch(base+endpoint,{method,headers:{'X-App-Token':app.token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const prepare=async(id='test')=>{const response=await api('/api/playback','POST',{trackId:id});if(response.status!==200&&process.platform==='win32'&&id==='test'){try{const file=path.join(source,'Prueba.mp3'),handle=await open(file,'r'),info=await handle.stat(),named=await lstat(file);await handle.close();t.diagnostic(JSON.stringify({flags:playbackReadFlags(),rootMatches:await realpath(source)===app.playback.root,regular:info.isFile(),devMatches:info.dev===named.dev,inoMatches:info.ino===named.ino,sizeMatches:info.size===bytes.length,resolvedInside:(await realpath(file)).startsWith(app.playback.root)}));}catch{t.diagnostic('Fixture no disponible durante diagnóstico de lectura.');}}return {response,...await response.json()};};
 return {root,source,app,base,bytes,api,prepare};
}
test('rangos acotados, sufijos, rangos abiertos y rechazo de números inválidos',()=>{
 assert.deepEqual(audioRange('bytes=2-5',10),{start:2,end:5});assert.deepEqual(audioRange('bytes=2-',10),{start:2,end:9});assert.deepEqual(audioRange('bytes=-3',10),{start:7,end:9});assert.deepEqual(audioRange('bytes=0-999',10),{start:0,end:9});assert.deepEqual(audioRange('bytes=-999',10),{start:0,end:9});assert.equal(audioRange(undefined,10),null);
 for(const value of ['bytes=-','bytes=-0','bytes=10-','bytes=4-2','bytes=0-1,4-5','bytes=99999999999999999-','items=0-1','bytes=1.5-2'])assert.throws(()=>audioRange(value,10),e=>e.status===416);
});
test('emitir audio requiere token de API y origen válido; no hay acceso por rutas ni token en query',async t=>{
 const w=await setup(t);
 assert.equal((await fetch(w.base+'/api/playback',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"trackId":"test"}'})).status,403);
 assert.equal((await fetch(w.base+'/api/playback',{method:'POST',headers:{'Content-Type':'application/json','X-App-Token':w.app.token,Origin:'https://evil.example'},body:'{"trackId":"test"}'})).status,403);
 assert.equal((await fetch(w.base+'/audio/'+w.app.token)).status,410);
 assert.equal((await fetch(w.base+'/api/playback?token='+w.app.token)).status,403);
 const {response,url,track}=await w.prepare();assert.equal(response.status,200);assert.match(url,/^\/audio\/[a-f0-9]{64}$/);assert.ok(!url.includes(w.app.token));assert.equal(track.id,'test');assert.ok(!('path' in track));
 assert.equal((await fetch(w.base+'/src/Prueba.mp3')).status,404);assert.equal((await fetch(w.base+'/audio/'+encodeURIComponent('../Prueba.mp3'))).status,404);
 const badHost=await new Promise((resolve,reject)=>{http.get(w.base+url,{headers:{Host:'evil.example'}},res=>{res.resume();resolve(res.statusCode);}).on('error',reject);});assert.equal(badHost,403);
 for(const headers of [{Origin:'https://evil.example'},{'Sec-Fetch-Site':'cross-site'},{'Sec-Fetch-Site':'same-site'}])assert.equal((await fetch(w.base+url,{headers})).status,403);
});
test('audio GET/HEAD y rangos sirven los bytes originales sin escribir catálogo ni historial',async t=>{
 const w=await setup(t),before=JSON.stringify(w.app.catalog.track('test')),history=w.app.catalog.history();const {url}=await w.prepare();
 const full=await fetch(w.base+url);assert.equal(full.status,200);assert.equal(full.headers.get('content-type'),'audio/mpeg');assert.equal(full.headers.get('cache-control'),'no-store');assert.equal(full.headers.get('cross-origin-resource-policy'),'same-origin');assert.deepEqual(Buffer.from(await full.arrayBuffer()),w.bytes);
 for(const [range,start,end] of [['bytes=0-9',0,9],['bytes=10-',10,w.bytes.length-1],['bytes=-7',w.bytes.length-7,w.bytes.length-1]]){
  const response=await fetch(w.base+url,{headers:{Range:range}});assert.equal(response.status,206);assert.equal(response.headers.get('content-range'),`bytes ${start}-${end}/${w.bytes.length}`);assert.deepEqual(Buffer.from(await response.arrayBuffer()),w.bytes.subarray(start,end+1));
 }
 const head=await fetch(w.base+url,{method:'HEAD',headers:{Range:'bytes=0-9'}});assert.equal(head.status,206);assert.equal(head.headers.get('content-length'),'10');assert.equal((await head.arrayBuffer()).byteLength,0);
 const invalid=await fetch(w.base+url,{headers:{Range:'bytes=99999999-'}});assert.equal(invalid.status,416);assert.equal(invalid.headers.get('content-range'),`bytes */${w.bytes.length}`);await invalid.text();
 const conditional=await fetch(w.base+url,{headers:{Range:'bytes=0-1','If-Range':'unknown'}});assert.equal(conditional.status,200);await conditional.arrayBuffer();
 assert.equal((await fetch(w.base+url,{method:'POST'})).status,405);
 assert.equal(JSON.stringify(w.app.catalog.track('test')),before);assert.deepEqual(w.app.catalog.history(),history);
 assert.equal(createHash('sha256').update(await readFile(path.join(w.source,'Prueba.mp3'))).digest('hex'),createHash('sha256').update(w.bytes).digest('hex'));
 const report=JSON.stringify(w.app.diagnostics.report());for(const secret of [url,w.app.token,'Prueba.mp3',w.source])assert.ok(!report.includes(secret));
});
test('parar, cambiar de pista y caducar invalidan capacidades anteriores',async t=>{
 const w=await setup(t),first=await w.prepare();const second=await w.prepare();assert.notEqual(first.url,second.url);assert.equal((await fetch(w.base+first.url)).status,410);
 assert.equal((await w.api('/api/playback','DELETE')).status,200);assert.equal((await fetch(w.base+second.url)).status,410);
 const third=await w.prepare();w.app.playback.clock=()=>Date.now()+9*60*60*1000;assert.equal((await fetch(w.base+third.url)).status,410);
});
test('identificadores ajenos, errores de catálogo y archivos ausentes/devices desconectados fallan sin filtrar rutas',async t=>{
 const w=await setup(t);
 for(const id of ['other','../Prueba.mp3',null,{}]){const result=await w.prepare(id);assert.ok(result.response.status>=400);}
 const {url}=await w.prepare();await rm(path.join(w.source,'Prueba.mp3'));const response=await fetch(w.base+url);assert.equal(response.status,400);assert.ok(!(await response.text()).includes(w.source));
 await rm(w.source,{recursive:true});assert.equal((await w.prepare()).response.status,400);
});
test('rechaza rutas fuera de la fuente, absolutas, archivos no MP3, tamaño cambiado y enlaces',async t=>{
 const w=await setup(t);await writeFile(path.join(w.root,'fuera.mp3'),w.bytes);
 for(const bad of ['../fuera.mp3',path.join(w.root,'fuera.mp3'),'Prueba.txt']){w.app.db.prepare('UPDATE tracks SET path=? WHERE id=?').run(bad,'test');assert.equal((await w.prepare()).response.status,400);}
 w.app.db.prepare('UPDATE tracks SET path=?,size=? WHERE id=?').run('Prueba.mp3',w.bytes.length+1,'test');assert.equal((await w.prepare()).response.status,400);
 w.app.db.prepare('UPDATE tracks SET path=?,size=? WHERE id=?').run('enlace.mp3',w.bytes.length,'test');
 try{await symlink(path.join(w.root,'fuera.mp3'),path.join(w.source,'enlace.mp3'));}catch(e){if(e.code==='EPERM'){t.diagnostic('Sistema sin permisos de symlink; resto de confinamiento probado.');return;}throw e;}
 assert.equal((await w.prepare()).response.status,400);
 await mkdir(path.join(w.root,'external'));await writeFile(path.join(w.root,'external','tema.mp3'),w.bytes);await symlink(path.join(w.root,'external'),path.join(w.source,'directorio'),'junction');w.app.db.prepare('UPDATE tracks SET path=? WHERE id=?').run('directorio/tema.mp3','test');assert.equal((await w.prepare()).response.status,400);
});
test('una capacidad no permite seguir leyendo un archivo reemplazado por un enlace',async t=>{
 const w=await setup(t),{url}=await w.prepare();await writeFile(path.join(w.root,'externo.mp3'),w.bytes);await rm(path.join(w.source,'Prueba.mp3'));
 try{await symlink(path.join(w.root,'externo.mp3'),path.join(w.source,'Prueba.mp3'));}catch(e){if(e.code==='EPERM')return;throw e;}
 assert.equal((await fetch(w.base+url)).status,400);
});
test('si cambia el directorio fuente no se sirve una biblioteca distinta con la capacidad antigua',async t=>{
 const w=await setup(t),{url}=await w.prepare();await rename(w.source,w.source+'-anterior');await mkdir(path.join(w.root,'other'));await writeFile(path.join(w.root,'other','Prueba.mp3'),w.bytes);
 try{await symlink(path.join(w.root,'other'),w.source,'junction');}catch(e){if(e.code==='EPERM')return;throw e;}
 assert.equal((await fetch(w.base+url)).status,400);
});

test('rechaza directorios y archivos especiales antes de abrirlos, sin bloquear en un FIFO',async t=>{
 const w=await setup(t);await mkdir(path.join(w.source,'directorio.mp3'));w.app.db.prepare('UPDATE tracks SET path=? WHERE id=?').run('directorio.mp3','test');assert.equal((await w.prepare()).response.status,400);
 if(process.platform!=='win32'){execFileSync('mkfifo',[path.join(w.source,'pipe.mp3')]);w.app.db.prepare('UPDATE tracks SET path=? WHERE id=?').run('pipe.mp3','test');assert.equal((await w.prepare()).response.status,400);}
});

test('la lectura usa flags POSIX solo donde están soportados',()=>{const flags={O_RDONLY:0,O_NOFOLLOW:4,O_NONBLOCK:8};assert.equal(playbackReadFlags('win32',flags),0);assert.equal(playbackReadFlags('linux',flags),12);assert.equal(playbackReadFlags('darwin',flags),12);});

test('la raíz fijada al iniciar coincide con la resolución nativa usada por el audio',async t=>{const w=await setup(t);assert.equal(w.app.playback.root,await realpath(w.source));});
