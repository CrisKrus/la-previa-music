import test from 'node:test';
import assert from 'node:assert/strict';
import {Player} from '../web/player.js';
class Audio extends EventTarget{
 constructor(){super();this.paused=true;this.currentTime=0;this.duration=NaN;this.src='';this.volume=1;this.plays=0;this.loads=0;}
 load(){this.loads++;this.currentTime=0;this.duration=this.src?120:NaN;}
 pause(){this.paused=true;this.dispatchEvent(new Event('pause'));}
 removeAttribute(){this.src='';}
 async play(){if(this.playError){const error=this.playError;this.playError=null;throw error;}this.paused=false;this.ended=false;this.plays++;this.dispatchEvent(new Event('playing'));}
 end(){this.currentTime=120;this.paused=true;this.ended=true;this.dispatchEvent(new Event('pause'));this.dispatchEvent(new Event('ended'));}
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function setup(){
 const audio=new Audio(),changes=[],calls=[],tracks=['a','b','c'].map(id=>({id,title:'Tema '+id,artist:'Artista',duration:120}));let serial=0;
 const list={id:'list',tracks:[...tracks]};
 const request=async(url,options={})=>{calls.push({url,...options});if(url==='/api/playlists/list')return {playlist:{...list,tracks:[...list.tracks]}};if(options.method==='DELETE')return {stopped:true};return {url:'/audio/'+String(++serial).padStart(64,'0'),track:tracks.find(t=>t.id===options.body.trackId)};};
 const player=new Player({audio,request,onChange:view=>changes.push(view)});
 return {player,audio,changes,calls,list,tracks,request};
}
test('una sola pista, pausa/reanudación, búsqueda acotada y volumen',async()=>{
 const w=setup();await w.player.playTrack('a');assert.equal(w.player.view.status,'playing');assert.equal(w.audio.paused,false);assert.equal(w.player.view.previous,false);assert.equal(w.player.view.next,false);
 await w.player.toggle();assert.equal(w.player.view.status,'paused');assert.equal(w.audio.paused,true);await w.player.toggle();assert.equal(w.player.view.status,'playing');assert.equal(w.calls.filter(c=>c.method==='POST').length,1);
 w.player.seek(33.5);assert.equal(w.audio.currentTime,33.5);w.player.seek(999);assert.equal(w.audio.currentTime,120);w.player.seek(-3);assert.equal(w.audio.currentTime,0);w.player.seek('not a number');assert.equal(w.audio.currentTime,0);
 w.player.volume(.2);assert.equal(w.player.view.volume,.2);w.player.volume(9);assert.equal(w.audio.volume,1);
});
test('detener descarga el elemento, revoca audio y conserva selección para volver a escuchar',async()=>{
 const w=setup();await w.player.playTrack('a');await w.player.stop();assert.equal(w.audio.src,'');assert.equal(w.audio.paused,true);assert.equal(w.player.view.currentTime,0);assert.equal(w.player.view.status,'stopped');assert.equal(w.calls.at(-1).method,'DELETE');
 await w.player.toggle();assert.equal(w.player.view.status,'playing');assert.equal(w.calls.filter(c=>c.method==='POST').length,2);
 await w.player.stop({clear:true});assert.equal(w.player.view.hasSelection,false);assert.equal(w.player.view.track,null);assert.equal(w.player.view.playlistId,null);await w.player.toggle();assert.equal(w.audio.paused,true);
});
test('lista: anterior/siguiente y avance automático respetan el orden y no hacen bucle al terminar',async()=>{
 const w=setup();await w.player.playTrack('b','list');assert.equal(w.player.view.position,2);assert.equal(w.player.view.previous,true);assert.equal(w.player.view.next,true);
 await w.player.move(-1);assert.equal(w.player.view.track.id,'a');await w.player.move(1);assert.equal(w.player.view.track.id,'b');w.audio.end();await tick();await w.player.pending;assert.equal(w.player.view.track.id,'c');
 const starts=w.calls.filter(c=>c.method==='POST').length;w.audio.end();await tick();await w.player.pending;assert.equal(w.player.view.status,'finished');assert.equal(w.player.view.track.id,'c');assert.equal(w.calls.filter(c=>c.method==='POST').length,starts);
 await w.player.toggle();assert.equal(w.audio.currentTime,0);assert.equal(w.player.view.status,'playing');
});
test('una canción desde biblioteca no crea cola ni reproduce el resto al terminar',async()=>{const w=setup();await w.player.playTrack('a');w.audio.end();await tick();assert.equal(w.player.view.status,'finished');assert.equal(w.calls.filter(c=>c.method==='POST').length,1);});
test('los cambios de orden se releen sin interrumpir la pista y se saltan archivos marcados no disponibles',async()=>{
 const w=setup();await w.player.playTrack('a','list');const src=w.audio.src;w.list.tracks=[w.tracks[0],w.tracks[2],w.tracks[1]];w.player.syncPlaylist(w.list);assert.equal(w.audio.src,src);await w.player.move(1);assert.equal(w.player.view.track.id,'c');
 w.list.tracks=[w.tracks[2],{...w.tracks[0],missing:true},w.tracks[1]];await w.player.move(1);assert.equal(w.player.view.track.id,'b');
});
test('quitar de la lista la canción que suena detiene y no reutiliza una cola obsoleta',async()=>{
 const w=setup();await w.player.playTrack('a','list');w.list.tracks=w.list.tracks.filter(t=>t.id!=='a');w.player.syncPlaylist(w.list);await w.player.pending;assert.equal(w.audio.paused,true);assert.equal(w.audio.src,'');assert.equal(w.player.view.playlistId,null);assert.match(w.player.view.error,/quitado/);assert.equal(w.player.view.hasSelection,false);
});
test('si una canción desaparece de la lista al navegar, no arranca un sucesor incorrecto',async()=>{const w=setup();await w.player.playTrack('a','list');w.list.tracks=[w.tracks[1],w.tracks[2]];await w.player.move(1);await w.player.pending;assert.equal(w.audio.paused,true);assert.equal(w.player.view.status,'stopped');});
test('no arranca una canción que ya no pertenece a la lista y muestra error recuperable',async()=>{const w=setup();w.list.tracks=[w.tracks[1]];await w.player.playTrack('a','list');assert.equal(w.player.view.status,'error');assert.equal(w.calls.filter(c=>c.method==='POST').length,0);assert.equal(w.audio.paused,true);});
test('fallos de acceso, red y decodificación no bloquean la recuperación',async()=>{
 const w=setup(),original=w.player.request;w.player.request=async()=>{throw new Error('No se puede leer esta canción.');};await w.player.playTrack('a');assert.equal(w.player.view.status,'error');assert.match(w.player.view.error,/leer/);w.player.request=original;await w.player.toggle();assert.equal(w.player.view.status,'playing');
 w.audio.dispatchEvent(new Event('error'));assert.equal(w.player.view.status,'error');assert.equal(w.audio.paused,true);await w.player.toggle();assert.equal(w.player.view.status,'playing');
});
test('autoplay denegado conserva el audio preparado para reanudar con un gesto, sin repetir petición',async()=>{
 const w=setup();w.audio.playError=Object.assign(new Error('blocked'),{name:'NotAllowedError'});await w.player.playTrack('a');assert.equal(w.player.view.status,'paused');assert.match(w.player.view.error,/autorizar/);await w.player.toggle();assert.equal(w.player.view.status,'playing');assert.equal(w.calls.filter(c=>c.method==='POST').length,1);
});
test('una respuesta de audio externa o de otra canción nunca se carga',async()=>{
 for(const response of [{url:'https://evil.example/a.mp3',track:{id:'a'}},{url:'//evil.example/a',track:{id:'a'}},{url:'/audio/'+'a'.repeat(64),track:{id:'b'}}]){
  const w=setup();w.player.request=async()=>response;await w.player.playTrack('a');assert.equal(w.audio.src,'');assert.equal(w.player.view.status,'error');
 }
});
test('selecciones rápidas serializan las capacidades y una respuesta antigua no arranca audio',async()=>{
 const w=setup();let release;const original=w.request;w.player.request=(url,options)=>options?.body?.trackId==='a'?new Promise(resolve=>{release=resolve;}):original(url,options);
 const a=w.player.playTrack('a');await tick();const b=w.player.playTrack('b');release({url:'/audio/'+'a'.repeat(64),track:w.tracks[0]});await Promise.all([a,b]);assert.equal(w.player.view.track.id,'b');assert.equal(w.audio.plays,1);
});
test('parar durante carga invalida la respuesta y revoca después de la emisión pendiente',async()=>{
 const w=setup();let release;const original=w.request;w.player.request=(url,options)=>options?.body?new Promise(resolve=>{release=resolve;}):original(url,options);
 const start=w.player.playTrack('a');await tick();const stop=w.player.stop({clear:true});release({url:'/audio/'+'a'.repeat(64),track:w.tracks[0]});await Promise.all([start,stop]);assert.equal(w.audio.plays,0);assert.equal(w.audio.src,'');assert.equal(w.player.view.hasSelection,false);assert.equal(w.calls.at(-1).method,'DELETE');
});
test('parar mientras llega la lista evita un avance tardío',async()=>{
 const w=setup();await w.player.playTrack('a','list');let release;const original=w.request;w.player.request=(url,options)=>url.startsWith('/api/playlists/')?new Promise(resolve=>{release=resolve;}):original(url,options);
 const move=w.player.move(1);await tick();await w.player.stop();release({playlist:w.list});await move;assert.equal(w.player.view.status,'stopped');assert.equal(w.player.view.track.id,'a');assert.equal(w.audio.src,'');
});

test('buscar hasta el final estando en pausa no inicia la siguiente canción',async()=>{const w=setup();await w.player.playTrack('a','list');await w.player.toggle();w.player.seek(120);w.audio.end();await tick();await w.player.pending;assert.equal(w.player.view.track.id,'a');assert.equal(w.player.view.status,'finished');assert.equal(w.calls.filter(c=>c.method==='POST').length,1);});

test('Escuchar lista también reserva su intención antes de cargar, sin pisar una selección posterior',async()=>{
 const w=setup();let release;const original=w.request;w.player.request=(url,options)=>url.startsWith('/api/playlists/')?new Promise(resolve=>{release=resolve;}):original(url,options);
 const list=w.player.playTrack(null,'list');await tick();const selected=w.player.playTrack('c');release({playlist:w.list});await Promise.all([list,selected]);assert.equal(w.player.view.track.id,'c');assert.equal(w.player.view.playlistId,null);assert.equal(w.audio.plays,1);
});
test('Escuchar lista elige el primer tema disponible y una lista vacía se puede reintentar',async()=>{
 const w=setup();w.list.tracks=[{...w.tracks[0],missing:true},w.tracks[1]];await w.player.playTrack(null,'list');assert.equal(w.player.view.track.id,'b');w.list.tracks=[];await w.player.playTrack(null,'list');assert.equal(w.player.view.status,'error');assert.match(w.player.view.error,/disponibles/);w.list.tracks=[w.tracks[2]];await w.player.toggle();assert.equal(w.player.view.track.id,'c');
});
