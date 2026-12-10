import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const load=async file=>(await readFile(new URL('../'+file,import.meta.url),'utf8')).replaceAll('\r\n','\n');
test('la distribución usa un allowlist sin música ni catálogos y artefactos separados',async()=>{
 const c=JSON.parse(await load('build/electron-builder.json'));
 assert.ok(c.files.includes('app/**/*'));assert.ok(c.files.includes('desktop/**/*'));assert.ok(!c.files.some(p=>['**/*','src/**/*','data/**/*'].includes(p)));assert.equal(c.extraResources[0].from,'build/vendor/media');assert.notEqual(c.nsis.artifactName,c.portable.artifactName);assert.equal(c.nsis.perMachine,false);assert.ok(c.extraResources.some(file=>file.from==='docs/third-party-notices.md'&&file.to==='THIRD_PARTY_NOTICES.md'));
});
test('CI construye y prueba los descargables nativos antes de publicar y adjunta fuentes',async()=>{
 const workflow=await load('.github/workflows/desktop.yml');assert.match(workflow,/windows-2022/);assert.match(workflow,/ubuntu-22.04/);assert.match(workflow,/needs: build/);assert.match(workflow,/Smoke-test actual Windows portable/);assert.match(workflow,/Smoke-test actual Linux AppImage/);assert.match(workflow,/ffmpeg-8.1.3-source/);assert.ok(!workflow.includes('--no-sandbox'));
 const build=await load('scripts/build-ffmpeg.sh');assert.match(build,/--disable-gpl/);assert.match(build,/--disable-nonfree/);assert.match(build,/COPYING.LGPLv2.1/);assert.ok(!build.includes('--enable-gpl'));
});

test('las pruebas nativas descubren el archivo generado sin suponer el alias x64/x86_64',async()=>{const workflow=await load('.github/workflows/desktop.yml');assert.match(workflow,/images=\(dist\/La-Previa-\*\.AppImage\)/);assert.match(workflow,/Get-ChildItem dist\/La-Previa-\*-Portable\.exe/);assert.ok(!workflow.includes('linux-x64.AppImage'));});

test('Windows recibe la misma fuente verificada por firma en lugar de una descarga independiente',async()=>{const workflow=await load('.github/workflows/desktop.yml');assert.match(workflow,/needs: sources/);assert.match(workflow,/name: verified-ffmpeg-source/);assert.match(workflow,/VALIDSIG/);assert.match(await load('scripts/fetch-ffmpeg.mjs'),/AbortSignal.timeout\(90000\)/);});

test('el artefacto de fuentes incluye explícitamente los dos archivos de .build',async()=>{const workflow=await load('.github/workflows/desktop.yml');assert.match(workflow,/name: verified-ffmpeg-source\n\s+include-hidden-files: true/);assert.match(workflow,/\.build\/ffmpeg\/ffmpeg-8.1.3.tar.xz.asc/);});

test('la extracción usa un archivo relativo y un límite de tiempo para ser portable',async()=>{const{extractFFmpeg}=await import('../scripts/fetch-ffmpeg.mjs');const path=await import('node:path');const base=path.resolve('archivos con espacios');let call;extractFFmpeg(path.join(base,'ffmpeg.tar.xz'),base,(...args)=>{call=args;},'linux');assert.equal(call[0],'tar');assert.deepEqual(call[1],['-xf','ffmpeg.tar.xz']);assert.equal(call[2].cwd,base);assert.equal(call[2].timeout,180000);});

test('Windows extrae xz y tar con 7-Zip, sin invocar el tar que se bloquea en el runner',async()=>{const{extractFFmpegWindows}=await import('../scripts/fetch-ffmpeg.mjs');const calls=[];extractFFmpegWindows('D:\\a\\ffmpeg.tar.xz','D:\\a',(...args)=>calls.push(args),'C:\\Program Files');assert.equal(calls.length,2);assert.equal(calls[0][0],'C:\\Program Files\\7-Zip\\7z.exe');assert.equal(calls[0][1][1],'ffmpeg.tar.xz');assert.equal(calls[1][1][1],'ffmpeg.tar');assert.ok(calls.every(c=>c[1].includes('-y')));});

test('CI valida SemVer antes de descargar y publica con el helper sin prefijo de producto',async()=>{const workflow=await load('.github/workflows/desktop.yml');assert.ok(workflow.indexOf('node scripts/release.mjs validate')<workflow.indexOf('node scripts/fetch-ffmpeg.mjs'));assert.match(workflow,/node scripts\/release.mjs publish release-assets docs\/release-notes.md/);assert.ok(!workflow.includes('--title "La Previa'));});


test('la prueba nativa exige exportación real y diagnóstico sin datos del catálogo',async()=>{
 const main=await load('desktop/main.mjs'),runner=await load('scripts/smoke-desktop.mjs');assert.match(main,/request\('\/api\/export\/preview'/);assert.match(main,/request\('\/api\/export\/execute'/);assert.match(main,/request\('\/api\/diagnostics'/);assert.match(main,/track.id,track.path,list.name,runtime.api.token/);assert.match(runner,/report.exported!==1/);assert.match(runner,/report.diagnostics!==true/);
});

test('los lockfiles fijan cross-spawn corregido sin la versión vulnerable de compilación',async()=>{
 const npm=JSON.parse(await load('package-lock.json')),dependency=npm.packages['node_modules/cross-spawn'],pnpm=await load('pnpm-lock.yaml');
 assert.equal(dependency.version,'7.1.2');assert.ok(pnpm.includes('cross-spawn@'+dependency.version));assert.ok(pnpm.includes(dependency.integrity));assert.ok(!pnpm.includes('cross-spawn@7.0.6'));assert.ok(!pnpm.includes('cross-spawn: 7.0.6'));
});


test('la prueba nativa exige decodificar MP3 y probar controles reales del renderer',async()=>{
 const main=await load('desktop/main.mjs'),runner=await load('scripts/smoke-desktop.mjs'),smoke=await load('desktop/playback-smoke.mjs');assert.match(main,/await verifyPlayback/);assert.match(runner,/test\/fixtures\/playback.mp3/);assert.match(runner,/report.playback/);assert.match(smoke,/executeJavaScript/);assert.match(smoke,/audio.currentTime>0.08/);assert.match(smoke,/audio.readyState>=2/);assert.match(smoke,/audio.seeking/);assert.match(smoke,/player-next/);assert.match(smoke,/player-previous/);assert.match(smoke,/player-stop/);assert.ok(!smoke.includes('autoplay-policy'));assert.ok(!smoke.includes('no-sandbox'));
});

test('npm y pnpm fijan las herramientas de empaquetado corregidas sin relajar políticas de suministro',async()=>{
 const pkg=JSON.parse(await load('package.json')),lock=JSON.parse(await load('package-lock.json')),pnpm=await load('pnpm-lock.yaml'),settings=await load('pnpm-workspace.yaml');
 for(const [name,version] of [['minimatch','11.0.10'],['tar','8.0.2'],['glob','14.0.6']]){const entries=Object.entries(lock.packages).filter(([location,entry])=>location.endsWith('/'+name)&&(name!=='minimatch'||Number(entry.version.split('.')[0])>=7));assert.ok(entries.length);for(const [,entry] of entries){assert.equal(entry.version,version);assert.ok(entry.integrity.startsWith('sha512-'));assert.ok(pnpm.includes(entry.integrity));}assert.ok(pnpm.includes(name+'@'+version+':'));}
 assert.equal(pkg.overrides['minimatch@>=7.0.0 <11.0.10'],'11.0.10');assert.equal(pkg.overrides['tar@<8.0.2'],'8.0.2');assert.equal(pkg.overrides.glob,'14.0.6');assert.match(settings,/'minimatch@>=7.0.0 <11.0.10': 11.0.10/);assert.match(settings,/'tar@<8.0.2': 8.0.2/);assert.match(settings,/glob: 14.0.6/);assert.ok(!settings.includes('minimumReleaseAgeExclude'));assert.ok(!pkg.pnpm);
 assert.ok(!pnpm.includes('tar@7.'));assert.ok(!pnpm.includes('minimatch@10.'));assert.ok(!pnpm.includes('minimatch@9.'));
});
