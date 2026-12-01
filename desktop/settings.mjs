import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {readFile,mkdir,writeFile,rename} from 'node:fs/promises';
export function catalogDirectory(userData,source){
 if(!path.isAbsolute(userData)||!path.isAbsolute(source))throw new Error('Se necesitan rutas absolutas para el catálogo.');
 return path.join(userData,'catalogs',createHash('sha256').update(source.normalize('NFC')).digest('hex').slice(0,32));
}
export async function readSettings(file){
 try{const value=await readFile(file,'utf8');if(value.length>65536)return {};const data=JSON.parse(value);return typeof data.source==='string'&&path.isAbsolute(data.source)?{source:data.source}:{};}
 catch{return {};}
}
export async function saveSettings(file,{source}){
 if(!path.isAbsolute(source))throw new Error('La fuente debe ser una carpeta absoluta.');
 await mkdir(path.dirname(file),{recursive:true});const temp=file+'.'+randomUUID()+'.tmp';
 await writeFile(temp,JSON.stringify({source},null,2),{mode:0o600});await rename(temp,file);
}
export function trustedFrame(senderFrame,origin){
 try{return !!origin&&new URL(senderFrame?.url).origin===origin;}catch{return false;}
}

// Only this fixed support page may leave the renderer for the system browser.
export const SUPPORT_ISSUE_URL='https://github.com/CrisKrus/la-previa-music/issues/new?template=bug_report.yml';
export const supportIssueUrl=value=>value===SUPPORT_ISSUE_URL?SUPPORT_ISSUE_URL:null;
