import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { appendFile } from 'node:fs/promises';
import { classify, validateClassification, CLASSIFIER_VERSION } from '../app/classifier.mjs';
import { measureSamples, AUDIO_ANALYSIS_VERSION } from '../app/audio-analysis.mjs';
import { enrichLibrary } from '../app/enrichment.mjs';
import { scanLibrary } from '../app/scanner.mjs';
import { workspace, classification } from './helpers.mjs';
const audio=()=>({version:AUDIO_ANALYSIS_VERSION,status:'ok',sampledSeconds:36,rmsDb:-12,crestDb:12,frameDynamicsDb:7,attackRate:3,brightness:.3});
test('Electro, cumbia y reggae se reconocen sin confundir reggaeton con reggae',()=>{
 assert.deepEqual(classify({genre_raw:'Electro'}).classification.genres,['Electrónica']);
 assert.deepEqual(classify({genre_raw:'Cumbia'}).classification.genres,['Cumbia']);
 assert.deepEqual(classify({genre_raw:'Reggaeton'}).classification.genres,['Reguetón']);
 assert.deepEqual(classify({genre_raw:'Reggae'}).classification.genres,['Reggae / Dancehall']);
});
test('energía y funciones se proponen con evidencia y baja confianza, no solo por BPM',()=>{
 const bare=classify({artist:'Nadie',bpm:170,genre_raw:'Dance'});assert.equal(bare.classification.energy,null);
 const result=classify({artist:'Nadie',genre_raw:'Dance',bpm:128,audio_analysis:audio()});assert.equal(result.classification.energy,4);assert.deepEqual(result.classification.functions,['Mantener','Levantar']);assert.equal(result.fieldConfidence.energy,'baja');assert.ok(result.evidence.some(e=>e.field==='energy'&&e.reason.includes('36 s')));assert.deepEqual(result.classification.tags,[]);assert.deepEqual(validateClassification(result.classification),result.classification);
 const slow=classify({artist:'Nadie',genre_raw:'Dance',bpm:60,audio_analysis:audio()});assert.equal(slow.classification.energy,result.classification.energy);
});
test('los perfiles de canción incluyen contexto y no se aplican a remixes no contemplados',()=>{
 const p=classify({artist:'Don Omar',title:'Danza Kuduro',genre_raw:'Rap/Hip Hop'});assert.equal(p.classification.energy,5);assert.ok(p.classification.tags.includes('Imprescindible'));assert.ok(p.evidence.filter(e=>e.field==='tags').every(e=>e.confidence==='baja'&&e.reason.includes('público')));assert.equal(p.version,CLASSIFIER_VERSION);
 const remix=classify({artist:'Don Omar',title:'Danza Kuduro (Remix)',genre_raw:'Rap/Hip Hop'});assert.deepEqual(remix.classification.tags,[]);assert.equal(remix.classification.energy,null);
 const instrumental=classify({artist:'Don Omar',title:'Danza Kuduro (Instrumental)'});assert.deepEqual(instrumental.classification.tags,[]);
});
test('una versión explícita prevalece sobre el estilo general del artista',()=>{
 const p=classify({artist:'Daddy Yankee',title:'Sabor A Melao (Salsa Mix)',genre_raw:'Rap/Hip Hop',audio_analysis:audio()});assert.deepEqual(p.classification.genres,['Salsa']);assert.ok(!p.classification.genres.includes('Reguetón'));
 const b=classify({artist:'Elvis Crespo',title:'La Foto Se Me Borró (Bachata)',genre_raw:'Latino'});assert.deepEqual(b.classification.genres,['Bachata']);
});
test('medición de señal tolera silencio, muestras cortas y valores no finitos',()=>{
 const buffer=Buffer.alloc(8000*4*4);for(let n=0;n<8000*4;n++)buffer.writeFloatLE(Math.sin(n/10)*.2,n*4);
 const result=measureSamples([buffer]);assert.equal(result.status,'ok');assert.equal(result.sampledSeconds,4);assert.ok(Number.isFinite(result.rmsDb));assert.ok(Number.isFinite(result.attackRate));
 assert.equal(measureSamples([Buffer.alloc(8000*4*4)]).status,'silent');assert.equal(measureSamples([buffer.subarray(0,8000)]).status,'insufficient');
 buffer.writeFloatLE(NaN,0);assert.equal(measureSamples([buffer]).status,'ok');
});
test('enriquecimiento persiste todas las propuestas y reutiliza el análisis sin alterar verificadas',async t=>{
 const w=await workspace(t);await scanLibrary(w);w.db.prepare('UPDATE tracks SET audio_analysis_json=NULL').run();const tracks=w.catalog.allTracks();w.catalog.saveClassification(tracks[0].id,classification({genres:['Pop']}));
 let calls=0;const analyze=async()=>{calls++;return audio();};
 const result=await enrichLibrary({...w,analyze});assert.equal(result.updated,1);assert.equal(result.verifiedSkipped,1);assert.equal(calls,1);assert.equal(w.catalog.track(tracks[0].id).classification.genres[0],'Pop');
 const pending=w.catalog.track(tracks[1].id);assert.equal(pending.verified,false);assert.equal(pending.proposal.version,CLASSIFIER_VERSION);assert.equal(pending.classification.energy,4);assert.deepEqual(pending.classification.functions,['Mantener','Levantar']);assert.equal(pending.audio_analysis.status,'ok');
 const second=await enrichLibrary({...w,analyze});assert.equal(second.cached,1);assert.equal(calls,1);assert.ok(w.catalog.stats().lastClassification);assert.ok(w.db.prepare("SELECT value FROM settings WHERE key='classification_report'").get());
 w.catalog.refreshProposals();assert.equal(w.catalog.track(tracks[1].id).classification.energy,4);
 assert.equal(w.catalog.listTracks({function:'Levantar'}).total,1);
});
test('una verificación durante el trabajo tiene prioridad sobre la propuesta automática',async t=>{
 const w=await workspace(t,{files:1});await scanLibrary(w);w.db.prepare('UPDATE tracks SET audio_analysis_json=NULL').run();const track=w.catalog.allTracks()[0];
 const result=await enrichLibrary({...w,analyze:async()=>{w.catalog.saveClassification(track.id,classification({genres:['Rock'],energy:2}));return audio();}});
 assert.equal(result.updated,0);assert.equal(result.verifiedSkipped,1);assert.equal(w.catalog.track(track.id).classification.genres[0],'Rock');assert.equal(w.catalog.track(track.id).classification.energy,2);
});
test('si el archivo cambió desde el inventario no lo clasifica con datos obsoletos',async t=>{
 const w=await workspace(t,{files:1});await scanLibrary(w);await appendFile(path.join(w.source,'tema-1.mp3'),'changed');let calls=0;
 const r=await enrichLibrary({...w,analyze:async()=>{calls++;return audio();}});assert.equal(r.changedSkipped,1);assert.equal(r.updated,0);assert.equal(calls,0);
});
test('filtros por etiquetas especiales y recuentos reflejan propuestas sin verificarlas',async t=>{
 const w=await workspace(t,{files:1});await scanLibrary(w);const track=w.catalog.allTracks()[0];w.db.prepare('UPDATE tracks SET artist=?,title=? WHERE id=?').run('Don Omar','Danza Kuduro',track.id);
 w.catalog.refreshProposals();const filtered=w.catalog.listTracks({tag:'Imprescindible'});assert.equal(filtered.total,1);assert.equal(filtered.tracks[0].verified,false);assert.equal(w.catalog.stats().tagCounts.find(x=>x.name==='Imprescindible').count,1);
});


test('las listas por función y etiqueta aprovechan la clasificación persistida',async t=>{
 const w=await workspace(t,{files:1});await scanLibrary(w);const track=w.catalog.allTracks()[0];w.catalog.saveClassification(track.id,classification({functions:['Calentar'],tags:['Comodín']}));
 const warm=w.catalog.savePlaylist({name:'Llegada',date:'2026-12-31',intent:'Calentamiento'});
 const wild=w.catalog.savePlaylist({name:'Rescate',date:'2026-12-31',intent:'Comodines'});
 assert.equal(w.catalog.recommendations(warm.id)[0].id,track.id);assert.match(w.catalog.recommendations(warm.id)[0].reasons[0],/Función verificada/);
 assert.equal(w.catalog.recommendations(wild.id)[0].id,track.id);assert.match(w.catalog.recommendations(wild.id)[0].reasons[0],/Etiqueta verificada/);
});
