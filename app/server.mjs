import http from 'node:http';
import { realpathSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { readFile, readdir, realpath, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { openDatabase } from './database.mjs';
import { Catalog } from './catalog.mjs';
import { scanLibrary } from './scanner.mjs';
import { Exporter } from './exporter.mjs';
import { inside } from './path-safety.mjs';
import { Diagnostics, APP_VERSION, diagnosticOperation } from './diagnostics.mjs';
import { Playback } from './playback.mjs';
import { directoryShortcuts } from './runtime.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export function createApp({source=path.resolve(process.env.MUSIC_SOURCE || path.join(root,'src')),dataDir=path.resolve(process.env.DATA_DIR || path.join(root,'data'))}={}) {
  const sourceRoot=realpathSync.native(source);
  const db=openDatabase(path.join(dataDir,'library.sqlite'));
  const storedSource=db.prepare("SELECT value FROM settings WHERE key='source_root'").get()?.value;
  try {
    if(storedSource && storedSource!==sourceRoot) throw new Error('La base de datos pertenece a otra fuente. Usa DATA_DIR para crear un catálogo distinto.');
  } catch(e) {db.close();throw e;}
  const diagnostics=new Diagnostics(),catalog=new Catalog(db), exporter=new Exporter(catalog,source,{diagnostics});
  const playback=new Playback(catalog,source,sourceRoot);
  const token=randomBytes(32).toString('hex'); let scan={running:false}; let scanPromise=null;
  const send=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
  async function body(req) {
    if(!req.headers['content-type']?.startsWith('application/json')) throw new Error('Se requiere JSON.');
    let data='';for await(const chunk of req) {data+=chunk;if(Buffer.byteLength(data)>1024*1024) throw new Error('Solicitud demasiado grande.');}
    try{return JSON.parse(data||'{}');}catch{throw new Error('JSON no válido.');}
  }
  const server=http.createServer(async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; media-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    const address=server.address(); const hosts=new Set([`127.0.0.1:${address?.port}`,`localhost:${address?.port}`]);
    if(!hosts.has(req.headers.host)) return send(res,403,{error:'Host no permitido.'});
    const url=new URL(req.url,'http://127.0.0.1');
    try {
      if(url.pathname.startsWith('/audio/')) {
        if(req.headers.origin && ![`http://127.0.0.1:${address.port}`,`http://localhost:${address.port}`].includes(req.headers.origin) || ['cross-site','same-site'].includes(req.headers['sec-fetch-site']))return send(res,403,{error:'Origen no permitido.'});
        const audio=url.pathname.match(/^\/audio\/([a-f0-9]{64})$/);
        if(!audio)return send(res,404,{error:'Audio no encontrado.'});
        await playback.serve(req,res,audio[1]);return;
      }
      if(url.pathname.startsWith('/api/')) {
        const supplied=Buffer.from(String(req.headers['x-app-token']||''));const expected=Buffer.from(token);
        if(supplied.length!==expected.length || !timingSafeEqual(supplied,expected)) return send(res,403,{error:'Recarga la aplicación para continuar.'});
        if(req.headers.origin && ![`http://127.0.0.1:${address.port}`,`http://localhost:${address.port}`].includes(req.headers.origin)) return send(res,403,{error:'Origen no permitido.'});
        const p=url.pathname, method=req.method;
        if(method==='POST' && p==='/api/playback'){const input=await body(req);return send(res,200,await playback.prepare(input.trackId));}
        if(method==='DELETE' && p==='/api/playback'){playback.revoke();return send(res,200,{stopped:true});}
        if(method==='GET' && p==='/api/state') return send(res,200,{version:APP_VERSION,stats:catalog.stats(),constants:catalog.constants(),events:catalog.events(),playlists:catalog.playlists(),scan,exportJob:exporter.job,source,learnedRules:catalog.learnedRules().length});
        if(method==='GET' && p==='/api/diagnostics') return send(res,200,diagnostics.report());
        if(method==='GET' && p==='/api/tracks') return send(res,200,catalog.listTracks(Object.fromEntries(url.searchParams)));
        if(method==='GET' && p==='/api/history') return send(res,200,catalog.history({limit:url.searchParams.get('limit'),cursor:url.searchParams.get('cursor')}));
        if(method==='GET' && p==='/api/jobs') return send(res,200,{scan,exportJob:exporter.job});
        if(method==='GET' && p==='/api/directories') {
          const requested=url.searchParams.get('path') || os.homedir();
          if(!path.isAbsolute(requested)) throw new Error('El directorio debe ser absoluto.');
          const current=await realpath(requested);
          const entries=await readdir(current,{withFileTypes:true});
          return send(res,200,{path:current,parent:path.dirname(current),shortcuts:await directoryShortcuts(),directories:entries.filter(e=>e.isDirectory()&&!e.name.startsWith('.')).map(e=>({name:e.name,path:path.join(current,e.name)})).sort((a,b)=>a.name.localeCompare(b.name,'es'))});
        }
        if(method==='POST' && p==='/api/directories') {
          const input=await body(req);if(typeof input.name!=='string' || !input.name.trim() || input.name.length>100 || /[\/\\\x00-\x1f]/.test(input.name) || ['.','..'].includes(input.name.trim())) throw new Error('Nombre de carpeta no válido.');
          if(typeof input.parent!=='string' || !path.isAbsolute(input.parent)) throw new Error('Directorio no válido.');
          const parent=await realpath(input.parent), sourceRoot=await realpath(source);
          if(inside(sourceRoot,parent)) throw new Error('No se crean carpetas dentro de la biblioteca original.');
          const target=path.join(parent,input.name.trim());await mkdir(target);return send(res,201,{path:target});
        }
        if(method==='POST' && p==='/api/scan') {
          if(scan.running) throw new Error('Ya hay un análisis en curso.');
          scan={running:true,total:0,processed:0};diagnostics.record('scan_started');
          scanPromise=scanLibrary({db,source,learned:catalog.learnedRules(),onProgress:s=>{scan=s;if(!s.running)diagnostics.record('scan_finished',s);}}).catch(e=>{diagnostics.record('scan_failed',{code:e.code});scan={...scan,running:false,error:e.message};});
          return send(res,202,{scan});
        }
        if(method==='POST' && p==='/api/proposals/refresh') return send(res,200,catalog.refreshProposals());
        if(method==='POST' && p==='/api/tracks/accept') {const b=await body(req);return send(res,200,{tracks:catalog.batchAccept(b.ids)});}
        const track=p.match(/^\/api\/tracks\/([^/]+)$/);
        if(track && method==='GET') return send(res,200,{track:catalog.track(track[1])});
        if(track && method==='PATCH') {const b=await body(req);return send(res,200,{track:catalog.saveClassification(track[1],b.classification,b.accept===true)});}
        if(p==='/api/events' && method==='POST') return send(res,201,{event:catalog.saveEvent(await body(req))});
        const event=p.match(/^\/api\/events\/([^/]+)$/);
        if(event && method==='PATCH') return send(res,200,{event:catalog.saveEvent(await body(req),event[1],true)});
        const eventLists=p.match(/^\/api\/events\/([^/]+)\/playlists$/);
        if(eventLists && method==='POST'){const b=await body(req);return send(res,200,{event:catalog.addPlaylistsToEvent(eventLists[1],b.ids)});}
        const eventList=p.match(/^\/api\/events\/([^/]+)\/playlists\/([^/]+)$/);
        if(eventList && method==='DELETE')return send(res,200,{event:catalog.removePlaylistFromEvent(eventList[1],eventList[2])});
        const listEvents=p.match(/^\/api\/playlists\/([^/]+)\/events$/);
        if(listEvents && method==='POST'){const b=await body(req);return send(res,200,{playlist:catalog.addPlaylistToEvents(listEvents[1],b.ids)});}
        if(p==='/api/playlists' && method==='POST') return send(res,201,{playlist:catalog.savePlaylist(await body(req))});
        const playlist=p.match(/^\/api\/playlists\/([^/]+)$/);
        if(playlist && method==='GET') return send(res,200,{playlist:catalog.playlist(playlist[1]),recommendations:catalog.recommendations(playlist[1])});
        if(playlist && method==='PATCH') return send(res,200,{playlist:catalog.savePlaylist(await body(req),playlist[1],true)});
        const membership=p.match(/^\/api\/playlists\/([^/]+)\/tracks$/);
        if(membership && method==='POST') {const b=await body(req);return send(res,200,{playlist:catalog.addToPlaylist(membership[1],b.ids)});}
        if(membership && method==='DELETE') {const b=await body(req);return send(res,200,{playlist:catalog.removeFromPlaylist(membership[1],b.trackId)});}
        const order=p.match(/^\/api\/playlists\/([^/]+)\/order$/);
        if(order && method==='PUT') {const b=await body(req);return send(res,200,{playlist:catalog.setPlaylistTracks(order[1],b.ids)});}
        const undo=p.match(/^\/api\/history\/([^/]+)\/undo$/);
        if(undo && method==='POST') return send(res,200,catalog.undo(undo[1]));
        if(p==='/api/export/preview' && method==='POST') return send(res,200,{plan:await exporter.preview(await body(req))});
        if(p==='/api/export/cancel' && method==='POST') {await body(req);return send(res,200,exporter.cancel());}
        if(p==='/api/export/execute' && method==='POST') {const b=await body(req);return send(res,202,{job:await exporter.execute(b.token)});}
        return send(res,404,{error:'Ruta no encontrada.'});
      }
      if(req.method!=='GET' && req.method!=='HEAD') return send(res,405,{error:'Método no permitido.'});
      const staticFiles={'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/player.js':['player.js','text/javascript; charset=utf-8'],'/styles.css':['styles.css','text/css; charset=utf-8'],'/favicon.svg':['favicon.svg','image/svg+xml']};
      const selected=staticFiles[url.pathname];if(!selected) return send(res,404,{error:'No encontrado.'});
      let content=await readFile(path.join(root,'web',selected[0]),'utf8');
      if(selected[0]==='index.html') content=content.replace('__APP_TOKEN__',token);
      res.writeHead(200,{'Content-Type':selected[1],'Cache-Control':'no-store'});res.end(req.method==='HEAD'?'':content);
    } catch(e) {diagnostics.record('api_error',{operation:diagnosticOperation(url.pathname),code:e.code});if(res.headersSent){res.destroy();return;}send(res,e.status||(e.code==='ENOENT'?404:400),{error:e.code==='EACCES'?'No tienes permiso para acceder a ese directorio.':e.message});}
  });
  return {server,db,catalog,exporter,diagnostics,playback,token,jobs:()=>({scan,exportJob:exporter.job}),close:async()=>{playback.close();await scanPromise;await exporter.pending;await new Promise(r=>server.close(r));db.close();}};
}
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const app=createApp();const port=Number(process.env.PORT||4317);
  app.server.on('error',e=>{console.error(e.code==='EADDRINUSE'?`El puerto ${port} ya está ocupado. Prueba PORT=4318 npm start.`:e.message);process.exitCode=1;app.db.close();});
  app.server.listen(port,'127.0.0.1',()=>console.log(`\n  La Previa · http://127.0.0.1:${port}\n  Tu música permanece en este ordenador.\n`));
  for(const signal of ['SIGINT','SIGTERM']) process.once(signal,async()=>{await app.close();process.exit(0);});
}
