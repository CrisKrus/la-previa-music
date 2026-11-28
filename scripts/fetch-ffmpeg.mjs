import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFile,writeFile,mkdir,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
export const FFMPEG={version:'8.1.3',sha256:'7138d28c96d9d3e3af4ee3d8cad72741f8ffb40da90c1112235dea3ecd3178a3'};
export function extractFFmpegWindows(archive,base,run=execFileSync,programFiles=process.env.ProgramFiles||'C:\\Program Files'){
 const sevenZip=path.win32.join(programFiles,'7-Zip','7z.exe'),name=path.win32.basename(archive);
 const options={cwd:base,stdio:'inherit',timeout:180000};
 run(sevenZip,['x',name,'-y','-aoa','-bso0','-bsp0'],options);
 run(sevenZip,['x',name.replace(/\.xz$/,''),'-y','-aoa','-bso0','-bsp0'],options);
}
export function extractFFmpeg(archive,base,run=execFileSync,platform=process.platform){
 if(platform==='win32')return extractFFmpegWindows(archive,base,run);
 run('tar',['-xf',path.basename(archive)],{cwd:base,stdio:'inherit',timeout:180000});
}
export async function fetchFFmpeg(root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')){
 const base=path.join(root,'.build/ffmpeg');await mkdir(base,{recursive:true});
 const archive=path.join(base,`ffmpeg-${FFMPEG.version}.tar.xz`);
 let bytes;try{bytes=await readFile(archive);}catch{const r=await fetch(`https://ffmpeg.org/releases/ffmpeg-${FFMPEG.version}.tar.xz`,{signal:AbortSignal.timeout(90000)});if(!r.ok)throw new Error(`FFmpeg: HTTP ${r.status}`);bytes=Buffer.from(await r.arrayBuffer());}
 if(createHash('sha256').update(bytes).digest('hex')!==FFMPEG.sha256)throw new Error('La huella del código de FFmpeg no coincide. No se compilará.');
 await writeFile(archive,bytes);
 const source=path.join(base,`ffmpeg-${FFMPEG.version}`);try{await access(path.join(source,'configure'));}catch{console.log('Archivo verificado; extrayendo FFmpeg…');extractFFmpeg(archive,base);}
 console.log(`FFmpeg ${FFMPEG.version}: SHA-256 verificado.`);return {archive,source};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await fetchFFmpeg();
