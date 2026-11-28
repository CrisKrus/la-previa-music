import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {analyzeAudio} from '../app/audio-analysis.mjs';
test('el ejecutable real decodifica audio y produce PCM incluso con una muestra corta',async()=>{
 const result=await analyzeAudio(fileURLToPath(new URL('./fixtures/tone.mp3',import.meta.url)),4);
 assert.equal(result.status,'insufficient');assert.ok(result.sampledSeconds>0);
});
