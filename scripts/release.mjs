import {execFileSync} from 'node:child_process';
import {readdir,readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const core='(0|[1-9][0-9]*)';
const semver=new RegExp(`^${core}\\.${core}\\.${core}(?:-([0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*))?(?:\\+([0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*))?$`);
export function validateReleaseVersion(tag,version){
 const match=typeof version==='string'&&version.match(semver);
 if(!match||match[4]?.split('.').some(part=>/^[0-9]+$/.test(part)&&part.length>1&&part.startsWith('0')))throw new Error('package.json debe contener una versión SemVer válida.');
 if(tag!==`v${version}`)throw new Error(`El tag debe ser exactamente v${version}, sin prefijos de producto.`);
 return {tag,version,prerelease:Boolean(match[4])};
}
const github=args=>execFileSync('gh',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']});
export async function publishRelease({tag,version,repository,assetsDir,notesFile,run=github,log=console.log}){
 const {prerelease}=validateReleaseVersion(tag,version);
 if(!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository||''))throw new Error('Falta un repositorio GitHub válido.');
 const files=(await readdir(assetsDir,{withFileTypes:true})).filter(entry=>entry.isFile()).map(entry=>path.join(assetsDir,entry.name)).sort();
 if(!files.some(file=>path.basename(file)==='SHA256SUMS.txt'))throw new Error('Falta el manifiesto SHA256SUMS.txt.');
 let existing;
 try{existing=JSON.parse(run(['api',`repos/${repository}/releases/tags/${encodeURIComponent(tag)}`]));}
 catch(error){if(!String(error.stderr||'').includes('(HTTP 404)'))throw error;}
 if(existing&&!existing.draft){log(`La versión ${tag} ya está publicada; no se sustituyen sus descargas.`);return {status:'preserved'};}
 if(!existing)run(['release','create',tag,'--repo',repository,'--verify-tag','--title',tag,'--notes-file',notesFile,'--draft',...(prerelease?['--prerelease']:[])]);
 run(['release','upload',tag,...files,'--repo',repository,'--clobber']);
 run(['release','edit',tag,'--repo',repository,'--title',tag,'--notes-file',notesFile,'--draft=false',`--prerelease=${prerelease}`]);
 log(`Publicada ${tag}.`);return {status:'published'};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const {version}=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
 const tag=process.env.GITHUB_REF_TYPE==='tag'?process.env.GITHUB_REF_NAME:`v${version}`;
 if(process.argv[2]==='validate'){validateReleaseVersion(tag,version);console.log(`SemVer correcto: ${tag}`);}
 else if(process.argv[2]==='publish'){
  if(process.env.GITHUB_REF_TYPE!=='tag')throw new Error('Solo se publica desde un tag.');
  await publishRelease({tag,version,repository:process.env.GITHUB_REPOSITORY,assetsDir:process.argv[3]||'release-assets',notesFile:process.argv[4]||'docs/release-notes.md'});
 }else throw new Error('Uso: node scripts/release.mjs validate|publish [assets] [notas]');
}
