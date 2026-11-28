import path from 'node:path';
import os from 'node:os';
import { access } from 'node:fs/promises';
export function mediaExecutable(name,env=process.env){
 if(!['ffmpeg','ffprobe'].includes(name))throw new Error('Herramienta multimedia no permitida.');
 const configured=env[name==='ffmpeg'?'FFMPEG_PATH':'FFPROBE_PATH'];
 return configured||name;
}
export async function directoryShortcuts({platform=process.platform,home=os.homedir(),exists=async value=>{try{await access(value);return true;}catch{return false;}}}={}){
 const entries=[{name:'Inicio',path:home}];
 if(platform==='win32'){
  for(const drive of 'CDEFGHIJKLMNOPQRSTUVWXYZ'){
   const root=`${drive}:\\`;if(await exists(root))entries.push({name:`Unidad ${drive}:`,path:root});
  }
 }else{
  const roots=platform==='darwin'?[['Dispositivos','/Volumes']]:[['Dispositivos','/media'],['Dispositivos del usuario',path.join('/run/media',path.basename(home))],['Montajes','/mnt']];
  for(const[name,root]of roots)if(await exists(root))entries.push({name,path:root});
 }
 return entries;
}
