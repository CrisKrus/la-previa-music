import { ARTIST_PROFILES, SONG_PROFILES } from './classification-rules.mjs';
export const CLASSIFIER_VERSION = 'multilabel-v2';
export const GENRES = ['Electrónica', 'Reguetón', 'Pop', 'Rock', 'Salsa', 'Bachata', 'Merengue', 'Cumbia', 'Cuarteto', 'Afro / Afrobeats', 'Reggae / Dancehall', 'Dembow', 'Hip hop', 'R&B / Soul', 'Disco / Funk', 'Tropical / Verbena', 'Regional mexicano', 'Vallenato', 'Jazz', 'Clásica', 'Latino', 'Otros'];
export const FUNCTIONS = ['Calentar', 'Activar', 'Mantener', 'Levantar', 'Respiro', 'Cerrar'];
export const TAGS = ['Imprescindible', 'Comodín', 'Para cantar', 'Pico de energía'];
export const fold = value => String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
export const emptyClassification = () => ({ genres: [], energy: null, functions: [], tags: [], notes: '' });
const artistMap=new Map(ARTIST_PROFILES.flatMap(([genre,names])=>names.map(name=>[fold(name),genre])));
const genreRules = [
 ['Electrónica',/\b(dance|electro|electronic|electronica|house|techno|trance|edm|eurodance|hardstyle|drum.*bass)\b/],
 ['Reguetón',/regga?eton/],['Bachata',/bachata/],['Salsa',/salsa/],['Merengue',/merengue/],['Cumbia',/cumbia/],['Cuarteto',/cuarteto/],['Vallenato',/vallenato/],
 ['Afro / Afrobeats',/\bafro(?:beat|beats|pop| house)?\b/],['Reggae / Dancehall',/\breggae\b|dancehall/],['Dembow',/dembow/],
 ['Hip hop',/hip.?hop|\brap\b|\btrap\b/],['R&B / Soul',/r.?&.?b|soul/],['Disco / Funk',/\b(disco|funk)\b/],
 ['Rock',/rock|punk|metal/],['Pop',/\bpop\b/],['Jazz',/jazz/],['Clásica',/clasica|classical/],['Latino',/latin|latino|tropical/],
];
const versionRules=[['Salsa',/\bsalsa\s*(mix|version)|\((?:version )?salsa\)/],['Bachata',/\bbachata\s*(mix|version)|\((?:version )?bachata\)/],['Merengue',/\bmerengue\s*(mix|version)|\((?:version )?merengue\)/],['Cumbia',/\bcumbia\s*(mix|version)|\((?:version )?cumbia\)|version cumbia/],['Electrónica',/tech house|techno mix|house remix|hard remix|tek.house/]];
const baseTitle=value=>fold(value).replace(/\([^)]*\)|\[[^\]]*\]/g,' ').replace(/\b(album version|salsa version|anniversary version|remastered(?: \d{4})?|radio edit|radio mix|live|en directo)\b/g,' ').replace(/[¿?¡!.,]/g,'').replace(/\s+/g,' ').trim();
const songProfiles=SONG_PROFILES.map(([artist,title,energy,functions,tags,audience,genre,allowRemix])=>({artist:fold(artist),title:baseTitle(title),energy,functions,tags,audience,genre,allowRemix}));
const knownSong=track=>{
 const candidate=songProfiles.find(s=>s.artist===fold(track.artist) && s.title===baseTitle(track.title));
 return candidate && (!/remix|\brmx\b|instrumental|karaoke|acoustic|acustic|a capella|acapella/i.test(track.title)||candidate.allowRemix)?candidate:null;
};
function energyFromSignal(track,genres) {
 const a=track.audio_analysis;
 if(a?.status!=='ok')return null;
 // Deliberately coarse, low-confidence bands. Mastering/loudness is not party energy.
 let score=3;const cues=[];
 if(genres.some(g=>['Bachata','Afro / Afrobeats','Reggae / Dancehall','R&B / Soul','Jazz','Clásica'].includes(g))) {score=2;cues.push('perfil de estilo orientado a un posible respiro');}
 if(genres.some(g=>['Electrónica','Merengue','Dembow','Cuarteto'].includes(g))) {score=4;cues.push('perfil de estilo orientado a baile activo');}
 if(/acoustic|acustic|piano version|ballad|balada|unplugged|chill|ambient/.test(fold(track.title))) {score=2;cues.push('indicación de versión relajada en el título');}
 if(a.rmsDb < -24 && a.attackRate<2) {score=Math.min(score,2);cues.push('muestras con poca intensidad y pocos cambios de amplitud');}
 if(a.rmsDb < -32 && a.attackRate<1.5)score=1;
 if(score===3 && a.attackRate>=4.5 && a.brightness>=.18 && a.rmsDb>-18) {score=4;cues.push('variación de amplitud frecuente en las muestras');}
 return {value:score,reason:`Orientación por ${cues.join('; ')||'perfil de estilo y señal de audio'}; ${a.sampledSeconds} s muestreados, RMS ${a.rmsDb} dBFS y ${a.attackRate} cambios de amplitud/s. No mide respuesta de la pista ni garantiza energía real.`};
}
export function classify(track, learned = []) {
 const classification=emptyClassification(), evidence=[];
 const add=(field,value,reason,confidence='baja')=>{
  if(Array.isArray(classification[field])){if(!classification[field].includes(value))classification[field].push(value);}
  else classification[field]=value;
  evidence.push({field,value,reason,confidence});
 };
 const song=knownSong(track), version=versionRules.find(([,pattern])=>pattern.test(fold(track.title)));
 const match=learned.filter(r=>r.artist===fold(track.artist)&&r.count>=2);
 if(version)add('genres',version[0],`El título indica una versión «${version[0]}»; comprueba que la etiqueta describa realmente el audio.`);
 else if(song?.genre)add('genres',song.genre,'Perfil editorial específico para esta canción; revisa la grabación y versión.');
 else if(match.length)for(const rule of match)add('genres',rule.genre,`${rule.count} canciones de este artista confirmadas por ti como ${rule.genre}.`,'media');
 else {
  const a=fold(track.artist), artistGenre=artistMap.get(a)||[...artistMap].find(([name])=>a.startsWith(name+' & ')||a.startsWith(name+', ')||a.startsWith(name+' / '))?.[1];
  if(artistGenre)add('genres',artistGenre,`Regla inicial por artista (${track.artist}); puede no encajar en esta canción.`);
  const raw=fold(track.genre_raw);
  for(const [genre,pattern]of genreRules)if(pattern.test(raw)&&(!artistGenre||!['Pop','Latino','Hip hop'].includes(genre)))add('genres',genre,`La etiqueta del archivo indica «${track.genre_raw}»; no es reconocimiento semántico del audio.`,'media');
 }
 if(song&&!version){
  add('energy',song.energy,`Perfil editorial para «${song.title}», pensado como candidato para ${song.audience}. La respuesta colectiva debe validarse en esa fiesta.`);
  for(const fn of song.functions)add('functions',fn,`Posible función para ${song.audience}; adapta la selección al momento.`);
  for(const tag of song.tags)add('tags',tag,`Candidato a «${tag}» para ${song.audience}; no es una garantía ni una etiqueta universal.`);
 } else {
  const energy=energyFromSignal(track,classification.genres);
  if(energy){
   add('energy',energy.value,energy.reason);
   const functions={1:['Calentar','Respiro'],2:['Calentar','Mantener','Respiro'],3:['Activar','Mantener'],4:['Mantener','Levantar']}[energy.value];
   for(const fn of functions)add('functions',fn,`Función orientativa a partir de la energía propuesta (${energy.value}/5); no se ha observado ninguna pista real.`);
  }
 }
 const fieldConfidence=Object.fromEntries(['genres','energy','functions','tags'].map(field=>{
  const items=evidence.filter(e=>e.field===field);return[field,!items.length?'sin datos':items.every(e=>e.confidence==='media')?'media':'baja'];
 }));
 return {version:CLASSIFIER_VERSION,classification,evidence,fieldConfidence,
  confidence:evidence.some(x=>x.confidence==='baja')?'baja':evidence.length?'media':'sin datos',
  contextRequired:['Reconocimiento de ese público','Adecuación al evento','Validar imprescindibles y comodines'],
  method:'Propuesta local basada en etiquetas, perfiles editoriales y, si existen, muestras de señal. No sustituye escuchar la canción ni observar la pista.'};
}
export function validateClassification(input) {
 if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Clasificación no válida.');
 const result=emptyClassification();
 for(const[key,allowed]of[['genres',GENRES],['functions',FUNCTIONS],['tags',TAGS]]){
  if(!Array.isArray(input[key])||input[key].some(v=>!allowed.includes(v)))throw new Error(`Valores no válidos en ${key}.`);
  result[key]=[...new Set(input[key])];
 }
 if(input.energy!==null&&(!Number.isInteger(input.energy)||input.energy<1||input.energy>5))throw new Error('La energía debe estar entre 1 y 5 o sin asignar.');
 result.energy=input.energy;
 if(typeof input.notes!=='string'||input.notes.length>4000)throw new Error('Las notas deben tener como máximo 4.000 caracteres.');
 result.notes=input.notes;return result;
}
