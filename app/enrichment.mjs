import { realpath, stat } from 'node:fs/promises';
import { safeSource } from './exporter.mjs';
import { safeAnalyzeAudio, AUDIO_ANALYSIS_VERSION } from './audio-analysis.mjs';
import { classify, CLASSIFIER_VERSION } from './classifier.mjs';
export async function enrichLibrary({catalog,source,onProgress=()=>{},analyze=safeAnalyzeAudio}) {
 const db=catalog.db,root=await realpath(source);
 const registered=db.prepare("SELECT value FROM settings WHERE key='source_root'").get()?.value;
 if(registered && registered!==root)throw new Error('La base de datos pertenece a otra fuente.');
 const tracks=catalog.allTracks(),learned=catalog.learnedRules();
 const progress={running:true,total:tracks.length,processed:0,updated:0,analyzed:0,cached:0,verifiedSkipped:0,unavailableSkipped:0,changedSkipped:0,audioUnavailable:0,current:'',startedAt:new Date().toISOString()};
 let cursor=0;onProgress({...progress});
 async function worker(){
  while(cursor<tracks.length){
   const t=tracks[cursor++];progress.current=t.title;
   if(t.verified){progress.verifiedSkipped++;progress.processed++;onProgress({...progress});continue;}
   if(t.error||t.missing){progress.unavailableSkipped++;progress.processed++;onProgress({...progress});continue;}
   let file,info;
   try{file=await safeSource(root,t.path);info=await stat(file);}catch{progress.unavailableSkipped++;progress.processed++;onProgress({...progress});continue;}
   const raw=db.prepare('SELECT mtime FROM tracks WHERE id=?').get(t.id);
   if(info.size!==t.size||info.mtimeMs!==raw.mtime){progress.changedSkipped++;progress.processed++;onProgress({...progress});continue;}
   let audio=t.audio_analysis;
   if(audio?.version===AUDIO_ANALYSIS_VERSION&&audio.sourceSha256===t.sha256&&audio.sourceMtimeMs===info.mtimeMs&&audio.sourceSize===info.size&&audio.status!=='unavailable')progress.cached++;
   else {audio=await analyze(file,t.duration);progress.analyzed++;}
   Object.assign(audio,{sourceSha256:t.sha256,sourceSize:info.size,sourceMtimeMs:info.mtimeMs});
   if(audio.status!=='ok')progress.audioUnavailable++;
   const after=await stat(file),current=db.prepare('SELECT verified_json,mtime,size,sha256 FROM tracks WHERE id=?').get(t.id);
   if(after.size!==info.size||after.mtimeMs!==info.mtimeMs||current.mtime!==info.mtimeMs||current.sha256!==t.sha256){progress.changedSkipped++;}
   else if(current.verified_json){progress.verifiedSkipped++;}
   else {
    const proposal=classify({...t,audio_analysis:audio},learned);
    const result=db.prepare('UPDATE tracks SET audio_analysis_json=?,proposal_json=?,updated_at=? WHERE id=? AND verified_json IS NULL')
     .run(JSON.stringify(audio),JSON.stringify(proposal),new Date().toISOString(),t.id);
    progress.updated+=Number(result.changes);
   }
   progress.processed++;onProgress({...progress});
  }
 }
 await Promise.all(Array.from({length:4},worker));
 Object.assign(progress,{running:false,current:'',finishedAt:new Date().toISOString(),classifierVersion:CLASSIFIER_VERSION});
 db.prepare("INSERT INTO settings(key,value) VALUES('last_classification',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(progress.finishedAt);
 const report={...progress,stats:catalog.stats()};
 db.prepare("INSERT INTO settings(key,value) VALUES('classification_report',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(JSON.stringify(report));
 onProgress({...progress});return report;
}
