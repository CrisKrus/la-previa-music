import test from 'node:test';
import assert from 'node:assert/strict';
import {mediaExecutable,directoryShortcuts} from '../app/runtime.mjs';
test('resuelve herramientas empaquetadas sin depender del PATH ni ejecutar órdenes de shell',()=>{
 assert.equal(mediaExecutable('ffmpeg',{}),'ffmpeg');assert.equal(mediaExecutable('ffprobe',{FFPROBE_PATH:'C:\\La Previa\\ffprobe.exe'}),'C:\\La Previa\\ffprobe.exe');assert.equal(mediaExecutable('ffmpeg',{FFMPEG_PATH:'/opt/la previa/ffmpeg'}),'/opt/la previa/ffmpeg');assert.throws(()=>mediaExecutable('cmd'));
});
test('los accesos a dispositivos se adaptan a Windows, Linux y macOS',async()=>{
 const win=await directoryShortcuts({platform:'win32',home:'C:\\Users\\Prueba',exists:async p=>['C:\\','E:\\'].includes(p)});assert.deepEqual(win.map(s=>s.path),['C:\\Users\\Prueba','C:\\','E:\\']);
 const linux=await directoryShortcuts({platform:'linux',home:'/home/test',exists:async p=>['/media','/mnt'].includes(p)});assert.deepEqual(linux.map(s=>s.path),['/home/test','/media','/mnt']);
 const mac=await directoryShortcuts({platform:'darwin',home:'/Users/test',exists:async()=>true});assert.equal(mac[1].path,'/Volumes');
});
