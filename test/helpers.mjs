import { mkdtemp, mkdir, cp, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { openDatabase } from '../app/database.mjs';
import { Catalog } from '../app/catalog.mjs';
import { classify } from '../app/classifier.mjs';
const fixture=fileURLToPath(new URL('./fixtures/tone.mp3',import.meta.url));
export async function workspace(t,{files=2}={}) {
 const root=await mkdtemp(path.join(os.tmpdir(),'la-previa-test-')),source=path.join(root,'source'),destination=path.join(root,'destination');
 await mkdir(source);await mkdir(destination);
 for(let i=0;i<files;i++) await cp(fixture,path.join(source,`tema-${i+1}.mp3`));
 const db=openDatabase(path.join(root,'data','test.sqlite')),catalog=new Catalog(db);
 t.after(async()=>{db.close();await rm(root,{recursive:true,force:true});});
 return {root,source,destination,db,catalog};
}
export function insertTrack(db,id,extra={}) {
 const t={id,path:`${id}.mp3`,title:`Tema ${id}`,artist:'Artista',genre_raw:'Dance',size:100,mtime:123,...extra};
 db.prepare('INSERT INTO tracks(id,path,title,artist,genre_raw,size,mtime,proposal_json,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)').run(t.id,t.path,t.title,t.artist,t.genre_raw,t.size,t.mtime,JSON.stringify(classify(t)),'2026-01-01T12:00:00Z','2026-01-01T12:00:00Z');
 return t;
}
export const classification=(overrides={})=>({genres:['Electrónica'],energy:3,functions:['Activar'],tags:[],notes:'',...overrides});
