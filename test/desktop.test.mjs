import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {catalogDirectory,readSettings,saveSettings,trustedFrame} from '../desktop/settings.mjs';
test('cada fuente conserva un catálogo independiente fuera del directorio de instalación',()=>{
 const root=path.join(os.tmpdir(),'La Previa'),a=path.resolve('music A'),b=path.resolve('music B');
 assert.equal(catalogDirectory(root,a),catalogDirectory(root,a));assert.notEqual(catalogDirectory(root,a),catalogDirectory(root,b));assert.ok(catalogDirectory(root,a).startsWith(path.join(root,'catalogs')));assert.throws(()=>catalogDirectory('relative',a));
});
test('la configuración de escritorio persiste sin perderse por JSON inválido',async t=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'la-previa-settings-'));t.after(()=>rm(root,{recursive:true,force:true}));const file=path.join(root,'settings.json'),source=path.join(root,'music');
 assert.deepEqual(await readSettings(file),{});await saveSettings(file,{source});assert.deepEqual(await readSettings(file),{source});await writeFile(file,'not JSON');assert.deepEqual(await readSettings(file),{});
});
test('el puente de escritorio solo permite el origen local exacto',()=>{
 assert.equal(trustedFrame({url:'http://127.0.0.1:1234/#library'},'http://127.0.0.1:1234'),true);for(const url of ['http://127.0.0.1:5678','https://evil.example','file:///tmp/a','invalid'])assert.equal(trustedFrame({url},'http://127.0.0.1:1234'),false);
});

test('solo la página fija de reporte puede abrirse en el navegador del sistema',async()=>{
 const {supportIssueUrl,SUPPORT_ISSUE_URL}=await import('../desktop/settings.mjs');assert.equal(supportIssueUrl(SUPPORT_ISSUE_URL),SUPPORT_ISSUE_URL);
 for(const value of ['file:///tmp/privado','javascript:alert(1)','https://evil.example',SUPPORT_ISSUE_URL+'&redirect=https://evil.example','https://github.com/CrisKrus/la-previa-music'])assert.equal(supportIssueUrl(value),null);
});
