// Isolated render tests, not a browser or a visual-layout verification.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {Player} from '../web/player.js';
const source=(await readFile(new URL('../web/app.js',import.meta.url),'utf8')).replace("import {Player} from './player.js';",'');
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
function element(){const listeners=new Map();return {listeners,scrollTop:0,setAttribute(){},removeAttribute(){},pause(){},load(){},play(){return Promise.resolve();},volume:0.8,currentTime:0,duration:0,focus(){},getBoundingClientRect(){return {top:0};},innerHTML:'',content:'test-token',open:false,hidden:true,id:'',tagName:'BODY',dataset:{},classList:{toggle(){}},addEventListener(type,listener){if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push(listener);},showModal(){this.open=true;},close(){this.open=false;},querySelector(){return null;}};}
async function harness(options={}){
 const nodes=new Map();const get=key=>{if(!nodes.has(key))nodes.set(key,element());return nodes.get(key);};
 const downloads=[];const document={querySelector:get,activeElement:element(),addEventListener(){},body:{append(){},classList:{toggle(){}}},createElement(){const link={click(){downloads.push({href:link.href,download:link.download});},remove(){}};return link;}};
 const location={hash:'#library'},window={addEventListener(){},scrollTo(){}};
 const track={id:'test-track',title:'<script>alert(1)</script>',artist:'Artista & amigos',album:'Álbum',year:2020,duration:180,size:100,bpm:128,path:'test.mp3',status:'pending',verified:false,classification:{genres:['Electrónica'],energy:3,functions:['Activar'],tags:['Comodín'],notes:''},proposal:{confidence:'media',classification:{genres:['Electrónica'],energy:null,functions:[],tags:[],notes:''},evidence:[{reason:'Etiqueta Dance'}]}};
 const state={version:'0.2.0',source:'/music/src',stats:{total:3197,pending:3197,proposed:2535,verified:0,bytes:12000000000,duration:720000,events:1,playlists:1,issues:0,duplicates:0,genres:[{name:'Electrónica',count:152}],decades:[2020],lastScan:'2026-11-27T12:00:00Z',lastClassification:'2026-11-27T12:30:00Z',withEnergy:3197,withFunctions:3197,withTags:59,decisions:0},constants:{genres:['Electrónica','Pop'],functions:['Activar'],tags:['Comodín']},events:[{id:'event',name:'Nochevieja',date:'2026-12-31',audience:'Amigos',notes:'',playlist_count:1,track_count:1,created_at:'2026-11-27T12:00:00Z',updated_at:'2026-11-27T12:00:00Z'}],playlists:[{id:'list',name:'Electrónica',date:'2026-12-30',event_ids:['event','event2'],event_count:2,events:[{id:'event',name:'Nochevieja',date:'2026-12-31'},{id:'event2',name:'Cumpleaños',date:'2027-01-12'}],intent:'Electrónica',track_count:1,duration:180}],scan:{running:false},learnedRules:0};
 state.events.push({id:'event2',name:'Cumpleaños',date:'2027-01-12',playlist_count:1,track_count:1});
 options.configure?.(state);const requests=[];
 const fetch=async (url,init={})=>{requests.push({url,...init});
 const attach=url.match(/^\/api\/events\/([^/]+)\/playlists$/);
 if(attach&&init.method==='POST'){
  if(options.failAttach)return {ok:false,json:async()=>({error:'No se pudo guardar la selección.'})};
  const ids=JSON.parse(init.body).ids;for(const p of state.playlists.filter(p=>ids.includes(p.id))){if(!p.event_ids.includes(attach[1])){p.event_ids.push(attach[1]);p.events.push(state.events.find(e=>e.id===attach[1]));p.event_count=p.event_ids.length;}}
  for(const event of state.events){const lists=state.playlists.filter(p=>p.event_ids.includes(event.id));event.playlist_count=lists.length;event.track_count=lists.reduce((sum,p)=>sum+p.track_count,0);}
  return {ok:true,json:async()=>({event:state.events.find(e=>e.id===attach[1])})};
 }
 return {ok:true,json:async()=>url==='/api/playback'?{url:'/audio/'+'a'.repeat(64),track}:url==='/api/diagnostics'?{schemaVersion:1,app:{version:'0.2.0'},environment:{platform:'win32',arch:'x64'},events:[]}:url==='/api/state'?state:url.startsWith('/api/tracks?')?{tracks:[track],total:1,page:1,limit:40}:url==='/api/jobs'?(options.jobsResponse?.()||{scan:{running:false},exportJob:{running:false}}):url==='/api/export/cancel'?(options.cancelResponse?.()||{accepted:true,status:'cancelling',message:'La cancelación está en curso.'}):url.startsWith('/api/history')?(options.historyPage?.(url)||{history:[],nextCursor:null,hasMore:false}):url==='/api/playlists/list'?{playlist:{...state.playlists[0],tracks:[track]},recommendations:[]}:url==='/api/tracks/test-track'?{track}:{} };};
 const run=new AsyncFunction('document','window','location','fetch','setInterval','setTimeout','clearTimeout','Player',source+'\nreturn {render,eventForm,playlistForm,sharingDialog,editTrack,exportDialog,showExportPreview,showDiagnostics,downloadDiagnostics,esc,eventListBrowserState,eventListBrowserResults,eventListBrowserSelection,handleAction,pollJobs,player,updatePlayer};');
 const app=await run(document,window,location,fetch,()=>0,()=>0,()=>{},Player);return {app,nodes,get,location,state,requests,downloads,document,options};
}
test('renderiza biblioteca realista con estados y escapa metadatos',async()=>{
 const h=await harness();const html=h.get('#main').innerHTML;assert.match(html,/Tu biblioteca/);assert.match(html,/2[.,]?535/);assert.match(html,/Propuesta/);assert.match(html,/Clasificación inicial guardada/);assert.match(html,/data-filter="tag"/);assert.match(html,/function-chip/);assert.match(html,/Comodín/);assert.match(html,/&lt;script&gt;alert/);assert.ok(!html.includes('<script>alert'));assert.ok(!html.includes('undefined'));assert.ok(!html.includes('NaN'));
});
test('fiestas y listas muestran sus fechas, orden y formularios obligatorios',async()=>{
 const h=await harness();h.location.hash='#events';await h.app.render();assert.match(h.get('#main').innerHTML,/31 dic/);
 h.location.hash='#playlists';await h.app.render();assert.match(h.get('#main').innerHTML,/30 dic/);
 h.location.hash='#playlist/list';await h.app.render();assert.match(h.get('#main').innerHTML,/M3U8/);assert.match(h.get('#main').innerHTML,/30 dic/);assert.match(h.get('#main').innerHTML,/data-action="move-up"/);
 h.app.eventForm();assert.match(h.get('#modal').innerHTML,/name="date" type="date" required/);
 h.app.playlistForm(null,'event');assert.match(h.get('#modal').innerHTML,/value="2026-12-31"/);assert.match(h.get('#modal').innerHTML,/name="intent"/);
});
test('el historial añade páginas sin duplicar decisiones y comunica el final',async()=>{
 const row=(id,playlist_name)=>({id,kind:'membership',playlist_name,created_at:'2026-12-10T12:00:00.000Z',after:{},undone_at:null});
 const h=await harness({historyPage:url=>url.includes('cursor=next')?{history:[row('second','Segunda lista')],nextCursor:null,hasMore:false}:{history:[row('first','Primera lista')],nextCursor:'next',hasMore:true}});
 h.location.hash='#history';await h.app.render();
 assert.match(h.get('#main').innerHTML,/Primera lista/);assert.match(h.get('#main').innerHTML,/Cargar más decisiones/);
 await h.app.handleAction('history-more',{dataset:{}});
 const html=h.get('#main').innerHTML;assert.match(html,/Primera lista/);assert.match(html,/Segunda lista/);assert.equal((html.match(/class="activity-item/g)||[]).length,2);assert.ok(!html.includes('Cargar más decisiones'));
 assert.ok(h.requests.some(request=>request.url==='/api/history?limit=50&cursor=next'));
});
test('el banner de copia ofrece cancelar y comunica el estado solicitado',async()=>{
 let cancelling=false;const h=await harness({jobsResponse:()=>({scan:{running:false},exportJob:{running:true,total:4,copied:1,status:cancelling?'cancelling':'running'}}),cancelResponse:()=>{cancelling=true;return {accepted:true,status:'cancelling',message:'La cancelación está en curso.'};}});
 await h.app.pollJobs();assert.match(h.get('#job-banner').innerHTML,/Cancelar copia/);assert.match(h.get('#job-banner').innerHTML,/1\/4/);
 await h.app.handleAction('cancel-export',{dataset:{}});assert.ok(h.requests.some(request=>request.url==='/api/export/cancel'&&request.method==='POST'));
 assert.match(h.get('#job-banner').innerHTML,/Parando tras el archivo actual/);assert.ok(!h.get('#job-banner').innerHTML.includes('Cancelar copia'));
});
test('editor permite verificar propuestas y exportación exige vista previa',async()=>{
 const h=await harness();await h.app.editTrack('test-track');const drawer=h.get('#editor').innerHTML;assert.match(drawer,/Confianza media/);assert.match(drawer,/Aceptar propuesta/);assert.match(drawer,/Guardar y verificar/);assert.match(drawer,/No se deduce de los BPM/);
 h.app.exportDialog('playlist','list');assert.match(h.get('#modal').innerHTML,/Ver antes de copiar/);assert.match(h.get('#modal').innerHTML,/no borrará archivos/);
});


test('la misma lista se muestra en varias fiestas y permite añadir/quitar solo el enlace',async()=>{
 const h=await harness();h.location.hash='#event/event';await h.app.render();let html=h.get('#main').innerHTML;assert.match(html,/Electrónica/);assert.match(html,/Añadir lista existente/);assert.match(html,/Quitar de esta fiesta/);
 h.location.hash='#event/event2';await h.app.render();html=h.get('#main').innerHTML;assert.match(html,/Electrónica/);assert.match(html,/data-event-id="event2"/);
 h.location.hash='#playlist/list';await h.app.render();html=h.get('#main').innerHTML;assert.match(html,/Usada en 2 fiestas/);assert.match(html,/Nochevieja/);assert.match(html,/Cumpleaños/);assert.match(html,/Usar en fiestas/);assert.match(html,/actualiza todas las fiestas/);
});
test('los formularios usan varias fiestas y los selectores no duplican enlaces existentes',async()=>{
 const h=await harness();h.app.playlistForm('list');const form=h.get('#modal').innerHTML;assert.equal((form.match(/name="event_ids"/g)||[]).length,2);assert.equal((form.match(/checked/g)||[]).length,2);assert.ok(!form.includes('name="event_id"'));
 h.app.sharingDialog('event','event');const modal=h.get('#modal').innerHTML;assert.match(modal,/attach-lists-form/);assert.match(modal,/Ya añadida/);assert.match(modal,/checked disabled/);
 h.app.sharingDialog('playlist','list');assert.match(h.get('#modal').innerHTML,/share-list-form/);assert.match(h.get('#modal').innerHTML,/sin copiarla/);
});


function addBrowserLists(state){
 state.playlists.push({id:'warm',name:'Calentamiento',date:'2026-11-28',event_ids:[],events:[],event_count:0,intent:'Calentar',track_count:5,duration:1200});
 state.playlists.push({id:'close',name:'Cierre tranquilo',date:'2026-12-01',event_ids:['event2'],events:[state.events[1]],event_count:1,intent:'Cerrar',track_count:8,duration:1800});
}
async function selectBrowserList(h,id,eventId='event',checked=true){
 const target={dataset:{eventId,eventListSelect:id},checked,closest:()=>element()};
 await h.get('#main').listeners.get('change')[0]({target});return target;
}
test('la fiesta muestra primero sus listas y después un explorador con las mismas tarjetas y controles anteriores',async()=>{
 const h=await harness({configure:addBrowserLists});h.location.hash='#event/event';await h.app.render();const html=h.get('#main').innerHTML,browser=html.slice(html.indexOf('<section id="event-list-browser"'));
 assert.ok(html.indexOf('Listas para esta fiesta')<html.indexOf('Explorar listas creadas'));assert.match(browser,/event-select-card/);assert.match(browser,/Calentamiento/);assert.match(browser,/Cierre tranquilo/);assert.match(browser,/Ya en esta fiesta/);assert.match(browser,/role="region" tabindex="0"/);assert.match(browser,/Buscar listas creadas/);
 assert.match(html,/data-action="create-event-playlist"/);assert.match(html,/Nueva lista/);assert.match(html,/data-action="attach-existing-playlists"/);assert.match(html,/Exportar fiesta/);assert.match(html,/Quitar de esta fiesta/);
 assert.match(browser,/data-event-list-select="list"[^>]*checked disabled/);
});
test('la selección se mantiene entre búsquedas y es independiente para cada fiesta',async()=>{
 const h=await harness({configure:addBrowserLists});h.location.hash='#event/event';await h.app.render();await selectBrowserList(h,'warm');
 h.get('#main').listeners.get('input')[0]({target:{id:'event-list-search',dataset:{eventId:'event'},value:'CIERRE'}});
 assert.match(h.get('#event-list-results').innerHTML,/Cierre tranquilo/);assert.ok(!h.get('#event-list-results').innerHTML.includes('Calentamiento'));assert.match(h.get('#event-list-selection').innerHTML,/1 lista seleccionada/);
 await selectBrowserList(h,'close');assert.deepEqual([...h.app.eventListBrowserState('event').selected],['warm','close']);
 assert.equal(h.app.eventListBrowserState('event2').selected.size,0);await selectBrowserList(h,'list');assert.equal(h.app.eventListBrowserState('event').selected.size,2);
 assert.equal(h.requests.filter(r=>r.method==='POST').length,0);
 const view=h.app.eventListBrowserState('event');view.query='calentar';assert.equal(h.app.eventListBrowserResults('event').lists[0].id,'warm');
});
test('añade las listas seleccionadas en una sola petición y conserva el scroll del explorador',async()=>{
 const h=await harness({configure:addBrowserLists});h.location.hash='#event/event';await h.app.render();await selectBrowserList(h,'warm');await selectBrowserList(h,'close');h.get('#event-lists-scroll').scrollTop=245;
 await h.app.handleAction('attach-event-list-selection',{dataset:{id:'event'}});
 const posts=h.requests.filter(r=>r.method==='POST');assert.equal(posts.length,1);assert.equal(posts[0].url,'/api/events/event/playlists');assert.deepEqual(JSON.parse(posts[0].body).ids,['warm','close']);
 assert.equal(h.state.playlists.length,3);assert.equal(h.state.events[0].playlist_count,3);assert.equal(h.app.eventListBrowserState('event').selected.size,0);assert.equal(h.get('#event-lists-scroll').scrollTop,245);assert.equal(h.app.eventListBrowserState('event').busy,false);
 assert.match(h.get('#main').innerHTML,/Calentamiento/);assert.match(h.get('#event-list-results').innerHTML,/data-event-list-select="warm"[^>]*checked disabled/);
 await h.app.handleAction('attach-event-list-selection',{dataset:{id:'event'}});assert.equal(h.requests.filter(r=>r.method==='POST').length,1);
});
test('un fallo al guardar conserva las listas seleccionadas y permite reintentar',async()=>{
 const h=await harness({configure:addBrowserLists,failAttach:true});h.location.hash='#event/event';await h.app.render();await selectBrowserList(h,'warm');
 await assert.rejects(h.app.handleAction('attach-event-list-selection',{dataset:{id:'event'}}),/No se pudo guardar/);
 assert.deepEqual([...h.app.eventListBrowserState('event').selected],['warm']);assert.equal(h.app.eventListBrowserState('event').busy,false);assert.equal(h.state.playlists.find(p=>p.id==='warm').event_ids.length,0);assert.match(h.get('#event-list-selection').innerHTML,/1 lista seleccionada/);
});
test('el explorador maneja búsquedas vacías y catálogos sin listas sin quitar Nueva lista',async()=>{
 const h=await harness({configure:s=>{s.playlists=[];}});h.location.hash='#event/event';await h.app.render();assert.match(h.get('#main').innerHTML,/Todavía no tienes listas creadas/);assert.match(h.get('#main').innerHTML,/Nueva lista/);
 const available=await harness({configure:addBrowserLists});available.app.eventListBrowserState('event').query='no-existe-esta-lista';assert.match(available.app.eventListBrowserResults('event').html,/No hay listas con esta búsqueda/);
});
test('el área de navegación tiene scroll acotado y conserva búsqueda/posición al volver a una fiesta',async()=>{
 const css=await readFile(new URL('../web/styles.css',import.meta.url),'utf8');assert.match(css,/\.event-lists-scroll\{[^}]*max-height:[^}]*overflow-y:auto/);
 const h=await harness({configure:addBrowserLists});h.location.hash='#event/event';await h.app.render();const view=h.app.eventListBrowserState('event');view.query='cierre';view.scrollTop=140;
 h.location.hash='#event/event2';await h.app.render();h.location.hash='#event/event';await h.app.render();assert.match(h.get('#main').innerHTML,/value="cierre"/);assert.equal(h.get('#event-lists-scroll').scrollTop,140);
});


test('la exportación explica auxiliares y cada bloqueo sin culpar al usuario',async()=>{
 const h=await harness();h.app.exportDialog('playlist','list');
 h.app.showExportPreview({canExport:false,files:[],bytes:0,free:9999999,root:'Salida',destination:'/usb',conflicts:[],unavailable:['Tema'],sourceIssues:[{title:'<privado>',reason:'access_denied',code:'EACCES'}]});
 const html=h.get('#modal').innerHTML;assert.match(html,/incidencias antes de copiar/);assert.match(html,/Lista de reproducción \(.m3u8\)/);assert.match(html,/Registro de exportación/);assert.match(html,/no son errores/);assert.match(html,/Sin permiso de lectura/);assert.match(html,/EACCES/);assert.match(html,/&lt;privado&gt;/);assert.match(html,/necesariamente que hayas modificado/);assert.match(html,/data-action="execute-export"[^>]*disabled/);
});


test('el reporte muestra primero el contenido sin enviar nada y permite volver a exportación',async()=>{
 const h=await harness();assert.equal(h.get('#app-version').textContent,'0.2.0');
 h.app.exportDialog('playlist','list');const plan={canExport:false,files:[],bytes:0,free:9999999,root:'Salida',destination:'/usb',conflicts:[],unavailable:[],sourceIssues:[]};h.app.showExportPreview(plan);
 await h.app.handleAction('diagnostics',{dataset:{returnExport:'true'}});const html=h.get('#modal').innerHTML;
 assert.match(html,/Nada se envía automáticamente/);assert.match(html,/textarea[^>]*readonly/);assert.match(html,/schemaVersion/);assert.match(html,/Descargar informe revisado/);assert.match(html,/bug_report.yml/);assert.match(html,/Volver a la vista previa/);assert.match(html,/hasta 100 eventos/);
 assert.equal(h.requests.filter(r=>r.method==='POST').length,0);assert.equal(h.requests.filter(r=>r.url==='/api/diagnostics').length,1);
 await h.app.handleAction('back-export-preview',{dataset:{}});assert.match(h.get('#modal').innerHTML,/incidencias antes de copiar/);
});


test('la descarga genera solo el JSON revisado mediante un enlace local',async()=>{
 const h=await harness();await h.app.showDiagnostics();await h.app.handleAction('download-diagnostics',{dataset:{}});
 assert.equal(h.downloads.length,1);const download=h.downloads[0];assert.equal(download.download,'la-previa-diagnostico.json');assert.match(download.href,/^blob:/);
 const report=await (await fetch(download.href)).json();assert.equal(report.app.version,'0.2.0');assert.deepEqual(report.events,[]);URL.revokeObjectURL(download.href);assert.equal(h.requests.filter(r=>r.method==='POST').length,0);
});


test('escuchar en biblioteca y listas usa el reproductor persistente y contexto correcto',async()=>{
 const h=await harness();assert.match(h.get('#main').innerHTML,/data-action="play-track"/);assert.match(h.get('#main').innerHTML,/aria-label="Escuchar &lt;script&gt;/);
 await h.app.handleAction('play-track',{dataset:{id:'test-track'}});assert.equal(h.app.player.view.status,'playing');assert.equal(h.get('#audio-player').hidden,false);assert.equal(h.get('#player-title').textContent,'<script>alert(1)</script>');assert.equal(h.get('#player-title').innerHTML,'');assert.equal(h.get('#player-toggle').textContent,'Pausar');
 const src=h.get('#local-audio').src;h.location.hash='#events';await h.app.render();assert.equal(h.get('#local-audio').src,src);assert.equal(h.app.player.view.status,'playing');
 h.location.hash='#playlist/list';await h.app.render();assert.match(h.get('#main').innerHTML,/Escuchar lista/);assert.match(h.get('#main').innerHTML,/data-playlist-id="list"/);
 await h.app.handleAction('play-list',{dataset:{id:'list'}});assert.equal(h.app.player.view.playlistId,'list');assert.equal(h.app.player.view.track.id,'test-track');
 assert.ok(h.requests.some(r=>r.url==='/api/playback'&&r.method==='POST'&&JSON.parse(r.body).trackId==='test-track'));
});
test('la página incluye controles de audio persistentes, etiquetados y sin autoplay',async()=>{
 const html=await readFile(new URL('../web/index.html',import.meta.url),'utf8');assert.ok(html.indexOf('id="audio-player"')>html.indexOf('</main>'));assert.match(html,/aria-label="Posición de reproducción"/);assert.match(html,/id="player-volume"/);assert.match(html,/Cerrar reproductor y detener audio/);assert.match(html,/aria-live="polite"/);assert.ok(!html.includes('autoplay'));
});

test('la posición sigue el audio aunque el control conserve el foco tras buscar',async()=>{const h=await harness(),seek=h.get('#player-seek');h.document.activeElement=seek;seek.value='3';h.app.updatePlayer({...h.app.player.view,hasSelection:true,status:'playing',duration:45,currentTime:12});assert.equal(seek.value,'12');assert.equal(seek.disabled,false);});
