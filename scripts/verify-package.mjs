import path from 'node:path';
import {access,readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const resources=path.resolve(process.argv[2]||'dist/linux-unpacked/resources');
const {listPackage}=createRequire(import.meta.url)('@electron/asar');
const files=listPackage(path.join(resources,'app.asar')).map(p=>p.replaceAll('\\','/'));
const forbidden=files.filter(p=>/^\/(src|data|test|docs|\.git)(\/|$)/.test(p)||/\.(sqlite|sqlite-wal|sqlite-shm)$/.test(p)||/^\/\.env/.test(p));
if(forbidden.length)throw new Error('El paquete contiene archivos locales excluidos: '+forbidden.join(', '));
for(const required of ['/desktop/main.mjs','/desktop/preload.cjs','/app/server.mjs','/web/index.html','/web/player.js','/app/playback.mjs','/desktop/playback-smoke.mjs'])if(!files.includes(required))throw new Error('Falta '+required);
for(const tool of ['ffmpeg','ffprobe']){
 const binary=path.join(resources,'media',tool+(process.platform==='win32'?'.exe':''));await access(binary);execFileSync(binary,['-version'],{stdio:'ignore'});
 if(tool==='ffmpeg'&&!/\bf32le\b/.test(execFileSync(binary,['-hide_banner','-muxers'],{encoding:'utf8'})))throw new Error('FFmpeg no incluye la salida PCM necesaria para analizar audio.');
}
if(process.platform==='win32')await access(path.join(resources,'media/toolchain-licenses'));
const notices=await readFile(path.join(resources,'THIRD_PARTY_NOTICES.md'),'utf8');if(!notices.includes('FFmpeg')||!notices.includes('LGPL'))throw new Error('Faltan los avisos de terceros.');
const license=await readFile(path.join(resources,'media','COPYING.LGPLv2.1'),'utf8');if(!license.includes('GNU LESSER GENERAL PUBLIC LICENSE'))throw new Error('Falta la licencia de FFmpeg.');
console.log('PACKAGE_VERIFIED: sin música, catálogos ni datos privados; herramientas y licencias presentes.');
