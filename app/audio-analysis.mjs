import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mediaExecutable } from './runtime.mjs';
const exec = promisify(execFile);
export const AUDIO_ANALYSIS_VERSION = 'sampled-signal-v1';
const round = n => Math.round(n * 100) / 100;
const percentile = (sorted, fraction) => sorted[Math.min(sorted.length-1,Math.floor(sorted.length*fraction))];
export function measureSamples(buffers, sampleRate=8000) {
  let n=0,sum=0,peak=0,difference=0,previous=0,frameSum=0,frameN=0;
  const frameRms=[];
  for(const buffer of buffers) {
    previous=0;
    for(let i=0;i+3<buffer.length;i+=4) {
      const value=buffer.readFloatLE(i);if(!Number.isFinite(value))continue;
      sum+=value*value;peak=Math.max(peak,Math.abs(value));difference+=(value-previous)**2;previous=value;n++;
      frameSum+=value*value;frameN++;
      if(frameN>=sampleRate*.05){frameRms.push(Math.sqrt(frameSum/frameN));frameSum=0;frameN=0;}
    }
  }
  const rms=Math.sqrt(sum/Math.max(n,1));
  if(n<sampleRate*3 || rms<0.00001) return {version:AUDIO_ANALYSIS_VERSION,status:n<sampleRate*3?'insufficient':'silent',sampledSeconds:round(n/sampleRate)};
  const sorted=[...frameRms].sort((a,b)=>a-b);let attacks=0;
  for(let i=1;i<frameRms.length;i++)if(frameRms[i]-frameRms[i-1]>rms*.22)attacks++;
  return {version:AUDIO_ANALYSIS_VERSION,status:'ok',sampledSeconds:round(n/sampleRate),rmsDb:round(20*Math.log10(rms)),
    crestDb:round(20*Math.log10(peak/rms)),frameDynamicsDb:round(20*Math.log10(Math.max(percentile(sorted,.9),1e-8)/Math.max(percentile(sorted,.1),1e-8))),
    attackRate:round(attacks/(n/sampleRate)),brightness:round(difference/Math.max(sum,1e-12)),
    method:'Hasta tres muestras de hasta 12 s a 8 kHz mono. Intensidad de señal y variación de amplitud; no mide respuesta del público ni detecta género o BPM.'};
}
export async function analyzeAudio(file,duration) {
  if(!Number.isFinite(duration)||duration<3)return {version:AUDIO_ANALYSIS_VERSION,status:'insufficient',sampledSeconds:0};
  const length=Math.min(12,duration), offsets=[...new Set((duration<40?[0]:[.20,.50,.75]).map(f=>Math.max(0,Math.min(duration-length,duration*f))))];
  const buffers=[];
  for(const offset of offsets) {
    const {stdout}=await exec(mediaExecutable('ffmpeg'),['-hide_banner','-loglevel','error','-nostdin','-threads','1','-protocol_whitelist','file,pipe','-ss',offset.toFixed(3),'-i',file,'-t',length.toFixed(3),'-map','0:a:0','-vn','-ac','1','-ar','8000','-f','f32le','pipe:1'],{encoding:'buffer',timeout:20000,maxBuffer:2*1024*1024});
    buffers.push(stdout);
  }
  return measureSamples(buffers);
}
export async function safeAnalyzeAudio(file,duration) {
  try{return await analyzeAudio(file,duration);}
  catch(e){return {version:AUDIO_ANALYSIS_VERSION,status:'unavailable',reason:e.code==='ENOENT'?'ffmpeg no está disponible.':'No se pudieron medir las muestras de audio.'};}
}
