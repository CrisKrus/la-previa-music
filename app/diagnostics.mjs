import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import os from 'node:os';

export const APP_VERSION=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
export const SOURCE_REASONS=['not_found','access_denied','busy','read_error','outside_library','not_file','size_changed','content_changed','timestamp_unverified','changed_during_check','marked_missing','scan_error'];
const codes=['ENOENT','ENOTDIR','EACCES','EPERM','EBUSY','EIO','ENODEV','ENXIO','ENOSPC','EEXIST','EROFS','ENAMETOOLONG','ETIMEDOUT','SOURCE_OUTSIDE_LIBRARY','EXPORT_BUSY','EXPORT_PREVIEW_EXPIRED','EXPORT_BLOCKED','EXPORT_SELECTION_CHANGED','EXPORT_REVALIDATION_FAILED','SOURCE_CHANGED_DURING_COPY'];
const operations=['state','tracks','history','jobs','directories','scan','classification','events','playlists','export_preview','export_execute','export_cancel','unknown'];
export const diagnosticCode=code=>codes.includes(code)?code:'UNKNOWN';
export function diagnosticOperation(pathname){
 if(pathname==='/api/export/preview')return 'export_preview';
 if(pathname==='/api/export/execute')return 'export_execute';
 if(pathname==='/api/export/cancel')return 'export_cancel';
 if(pathname.startsWith('/api/proposals/'))return 'classification';
 return ['state','tracks','history','jobs','directories','scan','events','playlists'].find(name=>pathname===`/api/${name}`||pathname.startsWith(`/api/${name}/`))||'unknown';
}
const count=value=>Number.isSafeInteger(value)&&value>=0?Math.min(value,1_000_000_000):0;
const tally=(values,allowed)=>Object.fromEntries(allowed.map(key=>[key,values.filter(v=>v===key).length]).filter(([,n])=>n));

// A strict projection, not redaction of free text. Never retain raw input/errors.
export class Diagnostics {
 constructor(){this.startedAt=new Date().toISOString();this.events=[];this.dropped=0;}
 record(type,input={}){
  let details;
  switch(type){
   case 'api_error':details={operation:operations.includes(input.operation)?input.operation:'unknown',code:diagnosticCode(input.code)};break;
   case 'scan_started':details={};break;
   case 'scan_finished':details=Object.fromEntries(['total','processed','imported','unchanged','errors'].map(k=>[k,count(input[k])]));break;
   case 'scan_failed':details={code:diagnosticCode(input.code)};break;
   case 'export_preview':details={canExport:input.canExport===true,files:count(input.files?.length),conflicts:count(input.conflicts?.length),insufficientSpace:input.free<input.bytes+1024*1024,reasons:tally((input.sourceIssues||[]).map(i=>i.reason),SOURCE_REASONS),codes:tally((input.sourceIssues||[]).map(i=>diagnosticCode(i.code)),[...codes,'UNKNOWN'])};break;
   case 'export_started':case 'export_finished':details={total:count(input.total),copied:count(input.copied)};break;
   case 'export_cancelled':details={total:count(input.total),copied:count(input.copied)};break;
   case 'export_failed':details={total:count(input.total),copied:count(input.copied),code:diagnosticCode(input.code)};break;
   default:return;
  }
  this.events.push({at:new Date().toISOString(),type,...details});
  if(this.events.length>100){this.events.shift();this.dropped++;}
 }
 report(){
  return {schemaVersion:1,reportId:randomUUID(),generatedAt:new Date().toISOString(),app:{version:APP_VERSION},environment:{platform:process.platform,arch:process.arch,osRelease:os.release().match(/^\d+(?:\.\d+){0,3}/)?.[0]||'unknown',node:process.versions.node,electron:process.versions.electron||null,chromium:process.versions.chrome||null},session:{startedAt:this.startedAt,eventLimit:100,dropped:this.dropped},events:structuredClone(this.events)};
 }
}
