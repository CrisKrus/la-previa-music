import {app,BrowserWindow,dialog,ipcMain,Menu,session,shell} from 'electron';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {access,mkdir,realpath,writeFile} from 'node:fs/promises';
import {createApp} from '../app/server.mjs';
import {scanLibrary} from '../app/scanner.mjs';
import {analyzeAudio} from '../app/audio-analysis.mjs';
import {verifyPlayback} from './playback-smoke.mjs';
import {catalogDirectory,readSettings,saveSettings,trustedFrame,supportIssueUrl} from './settings.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const smoke=process.argv.includes('--smoke-test');
if(smoke){if(!process.env.LA_PREVIA_SMOKE_ROOT)throw new Error('Falta el directorio temporal de pruebas.');app.setPath('userData',path.resolve(process.env.LA_PREVIA_SMOKE_ROOT,'user-data'));}
app.setName('La Previa');app.setAppUserModelId('com.criskrus.laprevia');
let win,runtime,origin='',changingSource=false,quitting=false;
const userData=()=>app.getPath('userData');
const settingsFile=()=>path.join(userData(),'settings.json');
async function configureMedia(){
 const base=app.isPackaged?path.join(process.resourcesPath,'media'):path.join(root,'build/vendor/media');
 for(const tool of ['ffmpeg','ffprobe']){
  const file=path.join(base,tool+(process.platform==='win32'?'.exe':''));
  try{await access(file);process.env[tool==='ffmpeg'?'FFMPEG_PATH':'FFPROBE_PATH']=file;}
  catch{if(app.isPackaged)throw new Error(`Falta ${tool} en la aplicación. Descarga de nuevo el paquete completo.`);}
 }
}
async function buildRuntime(source){
 const api=createApp({source,dataDir:catalogDirectory(userData(),source)});
 try{await new Promise((resolve,reject)=>{api.server.once('error',reject);api.server.listen(0,'127.0.0.1',()=>{api.server.removeListener('error',reject);resolve();});});}
 catch(e){await api.close();throw e;}
 return {api,source,url:`http://127.0.0.1:${api.server.address().port}`};
}
async function chooseSource(navigate=true){
 if(changingSource)return {cancelled:true};
 changingSource=true;
 try{
  if(runtime.api.jobs().scan.running||runtime.api.jobs().exportJob.running)throw new Error('Espera a que termine el análisis o la copia antes de cambiar de biblioteca.');
  const choice=await dialog.showOpenDialog(win,{title:'Elige tu carpeta de música',defaultPath:runtime.source,properties:['openDirectory','dontAddToRecent']});
  if(choice.canceled)return {cancelled:true};
  const source=await realpath(choice.filePaths[0]);if(source===runtime.source)return {changed:false};
  if(runtime.api.jobs().scan.running||runtime.api.jobs().exportJob.running)throw new Error('Hay un proceso en curso. Espera a que termine.');
  const next=await buildRuntime(source);
  try{await saveSettings(settingsFile(),{source});}catch(e){await next.api.close();throw e;}
  const previous=runtime;runtime=next;origin=next.url;await previous.api.close();
  if(navigate)await win.loadURL(next.url);
  return {changed:true,url:next.url};
 }finally{changingSource=false;}
}
function validateSender(event){if(!trustedFrame(event.senderFrame,origin)||event.sender!==win?.webContents)throw new Error('Solicitud de escritorio no autorizada.');}
async function stopRuntime(){const previous=runtime;runtime=null;if(previous)await previous.api.close();}
async function reportSmoke(){
 const result=await scanLibrary({db:runtime.api.db,source:runtime.source});
 await analyzeAudio(path.join(runtime.source,'Prueba.mp3'),4);
 const response=await fetch(runtime.url+'/api/state',{headers:{'X-App-Token':runtime.api.token}});const data=await response.json();
 if(!response.ok||result.errors||data.stats.total!==2)throw new Error('El paquete no ha podido importar el audio de prueba.');
 const destination=path.join(process.env.LA_PREVIA_SMOKE_ROOT,'export');await mkdir(destination);
 const list=runtime.api.catalog.savePlaylist({name:'Prueba de exportación',date:'2026-12-01'});
 const tracks=runtime.api.catalog.allTracks(),track=tracks[0];runtime.api.catalog.addToPlaylist(list.id,[track.id]);
 const request=async(endpoint,body)=>{const response=await fetch(runtime.url+endpoint,{method:body?'POST':'GET',headers:{'X-App-Token':runtime.api.token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});const value=await response.json();if(!response.ok)throw new Error('Fallo en '+endpoint);return value;};
 const {plan}=await request('/api/export/preview',{scope:'playlist',id:list.id,destination});
 if(!plan.canExport)throw new Error('El paquete bloquea la exportación sintética.');
 await request('/api/export/execute',{token:plan.token});await runtime.api.exporter.pending;
 const job=runtime.api.exporter.job;if(job.errors.length||job.copied!==1)throw new Error('La copia sintética ha fallado.');
 const diagnostics=await request('/api/diagnostics'),serialized=JSON.stringify(diagnostics);
 if(!diagnostics.events.some(e=>e.type==='export_finished')||[runtime.source,destination,track.id,track.path,list.name,runtime.api.token].some(value=>serialized.includes(value)))throw new Error('El informe de diagnóstico no es válido o contiene datos privados.');
 runtime.api.catalog.addToPlaylist(list.id,[tracks[1].id]);
 const playback=await verifyPlayback(win,{url:runtime.url,playlistId:list.id,titles:tracks.map(t=>t.title)});
 const report={ok:true,playback,platform:process.platform,arch:process.arch,electron:process.versions.electron,node:process.versions.node,tracks:data.stats.total,exported:job.copied,diagnostics:true,source:runtime.source,loadedURL:win.webContents.getURL()};
 await writeFile(path.join(process.env.LA_PREVIA_SMOKE_ROOT,'report.json'),JSON.stringify(report,null,2));
 await stopRuntime();app.exit(0);
}
if(!app.requestSingleInstanceLock())app.quit();
else{
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus();}});
 app.on('before-quit',event=>{if(runtime&&!quitting){event.preventDefault();quitting=true;stopRuntime().then(()=>app.quit()).catch(e=>{console.error(e);app.exit(1);});}});
 app.on('window-all-closed',()=>app.quit());
 app.whenReady().then(async()=>{
  await configureMedia();await mkdir(userData(),{recursive:true});
  const settings=await readSettings(settingsFile());let source;
  if(smoke)source=await realpath(path.join(process.env.LA_PREVIA_SMOKE_ROOT,'music'));
  else if(settings.source){try{source=await realpath(settings.source);}catch{/* A disconnected device must not mark the old catalog missing. */}}
  if(!source){source=path.join(userData(),'empty-library');await mkdir(source,{recursive:true});}
  runtime=await buildRuntime(source);origin=runtime.url;
  session.defaultSession.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));
  session.defaultSession.setPermissionCheckHandler(()=>false);
  win=new BrowserWindow({width:1400,height:940,minWidth:720,minHeight:600,title:'La Previa',backgroundColor:'#101015',show:!smoke,
   webPreferences:{preload:path.join(root,'desktop/preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,webviewTag:false}});
  win.webContents.setWindowOpenHandler(({url})=>{const support=supportIssueUrl(url);if(support)void shell.openExternal(support).catch(()=>dialog.showErrorBox('No se pudo abrir GitHub','Comparte el informe con el equipo por tu canal habitual.'));return {action:'deny'};});
  win.webContents.on('will-navigate',(event,url)=>{if(!trustedFrame({url},origin))event.preventDefault();});
  win.webContents.on('will-redirect',(event,url)=>{if(!trustedFrame({url},origin))event.preventDefault();});
  win.webContents.on('will-attach-webview',event=>event.preventDefault());
  ipcMain.handle('la-previa:choose-source',async event=>{validateSender(event);return chooseSource(false);});
  ipcMain.handle('la-previa:choose-destination',async event=>{validateSender(event);const result=await dialog.showOpenDialog(win,{title:'Destino de la exportación',properties:['openDirectory','createDirectory','dontAddToRecent']});return result.canceled?null:result.filePaths[0];});
  const action=fn=>()=>Promise.resolve(fn()).catch(e=>dialog.showErrorBox('La Previa',e.message));
  Menu.setApplicationMenu(Menu.buildFromTemplate([
   {label:'Archivo',submenu:[{label:'Elegir carpeta de música…',click:action(()=>chooseSource())},{label:'Abrir carpeta de datos',click:action(()=>shell.openPath(userData()))},{type:'separator'},{role:'quit',label:'Salir'}]},
   {label:'Edición',submenu:[{role:'undo'},{role:'redo'},{type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]},
   {label:'Ver',submenu:[{role:'reload',label:'Recargar'},{role:'resetZoom'},{role:'zoomIn'},{role:'zoomOut'},{role:'togglefullscreen'}]},
   {label:'Ayuda',submenu:[{label:'Descargas y código público',click:()=>shell.openExternal('https://github.com/CrisKrus/la-previa-music')},{label:'Acerca de La Previa',click:()=>dialog.showMessageBox(win,{type:'info',title:'La Previa',message:`La Previa ${app.getVersion()}`,detail:'Organizador musical local.\n\nIncluye Electron, Chromium y Node.js, con sus licencias. Utiliza ejecutables FFmpeg/ffprobe bajo LGPL 2.1 o posterior. Las licencias y configuración de compilación se incluyen en resources/media; el código fuente correspondiente está disponible junto a esta versión en GitHub Releases.\n\nTu música y tu catálogo no se suben a ningún servicio.'})}]},
  ]));
  await win.loadURL(runtime.url);
  if(smoke)await reportSmoke();
 }).catch(async e=>{console.error(e);if(!smoke)dialog.showErrorBox('No se pudo abrir La Previa',e.message);try{await stopRuntime();}finally{app.exit(1);}});
}
