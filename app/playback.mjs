import path from 'node:path';
import {constants} from 'node:fs';
import {lstat,open,realpath} from 'node:fs/promises';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {inside} from './path-safety.mjs';

// Windows only supports a subset of the POSIX open flags.
export const playbackReadFlags=(platform=process.platform,flags=constants)=>flags.O_RDONLY|(platform==='win32'?0:(flags.O_NOFOLLOW||0)|(flags.O_NONBLOCK||0));

export class PlaybackError extends Error {
 constructor(message,status=400,code='PLAYBACK_UNAVAILABLE'){super(message);this.status=status;this.code=code;}
}
// One range only. Refusing malformed/multipart ranges bounds work per request.
export function audioRange(header,size){
 if(!header)return null;
 const match=/^bytes=(\d*)-(\d*)$/.exec(header);
 const invalid=()=>{throw new PlaybackError('Rango de audio no válido.',416,'PLAYBACK_RANGE');};
 if(!match||(!match[1]&&!match[2])||size<1)return invalid();
 const a=match[1]?Number(match[1]):null,b=match[2]?Number(match[2]):null;
 if([a,b].some(n=>n!==null&&!Number.isSafeInteger(n)))return invalid();
 if(a===null){if(b<1)return invalid();return {start:Math.max(0,size-b),end:size-1};}
 if(a>=size||(b!==null&&b<a))return invalid();
 return {start:a,end:Math.min(b??size-1,size-1)};
}
export class Playback {
 constructor(catalog,source,sourceRoot,{clock=Date.now}={}){this.catalog=catalog;this.source=source;this.root=sourceRoot;this.clock=clock;this.session=null;this.epoch=0;this.streams=new Set();this.closed=false;}
 revoke(){this.epoch++;this.session=null;for(const {stream,res} of this.streams){stream.destroy();res.destroy();}this.streams.clear();}
 close(){this.closed=true;this.revoke();}
 track(id){
  if(typeof id!=='string'||!id||id.length>200)throw new PlaybackError('Canción no encontrada.',404,'PLAYBACK_NOT_FOUND');
  const track=this.catalog.db.prepare('SELECT id,path,title,artist,duration,size,missing,error FROM tracks WHERE id=?').get(id);
  if(!track)throw new PlaybackError('Canción no encontrada.',404,'PLAYBACK_NOT_FOUND');
  if(track.missing||track.error)throw new PlaybackError('El archivo no está disponible. Conecta la unidad y actualiza la biblioteca.');
  return track;
 }
 async openTrack(track){
  let handle;
  try{
   if(await realpath(this.source)!==this.root)throw new Error('source changed');
   if(!track.path||path.isAbsolute(track.path)||path.extname(track.path).toLowerCase()!=='.mp3')throw new Error('invalid path');
   const candidate=path.resolve(this.root,track.path);
   if(candidate===this.root||!inside(this.root,candidate))throw new Error('outside');
   let part=this.root;
   for(const name of path.relative(this.root,candidate).split(path.sep)){part=path.join(part,name);const info=await lstat(part);if(info.isSymbolicLink()||(part===candidate&&!info.isFile()))throw new Error('not a regular file');}
   const resolved=await realpath(candidate);if(!inside(this.root,resolved))throw new Error('outside');
   handle=await open(candidate,playbackReadFlags());
   const info=await handle.stat(),after=await lstat(candidate),resolvedAfter=await realpath(candidate);
   if(!info.isFile()||after.isSymbolicLink()||info.dev!==after.dev||info.ino!==after.ino||resolvedAfter!==resolved||!inside(this.root,resolvedAfter)||info.size<1||info.size!==track.size)throw new Error('changed');
   return {handle,size:info.size};
  }catch{await handle?.close();throw new PlaybackError('No se puede leer esta canción. Comprueba la unidad, los permisos y actualiza la biblioteca.');}
 }
 async prepare(id){
  this.revoke();const epoch=this.epoch,track=this.track(id);
  const {handle}=await this.openTrack(track);await handle.close();
  if(this.closed||epoch!==this.epoch)throw new PlaybackError('La reproducción ha sido cancelada.',409,'PLAYBACK_CANCELLED');
  const ticket=randomBytes(32).toString('hex');
  this.session={ticket,id,expires:this.clock()+8*60*60*1000};
  return {url:`/audio/${ticket}`,track:{id:track.id,title:track.title,artist:track.artist,duration:track.duration},expiresIn:8*60*60};
 }
 authorize(ticket){
  const a=Buffer.from(ticket),b=Buffer.from(this.session?.ticket||'');
  if(!a.length||a.length!==b.length||!timingSafeEqual(a,b)||this.clock()>=this.session.expires)throw new PlaybackError('La sesión de audio ha caducado. Vuelve a pulsar Escuchar.',410,'PLAYBACK_EXPIRED');
  return this.session;
 }
 async serve(req,res,ticket){
  const session=this.authorize(ticket);
  if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD');throw new PlaybackError('Método no permitido.',405);}
  const track=this.track(session.id);const {handle,size}=await this.openTrack(track);
  try{
   if(session!==this.session||this.clock()>=session.expires||this.closed)throw new PlaybackError('La sesión de audio ha caducado.',410,'PLAYBACK_EXPIRED');
   let range;try{range=audioRange(req.headers['if-range']?null:req.headers.range,size);}catch(e){if(e.status===416)res.setHeader('Content-Range',`bytes */${size}`);throw e;}
   const start=range?.start??0,end=range?.end??size-1;
   res.setHeader('Content-Type','audio/mpeg');res.setHeader('Cache-Control','no-store');res.setHeader('Cross-Origin-Resource-Policy','same-origin');res.setHeader('Accept-Ranges','bytes');res.setHeader('Content-Length',end-start+1);
   if(range)res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`);
   res.writeHead(range?206:200);
   if(req.method==='HEAD'){await handle.close();res.end();return;}
   const stream=handle.createReadStream({start,end,autoClose:true}),entry={stream,res};this.streams.add(entry);
   stream.once('error',()=>res.destroy());
   res.once('close',()=>{stream.destroy();this.streams.delete(entry);});
   stream.pipe(res);
  }catch(error){await handle.close();throw error;}
 }
}
