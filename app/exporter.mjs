import path from 'node:path';
import { realpath, stat, lstat, mkdir, copyFile, writeFile, statfs } from 'node:fs/promises';
import { constants } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { inspectExportSource } from './export-validation.mjs';
export const safeName = name => {
  const chars=Array.from(String(name).normalize('NFC').replace(/[<>:"/\\|?*\x00-\x1F]/g,'-').replace(/\s+/g,' ').replace(/^[. ]+|[. ]+$/g,'')).slice(0,110);
  // Leave room for numbering, dates, identifiers and extensions on common USB filesystems.
  while(Buffer.byteLength(chars.join(''),'utf8')>160) chars.pop();
  return chars.join('').replace(/[. ]+$/g,'') || 'Sin nombre';
};
const exportError=(code,message)=>Object.assign(new Error(message),{code});
const inside = (root, value) => value === root || value.startsWith(root + path.sep);
export async function safeSource(source, relative) {
  const root=await realpath(source), file=await realpath(path.resolve(root,relative));
  if(!inside(root,file) || file===root) throw Object.assign(new Error('Ruta de origen no permitida.'),{code:'SOURCE_OUTSIDE_LIBRARY'});
  return file;
}
async function checkParents(destination, relative) {
  const parts=relative.split(path.sep); let current=destination;
  for(const part of parts) {
    current=path.join(current,part);
    try { const s=await lstat(current); if(s.isSymbolicLink()) throw new Error('El destino contiene enlaces simbólicos. Elige otra carpeta.'); }
    catch(e) { if(e.code!=='ENOENT') throw e; }
  }
}
export class Exporter {
  constructor(catalog, source, {diagnostics}={}) {this.diagnostics=diagnostics;this.catalog=catalog;this.source=source;this.plans=new Map();this.job={running:false};}
  signature(lists) {return createHash('sha256').update(JSON.stringify(lists.map(l=>({id:l.id,name:l.name,date:l.date,tracks:l.tracks.map(t=>[t.id,t.path,t.size,t.sha256,t.missing,t.error])})))).digest('hex');}
  lists(scope,id) {
    if(scope==='playlist') return [this.catalog.playlist(id)];
    if(scope==='event') {
      if(!this.catalog.events().some(e=>e.id===id)) throw new Error('Fiesta no encontrada.');
      return this.catalog.playlistsForEvent(id).map(p=>this.catalog.playlist(p.id));
    }
    throw new Error('Selecciona una fiesta o lista para exportar.');
  }
  async preview({scope,id,destination}) {
    if(typeof destination!=='string' || !path.isAbsolute(destination)) throw new Error('Selecciona un directorio de destino absoluto.');
    const dest=await realpath(destination), source=await realpath(this.source);
    if(inside(source,dest)) throw new Error('No puedes exportar dentro de la biblioteca original.');
    if(!(await stat(dest)).isDirectory()) throw new Error('El destino debe ser un directorio.');
    const lists=this.lists(scope,id);
    if(!lists.some(l=>l.tracks.length)) throw new Error('La selección no contiene canciones.');
    const files=[], conflicts=[], unavailable=[], sourceIssues=[], seen=new Set();
    const event=scope==='event'?this.catalog.events().find(e=>e.id===id):null;
    const root=event?`${event.date} - ${safeName(event.name)}`:`${lists[0].date} - ${safeName(lists[0].name)}`;
    for(const list of lists) {
      const folder=event?path.join(root,`${list.date} - ${safeName(list.name)} [${list.id.slice(0,6)}]`):root;
      if(list.tracks.length) {
        const m3u=path.join(folder,'La Previa.m3u8');
        await checkParents(dest,m3u);
        try {await lstat(path.join(dest,m3u));conflicts.push(m3u);} catch(e) {if(e.code!=='ENOENT') throw e;}
      }
      for(const [i,t] of list.tracks.entries()) {
        const relative=path.join(folder,`${String(i+1).padStart(3,'0')} - ${safeName(`${t.artist} - ${t.title}`)} [${t.id.slice(0,6)}]${path.extname(t.path).toLowerCase()}`);
        const original=this.catalog.db.prepare('SELECT mtime FROM tracks WHERE id=?').get(t.id);
        const {file,info,issue}=await inspectExportSource(source,t,original,safeSource);
        if(issue){unavailable.push(t.title);sourceIssues.push({trackId:t.id,title:t.title,...issue});}
        await checkParents(dest,relative);
        try {await lstat(path.join(dest,relative)); conflicts.push(relative);} catch(e) {if(e.code!=='ENOENT') throw e;}
        if(seen.has(relative.toLowerCase())) conflicts.push(relative+' (nombre duplicado)');
        seen.add(relative.toLowerCase());
        files.push({trackId:t.id,title:t.title,artist:t.artist,relative,source:file,size:t.size,mtime:info?.mtimeMs,playlistId:list.id});
      }
    }
    const bytes=files.reduce((sum,f)=>sum+f.size,0);
    const fs=await statfs(dest); const free=fs.bavail*fs.bsize;
    const token=randomUUID();
    const plan={token,scope,id,destination:dest,root,files,lists:lists.map(l=>({id:l.id,name:l.name,date:l.date})),bytes,free,
      conflicts,sourceIssues,unavailable:[...new Set(unavailable)],canExport:!conflicts.length && !unavailable.length && free>=bytes+1024*1024,
      signature:this.signature(lists),createdAt:Date.now()};
    this.diagnostics?.record('export_preview',plan);
    this.plans.set(token,plan);
    for(const [key,p] of this.plans) if(Date.now()-p.createdAt>15*60*1000) this.plans.delete(key);
    return this.publicPlan(plan);
  }
  publicPlan(plan) {
    const {signature,createdAt,...rest}=plan;
    return {...rest,files:plan.files.map(({source,mtime,...f})=>f)};
  }
  async execute(token) {
    if(this.job.running || this.starting) throw exportError('EXPORT_BUSY','Ya hay una exportación en curso.');
    this.starting=true;
    try {
    const plan=this.plans.get(token);
    if(!plan || Date.now()-plan.createdAt>15*60*1000) throw exportError('EXPORT_PREVIEW_EXPIRED','La vista previa ha caducado. Genera otra.');
    if(!plan.canExport) throw exportError('EXPORT_BLOCKED','Resuelve los conflictos de la vista previa antes de exportar.');
    if(this.signature(this.lists(plan.scope,plan.id))!==plan.signature) throw exportError('EXPORT_SELECTION_CHANGED','La selección ha cambiado. Genera una nueva vista previa.');
    const fresh=await this.preview({scope:plan.scope,id:plan.id,destination:plan.destination});
    this.plans.delete(fresh.token);
    if(!fresh.canExport || fresh.destination!==plan.destination || fresh.root!==plan.root) throw exportError('EXPORT_REVALIDATION_FAILED','El destino o los archivos han cambiado. Genera otra vista previa.');
    this.plans.delete(token);
    this.job={running:true,total:plan.files.length,copied:0,bytes:0,errors:[],destination:path.join(plan.destination,plan.root),startedAt:new Date().toISOString()};
    this.diagnostics?.record('export_started',this.job);
    this.pending=this.copy(plan).catch(e=>{this.diagnostics?.record('export_failed',{...this.job,code:e.code});this.job.errors.push(e.message);this.job.running=false;});
    return {...this.job};
    } finally { this.starting=false; }
  }
  async copy(plan) {
    try {
      for(const file of plan.files) {
        const currentSource=await safeSource(this.source,this.catalog.track(file.trackId).path);
        const info=await stat(currentSource);
        if(currentSource!==file.source || info.size!==file.size || info.mtimeMs!==file.mtime) throw exportError('SOURCE_CHANGED_DURING_COPY',`El archivo «${file.title}» ha cambiado. Se ha detenido la copia.`);
        await checkParents(plan.destination,file.relative);
        const target=path.join(plan.destination,file.relative);
        if(inside(await realpath(this.source),target)) throw new Error('Destino no permitido.');
        await mkdir(path.dirname(target),{recursive:true});
        await copyFile(currentSource,target,constants.COPYFILE_EXCL);
        this.job.copied++; this.job.bytes+=file.size;
      }
      for(const list of plan.lists) {
        const files=plan.files.filter(f=>f.playlistId===list.id);
        if(!files.length) continue;
        const folder=path.dirname(files[0].relative);
        const m3u='#EXTM3U\n'+files.map(f=>path.basename(f.relative)).join('\n')+'\n';
        const playlistPath=path.join(folder,'La Previa.m3u8');
        await checkParents(plan.destination,playlistPath);
        await writeFile(path.join(plan.destination,playlistPath),m3u,{flag:'wx'});
      }
      const manifest=path.join(plan.root,`la-previa-${randomUUID()}.json`);
      await checkParents(plan.destination,manifest);
      await writeFile(path.join(plan.destination,manifest),JSON.stringify({exportedAt:new Date().toISOString(),lists:plan.lists,files:plan.files.map(({source,mtime,...f})=>f)},null,2),{flag:'wx'});
    } catch(e) {this.diagnostics?.record('export_failed',{...this.job,code:e.code});this.job.errors.push(`${e.message} Las copias completadas se conservan; no se ha borrado ni sobrescrito ningún archivo.`);}
    if(!this.job.errors.length)this.diagnostics?.record('export_finished',this.job);
    this.job.running=false;this.job.finishedAt=new Date().toISOString();
    return this.job;
  }
}
