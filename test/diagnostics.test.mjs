import test from 'node:test';
import assert from 'node:assert/strict';
import { Diagnostics, APP_VERSION, diagnosticOperation } from '../app/diagnostics.mjs';

test('informe acotado proyecta campos seguros y nunca conserva datos crudos',()=>{
 const log=new Diagnostics(),secret='C:\\Users\\privado\\tema secreto.mp3';
 log.record('api_error',{operation:secret,code:secret,message:secret,path:secret,token:secret});
 log.record('export_preview',{canExport:false,files:[{source:secret,title:secret}],conflicts:[secret],free:0,bytes:100,sourceIssues:[{title:secret,trackId:secret,reason:'access_denied',code:'EACCES'},{reason:secret,code:secret}]});
 log.record('export_failed',{copied:1,total:2,code:'ENOSPC',errors:[secret]});
 log.record('scan_finished',{total:4,processed:4,imported:2,unchanged:1,errors:1,current:secret,error:secret});
 log.record(secret,{message:secret});
 const report=log.report(),serialized=JSON.stringify(report);assert.equal(report.app.version,APP_VERSION);assert.equal(report.schemaVersion,1);assert.equal(report.events.length,4);assert.ok(!serialized.includes(secret));assert.ok(!serialized.includes('tema secreto'));assert.ok(!JSON.stringify(log).includes(secret));
 assert.deepEqual(report.events[1].reasons,{access_denied:1});assert.deepEqual(report.events[1].codes,{EACCES:1,UNKNOWN:1});assert.equal(report.events[2].code,'ENOSPC');assert.equal(report.events[0].operation,'unknown');assert.equal(report.events[0].code,'UNKNOWN');
 report.events[1].reasons.access_denied=999;assert.equal(log.report().events[1].reasons.access_denied,1);
 for(let i=0;i<110;i++)log.record('api_error',{operation:'tracks',code:'ENOENT'});
 assert.equal(log.events.length,100);assert.equal(log.report().session.dropped,14);assert.deepEqual(new Diagnostics().report().events,[]);
});
test('las operaciones técnicas no incluyen ids, consultas ni rutas de las peticiones',()=>{
 assert.equal(diagnosticOperation('/api/tracks/identificador-privado'),'tracks');assert.equal(diagnosticOperation('/api/export/preview'),'export_preview');assert.equal(diagnosticOperation('/api/proposals/refresh'),'classification');assert.equal(diagnosticOperation('/api/ruta-privada'),'unknown');
});
