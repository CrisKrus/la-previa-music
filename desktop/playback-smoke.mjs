// Integration test of the actual renderer/decoder, only called by --smoke-test.
// Muting the test window avoids audible fixtures; it does not skip decoding.
export async function verifyPlayback(win,{url,playlistId,titles}){
 await win.loadURL(url+'/#playlist/'+encodeURIComponent(playlistId));
 win.webContents.setAudioMuted(true);
 return win.webContents.executeJavaScript(`(async()=>{
  const titles=${JSON.stringify(titles)};
  const find=id=>document.getElementById(id);
  const check=(condition,message)=>{if(!condition)throw new Error(message);};
  const wait=async(test,message)=>{const end=Date.now()+15000;while(!test()){if(Date.now()>end)throw new Error(message+'; estado: '+(find('player-status')?.textContent||'sin panel'));await new Promise(r=>setTimeout(r,25));}};
  await wait(()=>document.querySelector('[data-action="play-list"]'),'No aparece la lista de prueba');
  const audio=find('local-audio');check(audio.paused&&!audio.getAttribute('src'),'Hay autoplay inesperado');
  find('player-volume').value='0.1';find('player-volume').dispatchEvent(new Event('input',{bubbles:true}));
  document.querySelector('[data-action="play-list"]').click();
  await wait(()=>!audio.paused&&audio.readyState>=2&&audio.currentTime>0.08,'No arranca el decodificador MP3');
  check(audio.duration>=4&&find('player-title').textContent===titles[0],'Pista/duración inicial incorrecta');
  find('player-toggle').click();await wait(()=>audio.paused,'No pausa');
  const pausedAt=audio.currentTime;await new Promise(r=>setTimeout(r,100));check(Math.abs(audio.currentTime-pausedAt)<0.05,'El tiempo avanza durante pausa');
  const seek=seconds=>{find('player-seek').value=String(seconds);find('player-seek').dispatchEvent(new Event('input',{bubbles:true}));};
  seek(1.5);await wait(()=>audio.currentTime>=1.4&&!audio.seeking,'No busca en el MP3');
  location.hash='library';await wait(()=>document.querySelector('[data-action="play-track"]'),'No navega a biblioteca');
  check(find('local-audio')===audio&&audio.paused&&audio.currentTime>=1.4,'Navegar reinicia el reproductor');
  location.hash='playlist/'+${JSON.stringify(playlistId)};await wait(()=>document.querySelector('[data-action="play-list"]'),'No vuelve a la lista');
  find('player-next').click();await wait(()=>find('player-title').textContent===titles[1]&&!audio.paused&&audio.currentTime>0.08,'No avanza a siguiente');
  find('player-previous').click();await wait(()=>find('player-title').textContent===titles[0]&&!audio.paused&&audio.currentTime>0.08,'No vuelve a anterior');
  seek(audio.duration-0.15);await wait(()=>find('player-title').textContent===titles[1]&&!audio.paused&&audio.currentTime>0.08,'No avanza al terminar');
  seek(audio.duration-0.15);await wait(()=>audio.ended&&find('player-status').textContent.includes('Fin de la selección'),'No finaliza la lista');
  check(find('player-title').textContent===titles[1],'La lista se repite sin permiso');
  find('player-toggle').click();await wait(()=>!audio.paused&&audio.currentTime>0.08&&audio.currentTime<2,'No reinicia desde fin de lista');
  find('player-stop').click();await wait(()=>audio.paused&&!audio.getAttribute('src'),'No descarga/paraliza el audio');
  find('player-close').click();await wait(()=>find('audio-player').hidden,'No cierra el reproductor');
  check(audio.volume===0.1,'El volumen no se conserva');
  return {decoded:true,paused:true,seeked:true,navigation:true,queue:true,autoAdvance:true,stopped:true};
 })()`,true);
}
