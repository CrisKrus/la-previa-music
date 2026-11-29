import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {validateReleaseVersion,publishRelease} from '../scripts/release.mjs';

test('tags y versiones siguen SemVer sin prefijos de producto ni ceros iniciales',()=>{
 for(const version of ['0.2.0','1.0.0','2.12.30','1.0.0-rc.1','1.0.0+build.01'])assert.equal(validateReleaseVersion(`v${version}`,version).version,version);
 for(const version of ['01.2.0','1.02.0','1.2','v1.2.3','1.2.3-01','1.2.3-','1.2.3.4','1.2.3\n'])assert.throws(()=>validateReleaseVersion(`v${version}`,version));
 for(const tag of ['La Previa v0.2.0','0.2.0','v0.2','v0.2.1'])assert.throws(()=>validateReleaseVersion(tag,'0.2.0'));
 assert.equal(validateReleaseVersion('v1.0.0-rc.1','1.0.0-rc.1').prerelease,true);
 assert.equal(validateReleaseVersion('v1.0.0+build.1','1.0.0+build.1').prerelease,false);
});
async function fixture(t){const assetsDir=await mkdtemp(path.join(os.tmpdir(),'la-previa-release-'));t.after(()=>rm(assetsDir,{recursive:true,force:true}));await writeFile(path.join(assetsDir,'SHA256SUMS.txt'),'fixture');await writeFile(path.join(assetsDir,'app.exe'),'fixture');return {tag:'v0.2.0',version:'0.2.0',repository:'CrisKrus/la-previa-music',assetsDir,notesFile:'docs/release-notes.md',log:()=>{}};}
const missing=()=>{throw Object.assign(new Error('Not found'),{stderr:'gh: Not Found (HTTP 404)'});};
test('la publicación nueva sube primero a borrador y usa solo vX.Y.Z como título',async t=>{
 const options=await fixture(t),calls=[];
 const result=await publishRelease({...options,run:args=>{calls.push(args);if(args[0]==='api')missing();return '';}});
 assert.equal(result.status,'published');assert.deepEqual(calls.map(c=>c.slice(0,2)),[['api','repos/CrisKrus/la-previa-music/releases/tags/v0.2.0'],['release','create'],['release','upload'],['release','edit']]);
 assert.ok(calls[1].includes('--draft'));assert.equal(calls[1][calls[1].indexOf('--title')+1],'v0.2.0');assert.ok(calls[3].includes('--draft=false'));assert.ok(calls[3].includes('--prerelease=false'));
});
test('reintentar un borrador recupera los assets sin crear otra release',async t=>{const options=await fixture(t),calls=[];await publishRelease({...options,run:args=>{calls.push(args);return args[0]==='api'?'{"draft":true}':'';}});assert.equal(calls.length,3);assert.equal(calls[1][1],'upload');assert.ok(calls[1].includes('--clobber'));});
test('reintentar una versión pública no sustituye sus descargas',async t=>{const options=await fixture(t),calls=[];const result=await publishRelease({...options,run:args=>{calls.push(args);return '{"draft":false}';}});assert.equal(result.status,'preserved');assert.equal(calls.length,1);});
test('errores de autenticación o servicio no se confunden con una release ausente',async t=>{const options=await fixture(t);for(const status of [401,403,500])await assert.rejects(publishRelease({...options,run:()=>{throw Object.assign(new Error('HTTP '+status),{stderr:`gh: failed (HTTP ${status})`});}}),new RegExp('HTTP '+status));});
test('una prerelease se publica como tal y exige manifiesto de checksums',async t=>{const options=await fixture(t),calls=[];await publishRelease({...options,tag:'v1.0.0-rc.1',version:'1.0.0-rc.1',run:args=>{calls.push(args);if(args[0]==='api')missing();return '';}});assert.ok(calls[1].includes('--prerelease'));assert.ok(calls[3].includes('--prerelease=true'));await rm(path.join(options.assetsDir,'SHA256SUMS.txt'));await assert.rejects(publishRelease({...options,run:()=>assert.fail('no debe llamar a GitHub')}),/SHA256SUMS/);});
