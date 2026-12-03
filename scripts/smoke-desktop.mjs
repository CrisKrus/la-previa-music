import path from 'node:path';
import os from 'node:os';
import {mkdtemp,mkdir,copyFile,readFile,rm} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const temporary=await mkdtemp(path.join(os.tmpdir(),'la-previa-desktop-smoke-'));
const executable=process.argv[2]||createRequire(import.meta.url)('electron');
try{
 await mkdir(path.join(temporary,'music'));await copyFile(path.join(root,'test/fixtures/playback.mp3'),path.join(temporary,'music','Prueba.mp3'));
 await copyFile(path.join(root,'test/fixtures/playback.mp3'),path.join(temporary,'music','Segunda.mp3'));
 const args=process.argv[2]?['--smoke-test']:[root,'--smoke-test'];
 const env={...process.env,LA_PREVIA_SMOKE_ROOT:temporary};delete env.ELECTRON_RUN_AS_NODE;
 await new Promise((resolve,reject)=>{
  const child=spawn(executable,args,{env,stdio:'inherit',windowsHide:true});const timer=setTimeout(()=>{child.kill();reject(new Error('La prueba de arranque excedió 90 segundos.'));},90000);
  child.on('error',e=>{clearTimeout(timer);reject(e);});child.on('exit',(code,signal)=>{clearTimeout(timer);if(code===0)resolve();else reject(new Error(`La aplicación terminó con ${code??signal}.`));});
 });
 const report=JSON.parse(await readFile(path.join(temporary,'report.json'),'utf8'));
 if(report.ok!==true||report.tracks!==2||report.exported!==1||report.diagnostics!==true||!report.playback||['decoded','paused','seeked','navigation','queue','autoAdvance','stopped'].some(key=>report.playback[key]!==true))throw new Error('El informe de arranque no es válido.');
 console.log('DESKTOP_SMOKE_OK',JSON.stringify(report));
}finally{await rm(temporary,{recursive:true,force:true});}
