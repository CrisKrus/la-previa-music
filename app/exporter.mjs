import path from 'node:path';
import { createReadStream } from 'node:fs';
import { realpath, stat, lstat, mkdir, copyFile, writeFile, readFile, rename, statfs } from 'node:fs/promises';
import { constants } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { inside } from './path-safety.mjs';
import { inspectExportSource } from './export-validation.mjs';
export const safeName = name => {
  const chars=Array.from(String(name).normalize('NFC').replace(/[<>:"/\\|?*\x00-\x1F]/g,'-').replace(/\s+/g,' ').replace(/^[. ]+|[. ]+$/g,'')).slice(0,110);
  // Leave room for numbering, dates, identifiers and extensions on common USB filesystems.
  while(Buffer.byteLength(chars.join(''),'utf8')>160) chars.pop();
  return chars.join('').replace(/[. ]+$/g,'') || 'Sin nombre';
};
const exportError=(code,message)=>Object.assign(new Error(message),{code});
const fileHash=file=>new Promise((resolve,reject)=>{const hash=createHash('sha256');const stream=createReadStream(file);stream.on('data',chunk=>hash.update(chunk));stream.on('error',reject);stream.on('end',()=>resolve(hash.digest('hex')));});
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
  constructor(catalog, source, {diagnostics,copyFile:copy=copyFile,writeFile:write=writeFile}={}) {this.diagnostics=diagnostics;this.catalog=catalog;this.source=source;this.copyFile=copy;this.writeFile=write;this.plans=new Map();this.job={running:false,status:'idle'};this.cancelRequested=false;}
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
    let progress=null;
    try { progress=JSON.parse(await readFile(path.join(dest,root,'.la-previa-progress.json'),'utf8')); } catch(e) { if(e.code!=='ENOENT' && !(e instanceof SyntaxError)) throw e; }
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
    let resumable=false, completed=[];
    const signature=this.signature(lists);
    if(progress && progress.version===1 && progress.destination===dest && progress.root===root && progress.signature===signature && progress.state==='interrupted' && Array.isArray(progress.completed)) {
      const expected=files.map(f=>({trackId:f.trackId,relative:f.relative,size:f.size,mtime:f.mtime}));
      const samePlan=JSON.stringify(progress.files)===JSON.stringify(expected);
      if(samePlan) {
        const valid=[];
        for(const item of progress.completed) {
          const file=files.find(f=>f.relative===item.relative);
          if(!file || !item.sha256) continue;
          try { if(await fileHash(path.join(dest,file.relative))===item.sha256 && item.sha256===this.catalog.track(file.trackId).sha256) valid.push(item); } catch {}
        }
        completed=valid;resumable=valid.length>0;
        const validPaths=new Set(valid.map(item=>item.relative));
        for(let i=conflicts.length-1;i>=0;i--) if(validPaths.has(conflicts[i])) conflicts.splice(i,1);
      }
    }
    const bytes=files.reduce((sum,f)=>sum+f.size,0);
    const fs=await statfs(dest); const free=fs.bavail*fs.bsize;
    const token=randomUUID();
    const plan={token,scope,id,destination:dest,root,files,lists:lists.map(l=>({id:l.id,name:l.name,date:l.date})),bytes,free,
      conflicts,sourceIssues,unavailable:[...new Set(unavailable)],canExport:!conflicts.length && !unavailable.length && free>=bytes+1024*1024,
      signature,resumable,completed,createdAt:Date.now()};
    this.diagnostics?.record('export_preview',plan);
    this.plans.set(token,plan);
    for(const [key,p] of this.plans) if(Date.now()-p.createdAt>15*60*1000) this.plans.delete(key);
    return this.publicPlan(plan);
  }
  publicPlan(plan) {
    const {signature,createdAt,...rest}=plan;
    return {...rest,files:plan.files.map(({source,mtime,...f})=>f)};
  }
  async saveProgress(plan,state,completed) {
    const root=path.join(plan.destination,plan.root);await mkdir(root,{recursive:true});
    const value={version:1,state,destination:plan.destination,root:plan.root,signature:plan.signature,files:plan.files.map(f=>({trackId:f.trackId,relative:f.relative,size:f.size,mtime:f.mtime})),completed};
    const target=path.join(root,'.la-previa-progress.json'),temporary=target+'.'+randomUUID()+'.tmp';
    await this.writeFile(temporary,JSON.stringify(value),{flag:'wx'});await rename(temporary,target);
  }
  async execute(token) {
    if(this.job.running || this.starting) throw exportError('EXPORT_BUSY','Ya hay una exportación en curso.');
    this.starting=true;this.cancelRequested=false;
    try {
    const plan=this.plans.get(token);
    if(!plan || Date.now()-plan.createdAt>15*60*1000) throw exportError('EXPORT_PREVIEW_EXPIRED','La vista previa ha caducado. Genera otra.');
    if(!plan.canExport) throw exportError('EXPORT_BLOCKED','Resuelve los conflictos de la vista previa antes de exportar.');
    if(this.signature(this.lists(plan.scope,plan.id))!==plan.signature) throw exportError('EXPORT_SELECTION_CHANGED','La selección ha cambiado. Genera una nueva vista previa.');
    const fresh=await this.preview({scope:plan.scope,id:plan.id,destination:plan.destination});
    this.plans.delete(fresh.token);
    if(!fresh.canExport || fresh.destination!==plan.destination || fresh.root!==plan.root) throw exportError('EXPORT_REVALIDATION_FAILED','El destino o los archivos han cambiado. Genera otra vista previa.');
    this.plans.delete(token);
    if(this.cancelRequested){
      this.job={running:false,status:'cancelled',cancelled:true,total:plan.files.length,copied:0,bytes:0,errors:[],destination:path.join(plan.destination,plan.root),finishedAt:new Date().toISOString(),message:'Copia cancelada antes de iniciar; no se escribió ningún archivo.'};
      this.diagnostics?.record('export_cancelled',this.job);return {...this.job};
    }
    this.job={running:true,status:'running',cancelRequested:false,finalizing:false,total:plan.files.length,copied:0,bytes:0,errors:[],destination:path.join(plan.destination,plan.root),startedAt:new Date().toISOString()};
    this.diagnostics?.record('export_started',this.job);
    this.pending=this.copy(plan).catch(e=>{this.diagnostics?.record('export_failed',{...this.job,code:e.code});this.job.errors.push(`${e.code||'ERROR'}: Error al preparar la copia.`);this.job.running=false;this.job.status='failed';});
    return {...this.job};
    } finally { this.starting=false; }
  }
  cancel() {
    if(this.starting && !this.job.running){
      this.cancelRequested=true;
      return {accepted:true,status:'cancelling',message:'La cancelación se aplicará antes de iniciar la copia.'};
    }
    if(!this.job.running)return {accepted:false,status:this.job.status||'idle',message:'No hay una copia en curso que se pueda cancelar.'};
    if(this.job.finalizing)return {accepted:false,status:'finalizing',message:'La copia está terminando; ya no se puede cancelar.'};
    if(this.cancelRequested)return {accepted:true,status:'cancelling',message:'La cancelación ya está solicitada.'};
    this.cancelRequested=true;this.job.cancelRequested=true;this.job.status='cancelling';
    return {accepted:true,status:'cancelling',message:'Se terminará el archivo que ya se está copiando y no empezarán más.'};
  }
  async copy(plan) {
    try {
      const completed=[...(plan.completed||[])];
      const completedPaths=new Set(completed.map(item=>item.relative));
      if(!completed.length) await this.saveProgress(plan,'interrupted',completed);
      this.job.copied=completed.length;
      this.job.bytes=completed.reduce((sum,item)=>sum+(plan.files.find(f=>f.relative===item.relative)?.size||0),0);
      for(const file of plan.files) {
        if(completedPaths.has(file.relative)) continue;
        if(this.cancelRequested)throw exportError('EXPORT_CANCELLED','La exportación se canceló.');
        const currentSource=await safeSource(this.source,this.catalog.track(file.trackId).path);
        const info=await stat(currentSource);
        if(currentSource!==file.source || info.size!==file.size || info.mtimeMs!==file.mtime) throw exportError('SOURCE_CHANGED_DURING_COPY',`El archivo «${file.title}» ha cambiado. Se ha detenido la copia.`);
        await checkParents(plan.destination,file.relative);
        const target=path.join(plan.destination,file.relative);
        if(inside(await realpath(this.source),target)) throw new Error('Destino no permitido.');
        await mkdir(path.dirname(target),{recursive:true});
        if(this.cancelRequested)throw exportError('EXPORT_CANCELLED','La exportación se canceló.');
        await this.copyFile(currentSource,target,constants.COPYFILE_EXCL);
        this.job.copied++; this.job.bytes+=file.size;
        completed.push({relative:file.relative,sha256:await fileHash(target)});completedPaths.add(file.relative);await this.saveProgress(plan,'interrupted',completed);
        if(this.cancelRequested)throw exportError('EXPORT_CANCELLED','La exportación se canceló.');
      }
      for(const list of plan.lists) {
        if(this.cancelRequested)throw exportError('EXPORT_CANCELLED','La exportación se canceló.');
        const files=plan.files.filter(f=>f.playlistId===list.id);
        if(!files.length) continue;
        const folder=path.dirname(files[0].relative);
        const m3u='#EXTM3U\n'+files.map(f=>path.basename(f.relative)).join('\n')+'\n';
        const playlistPath=path.join(folder,'La Previa.m3u8');
        await checkParents(plan.destination,playlistPath);
        await this.writeFile(path.join(plan.destination,playlistPath),m3u,{flag:'wx'});
      }
      if(this.cancelRequested)throw exportError('EXPORT_CANCELLED','La exportación se canceló.');
      const manifest=path.join(plan.root,`la-previa-${randomUUID()}.json`);
      await checkParents(plan.destination,manifest);
      this.job.finalizing=true;this.job.status='finalizing';
      await this.writeFile(path.join(plan.destination,manifest),JSON.stringify({exportedAt:new Date().toISOString(),lists:plan.lists,files:plan.files.map(({source,mtime,...f})=>f)},null,2),{flag:'wx'});
      await this.saveProgress(plan,'completed',completed);
    } catch(e) {
      if(e.code==='EXPORT_CANCELLED'){
        this.job.cancelled=true;this.job.status='cancelled';this.job.message=`Copia cancelada. Se conservaron ${this.job.copied} archivos completos; revisa también el archivo que estaba en curso.`;
        this.diagnostics?.record('export_cancelled',this.job);
      }else{
        this.job.status='failed';this.diagnostics?.record('export_failed',{...this.job,code:e.code});this.job.errors.push(`${e.code||'ERROR'}: Error durante la copia. Las copias completadas y cualquier archivo parcial se conservan; no se ha borrado ni sobrescrito ningún archivo.`);
      }
    }
    if(!this.job.errors.length&&!this.job.cancelled){this.job.status='completed';this.diagnostics?.record('export_finished',this.job);}
    this.job.running=false;this.job.finalizing=false;this.job.finishedAt=new Date().toISOString();
    return this.job;
  }
}
