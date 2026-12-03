// A single persistent media element; no catalogue writes or playback-as-learning.
export class Player {
 constructor({audio,request,onChange=()=>{}}){
  this.audio=audio;this.request=request;this.onChange=onChange;this.generation=0;this.pending=Promise.resolve();this.track=null;this.requested=null;this.playlistId=null;this.queue=[];this.status='stopped';this.error='';this.mediaUrl=null;this.wantsPlayback=false;
  audio.volume=0.8;
  for(const name of ['timeupdate','durationchange','loadedmetadata','volumechange','seeked'])audio.addEventListener(name,()=>this.emit());
  audio.addEventListener('playing',()=>{if(this.mediaUrl){this.wantsPlayback=true;this.status='playing';this.error='';this.emit();}});
  audio.addEventListener('pause',()=>{if(this.mediaUrl&&!audio.ended&&!['loading','error','finished'].includes(this.status)){this.wantsPlayback=false;this.status='paused';this.emit();}});
  audio.addEventListener('waiting',()=>{if(this.mediaUrl&&!audio.paused){this.status='loading';this.emit();}});
  audio.addEventListener('error',()=>{if(this.mediaUrl)this.fail(new Error('No se puede reproducir el archivo. Comprueba la unidad, actualiza la biblioteca y vuelve a intentarlo.'));});
  audio.addEventListener('ended',()=>{if(!this.mediaUrl)return;const advance=this.wantsPlayback;this.wantsPlayback=false;this.status='finished';this.emit();if(advance&&this.playlistId)void this.move(1,true);});
 }
 get view(){
  const duration=Number.isFinite(this.audio.duration)?this.audio.duration:0,index=this.queue.findIndex(t=>t.id===this.track?.id),available=t=>!t.missing&&!t.error;
  return {track:this.track?{...this.track}:null,hasSelection:!!this.requested,playlistId:this.playlistId,status:this.status,error:this.error,currentTime:Number.isFinite(this.audio.currentTime)?this.audio.currentTime:0,duration,volume:this.audio.volume,
   previous:!!this.playlistId&&index>0&&this.queue.slice(0,index).some(available),next:!!this.playlistId&&index>=0&&this.queue.slice(index+1).some(available),position:index+1,count:this.queue.length};
 }
 emit(){this.onChange(this.view);}
 resetMedia(){this.mediaUrl=null;this.audio.pause();this.audio.removeAttribute('src');this.audio.load();}
 enqueue(work){this.pending=this.pending.catch(()=>{}).then(work);return this.pending;}
 fail(error){this.wantsPlayback=false;this.audio.pause();this.status=error.name==='NotAllowedError'?'paused':'error';this.error=error.name==='NotAllowedError'?'Pulsa Reproducir para autorizar el audio.':error.message||'No se puede reproducir esta canción.';this.emit();}
 playTrack(trackId,playlistId=null){
  const generation=++this.generation;this.resetMedia();this.wantsPlayback=true;this.requested={trackId,playlistId};this.track=null;this.playlistId=playlistId;this.queue=[];this.status='loading';this.error='';this.emit();
  return this.enqueue(async()=>{
   if(generation!==this.generation)return;
   try{
    const playlist=playlistId?(await this.request('/api/playlists/'+encodeURIComponent(playlistId))).playlist:null;
    if(generation!==this.generation)return;
    if(playlist&&trackId===null){trackId=playlist.tracks.find(t=>!t.missing&&!t.error)?.id;if(!trackId)throw new Error('Esta lista no tiene canciones disponibles.');this.requested={trackId,playlistId};}
    if(playlist&&!playlist.tracks.some(t=>t.id===trackId))throw new Error('La canción ya no está en esta lista. Elige otra para continuar.');
    const prepared=await this.request('/api/playback',{method:'POST',body:{trackId}});
    if(generation!==this.generation)return;
    if(!/^\/audio\/[a-f0-9]{64}$/.test(prepared.url||'')||prepared.track?.id!==trackId)throw new Error('La respuesta de audio no es válida. Recarga la aplicación.');
    this.track=prepared.track;this.queue=playlist?.tracks||[];this.mediaUrl=prepared.url;this.audio.src=prepared.url;this.audio.load();this.emit();
    await this.audio.play();if(generation===this.generation){this.status='playing';this.emit();}
   }catch(error){if(generation===this.generation)this.fail(error);}
  });
 }
 async toggle(){
  if(!this.requested)return;
  if(!this.mediaUrl||['error','stopped'].includes(this.status))return this.playTrack(this.requested.trackId,this.requested.playlistId);
  if(!this.audio.paused&&this.status!=='finished'){this.wantsPlayback=false;this.audio.pause();return;}
  const generation=this.generation;
  try{this.wantsPlayback=true;if(this.status==='finished')this.audio.currentTime=0;await this.audio.play();if(generation===this.generation){this.status='playing';this.error='';this.emit();}}catch(error){if(generation===this.generation)this.fail(new Error(error.name==='NotAllowedError'?'Pulsa Reproducir para autorizar el audio.':'No se puede continuar. Vuelve a elegir la canción.'));}
 }
 stop({clear=false,message=''}={}){
  ++this.generation;this.wantsPlayback=false;this.resetMedia();this.status='stopped';this.error=message;
  if(clear){this.requested=null;this.track=null;this.playlistId=null;this.queue=[];}
  this.emit();return this.enqueue(()=>this.request('/api/playback',{method:'DELETE'}).catch(()=>{}));
 }
 seek(seconds){if(this.mediaUrl&&Number.isFinite(this.audio.duration)&&this.audio.duration>0&&Number.isFinite(Number(seconds))){this.audio.currentTime=Math.max(0,Math.min(Number(seconds),this.audio.duration));this.emit();}}
 volume(value){if(Number.isFinite(Number(value))){this.audio.volume=Math.max(0,Math.min(1,Number(value)));this.emit();}}
 syncPlaylist(playlist){
  if(playlist.id!==this.playlistId)return;
  this.queue=playlist.tracks;
  if(this.track&&!playlist.tracks.some(t=>t.id===this.track.id)){
   void this.stop({message:'La canción se ha quitado de esta lista. Elige otra para continuar.'});this.playlistId=null;this.queue=[];this.requested=null;
  }
  this.emit();
 }
 async move(direction,automatic=false){
  if(!this.playlistId||!this.track)return;
  const generation=this.generation,id=this.track.id,playlistId=this.playlistId;
  try{
   const {playlist}=await this.request('/api/playlists/'+encodeURIComponent(playlistId));if(generation!==this.generation)return;
   this.syncPlaylist(playlist);if(generation!==this.generation)return;
   const index=playlist.tracks.findIndex(t=>t.id===id);
   for(let i=index+direction;i>=0&&i<playlist.tracks.length;i+=direction){const track=playlist.tracks[i];if(!track.missing&&!track.error)return this.playTrack(track.id,playlistId);}
   if(automatic){this.status='finished';this.emit();}
  }catch(error){if(generation===this.generation)this.fail(error);}
 }
}
