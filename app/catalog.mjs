import { randomUUID } from 'node:crypto';
import { classify, fold, validateClassification, GENRES, FUNCTIONS, TAGS } from './classifier.mjs';
import { transaction } from './database.mjs';
export const now = () => new Date().toISOString();
const json = value => JSON.stringify(value);
export function requiredString(value, label, max = 200) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw new Error(`${label}: introduce entre 1 y ${max} caracteres.`);
  return value.trim();
}
export function dateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value + 'T12:00:00Z')) || new Date(value + 'T12:00:00Z').toISOString().slice(0,10) !== value) throw new Error('Introduce una fecha válida.');
  return value;
}
const optionalString = (value, max = 4000) => {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string' || value.length > max) throw new Error('Texto demasiado largo o no válido.');
  return value.trim();
};
export class Catalog {
  constructor(db) { this.db = db; }
  track(id) {
    const raw = this.db.prepare('SELECT * FROM tracks WHERE id=?').get(id);
    if (!raw) throw new Error('Canción no encontrada.');
    return this.present(raw);
  }
  present(raw) {
    const proposal = JSON.parse(raw.proposal_json);
    const verified = raw.verified_json ? JSON.parse(raw.verified_json) : null;
    const { metadata_json, audio_analysis_json, proposal_json, verified_json, mtime, ...rest } = raw;
    return { ...rest, audio_analysis:audio_analysis_json ? JSON.parse(audio_analysis_json) : null, proposal, classification: verified || proposal.classification, verified: !!verified };
  }
  allTracks() { return this.db.prepare('SELECT * FROM tracks ORDER BY title COLLATE NOCASE, artist, id').all().map(x => this.present(x)); }
  listTracks(query = {}) {
    let tracks = this.allTracks();
    if (query.q) { const q = fold(query.q); tracks = tracks.filter(t => fold(`${t.title} ${t.artist} ${t.album} ${t.path}`).includes(q)); }
    if (query.genre) tracks = tracks.filter(t => t.classification.genres.includes(query.genre));
    if (query.energy) tracks = tracks.filter(t => String(t.classification.energy) === query.energy);
    if (query.status === 'pending') tracks = tracks.filter(t => !t.verified);
    if (query.status === 'verified') tracks = tracks.filter(t => t.verified);
    if (query.status === 'unclassified') tracks = tracks.filter(t => !t.classification.genres.length);
    if (query.status === 'proposals') tracks = tracks.filter(t => !t.verified && t.proposal.evidence.length);
    if (query.status === 'issues') tracks = tracks.filter(t => t.error || t.missing);
    if (query.decade) tracks = tracks.filter(t => t.year && Math.floor(t.year / 10) * 10 === Number(query.decade));
    if (query.function) tracks = tracks.filter(t => t.classification.functions.includes(query.function));
    if (query.tag) tracks = tracks.filter(t => t.classification.tags.includes(query.tag));
    if (query.status === 'duplicates') {
      const hashes = new Set(this.db.prepare('SELECT sha256 FROM tracks WHERE sha256 IS NOT NULL AND missing=0 GROUP BY sha256 HAVING count(*)>1').all().map(x=>x.sha256));
      tracks = tracks.filter(t => hashes.has(t.sha256));
    }
    const sort = query.sort || 'title';
    tracks.sort((a,b) => sort === 'recent' ? b.created_at.localeCompare(a.created_at) || a.title.localeCompare(b.title, 'es') : sort === 'artist' ? a.artist.localeCompare(b.artist, 'es') || a.title.localeCompare(b.title, 'es') : sort === 'year' ? (b.year || 0)-(a.year || 0) || a.title.localeCompare(b.title, 'es') : a.title.localeCompare(b.title,'es'));
    const total = tracks.length;
    const page = Math.max(1, Number.parseInt(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit) || 40));
    return { tracks: tracks.slice((page-1)*limit,page*limit), total, page, limit };
  }
  stats() {
    const rows = this.allTracks();
    const available = rows.filter(t => !t.missing);
    return { total: rows.length, available: available.length, pending: rows.filter(t=>!t.verified).length,
      verified: rows.filter(t=>t.verified).length, proposed: rows.filter(t=>!t.verified && t.proposal.evidence.length).length,
      unclassified: rows.filter(t=>!t.classification.genres.length).length,
      withEnergy: rows.filter(t=>t.classification.energy!==null).length,
      withFunctions: rows.filter(t=>t.classification.functions.length).length,
      withTags: rows.filter(t=>t.classification.tags.length).length,
      audioAnalyzed: rows.filter(t=>t.audio_analysis?.status==='ok').length,
      energyCounts:[1,2,3,4,5].map(value=>({value,count:rows.filter(t=>t.classification.energy===value).length})),
      functionCounts:FUNCTIONS.map(name=>({name,count:rows.filter(t=>t.classification.functions.includes(name)).length})),
      tagCounts:TAGS.map(name=>({name,count:rows.filter(t=>t.classification.tags.includes(name)).length})),
      bytes: available.reduce((n,t)=>n+t.size,0), duration: available.reduce((n,t)=>n+t.duration,0),
      issues: rows.filter(t=>t.error || t.missing).length, missing: rows.filter(t=>t.missing).length,
      duplicates: this.db.prepare('SELECT coalesce(sum(n-1),0) AS n FROM (SELECT count(*) n FROM tracks WHERE sha256 IS NOT NULL AND missing=0 GROUP BY sha256 HAVING count(*)>1)').get().n,
      genres: GENRES.map(name => ({ name, count: rows.filter(t=>t.classification.genres.includes(name)).length })).filter(x=>x.count),
      decades: [...new Set(rows.filter(t=>t.year).map(t=>Math.floor(t.year/10)*10))].sort((a,b)=>b-a),
      events: this.db.prepare('SELECT count(*) n FROM events').get().n,
      playlists: this.db.prepare('SELECT count(*) n FROM playlists').get().n,
      decisions: this.db.prepare('SELECT count(*) n FROM history WHERE undone_at IS NULL').get().n,
      lastClassification:this.db.prepare("SELECT value FROM settings WHERE key='last_classification'").get()?.value || null,
      lastScan: this.db.prepare("SELECT value FROM settings WHERE key='last_scan'").get()?.value || null };
  }
  log(kind, before, after, trackId = null, playlistId = null) {
    const id = randomUUID();
    this.db.prepare('INSERT INTO history(id,kind,track_id,playlist_id,before_json,after_json,created_at) VALUES(?,?,?,?,?,?,?)').run(id,kind,trackId,playlistId,json(before),json(after),now());
    return id;
  }
  saveClassification(id, input, accept = false) {
    return transaction(this.db, () => this._saveClassification(id, input, accept));
  }
  _saveClassification(id, input, accept = false) {
    const t = this.track(id);
    if (t.missing || t.error) throw new Error('Revisa el archivo antes de verificar su clasificación.');
    if(accept && t.verified) throw new Error('La canción ya está verificada. Abre el editor para cambiarla explícitamente.');
    const classification = validateClassification(accept ? t.proposal.classification : input);
    if (accept && !t.proposal.evidence.length) throw new Error('No hay propuesta para aceptar; clasifica esta canción manualmente.');
    const before = { classification: t.verified ? t.classification : null, status: t.status };
    const status = accept || json(classification) === json(t.proposal.classification) ? 'confirmed' : 'corrected';
    if(before.status===status && json(before.classification)===json(classification)) return t;
    this.db.prepare('UPDATE tracks SET verified_json=?, status=?, updated_at=? WHERE id=?').run(json(classification),status,now(),id);
    this.log('classification', before, { classification, status }, id);
    return this.track(id);
  }
  batchAccept(ids) {
    if (!Array.isArray(ids) || !ids.length || ids.length > 100 || new Set(ids).size !== ids.length) throw new Error('Selecciona entre 1 y 100 canciones distintas.');
    return transaction(this.db, () => ids.map(id => this._saveClassification(id, null, true)));
  }
  learnedRules() {
    const counts = new Map(), seen = new Set();
    for (const t of this.allTracks().filter(t=>t.verified && !t.missing && !t.error)) {
      for (const genre of t.classification.genres) {
        const key = `${fold(t.artist)}\0${genre}`;
        const sample = `${key}\0${t.sha256 || t.id}`;
        if(seen.has(sample)) continue;
        seen.add(sample);
        counts.set(key, (counts.get(key)||0)+1);
      }
    }
    return [...counts].map(([key,count]) => { const [artist,genre]=key.split('\0'); return { artist,genre,count }; }).filter(r=>r.count>=2);
  }
  refreshProposals() {
    const learned = this.learnedRules(); let count = 0;
    transaction(this.db, () => {
      for (const t of this.allTracks().filter(t=>!t.verified && !t.error && !t.missing)) {
        this.db.prepare('UPDATE tracks SET proposal_json=? WHERE id=?').run(json(classify(t,learned)),t.id); count++;
      }
      this.db.prepare("INSERT INTO settings(key,value) VALUES('last_classification',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(now());
    });
    return { updated: count, learnedRules: learned.length };
  }
  events() {
    return this.db.prepare(`SELECT e.*,count(DISTINCT p.id) AS playlist_count, count(pt.track_id) AS track_count
      FROM events e LEFT JOIN event_playlists ep ON ep.event_id=e.id LEFT JOIN playlists p ON p.id=ep.playlist_id LEFT JOIN playlist_tracks pt ON pt.playlist_id=p.id GROUP BY e.id ORDER BY e.date DESC,e.created_at DESC`).all();
  }
  saveEvent(input, id = randomUUID(), update = false) {
    if (update && !this.db.prepare('SELECT id FROM events WHERE id=?').get(id)) throw new Error('Fiesta no encontrada.');
    const values = [requiredString(input.name,'Nombre'), dateOnly(input.date), optionalString(input.audience,500), optionalString(input.notes)];
    if (update) this.db.prepare('UPDATE events SET name=?,date=?,audience=?,notes=?,updated_at=? WHERE id=?').run(...values,now(),id);
    else this.db.prepare('INSERT INTO events(id,name,date,audience,notes,created_at,updated_at) VALUES(?,?,?,?,?,?,?)').run(id,...values,now(),now());
    return this.events().find(e=>e.id===id);
  }
  event(id) {
    const event=this.events().find(e=>e.id===id);
    if(!event)throw new Error('Fiesta no encontrada.');
    return event;
  }
  playlists() {
    // Aggregate tracks separately from event links to avoid multiplying counts/duration.
    const lists=this.db.prepare(`SELECT p.id,p.name,p.date,p.intent,p.notes,p.created_at,p.updated_at,
      count(pt.track_id) AS track_count, coalesce(sum(t.duration),0) AS duration
      FROM playlists p LEFT JOIN playlist_tracks pt ON pt.playlist_id=p.id
      LEFT JOIN tracks t ON t.id=pt.track_id GROUP BY p.id ORDER BY p.date DESC,p.created_at DESC`).all();
    const links=this.db.prepare(`SELECT ep.playlist_id,e.id,e.name,e.date FROM event_playlists ep
      JOIN events e ON e.id=ep.event_id ORDER BY e.date DESC,e.name,e.id`).all();
    const eventsByList=new Map();
    for(const {playlist_id,...event} of links){
      if(!eventsByList.has(playlist_id))eventsByList.set(playlist_id,[]);
      eventsByList.get(playlist_id).push(event);
    }
    return lists.map(p=>{const events=eventsByList.get(p.id)||[];return {...p,events,event_ids:events.map(e=>e.id),event_count:events.length};});
  }
  playlistsForEvent(id) {
    this.event(id);
    return this.playlists().filter(p=>p.event_ids.includes(id));
  }
  playlist(id) {
    const list = this.playlists().find(p=>p.id===id);
    if (!list) throw new Error('Lista no encontrada.');
    const rows = this.db.prepare('SELECT t.* FROM playlist_tracks pt JOIN tracks t ON t.id=pt.track_id WHERE pt.playlist_id=? ORDER BY pt.position').all(id);
    return { ...list, tracks: rows.map(t=>this.present(t)) };
  }
  validateIds(ids, label, allowEmpty=false) {
    if(!Array.isArray(ids)||(!allowEmpty&&!ids.length)||ids.length>1000||ids.some(id=>typeof id!=='string'||!id.trim()))throw new Error(`Selecciona ${label} válidas.`);
    return [...new Set(ids)];
  }
  playlistEventIds(input, update) {
    let ids;
    if(Object.hasOwn(input,'event_ids')){
      if(Object.hasOwn(input,'event_id'))throw new Error('Usa event_ids o event_id, no ambos.');
      ids=this.validateIds(input.event_ids,'fiestas',true);
    } else if(Object.hasOwn(input,'event_id')) {
      // Compatibility for clients creating a list with a single event.
      ids=input.event_id===null||input.event_id===''?[]:this.validateIds([input.event_id],'fiestas');
    } else return update?undefined:[];
    for(const id of ids)this.event(id);
    return ids;
  }
  savePlaylist(input, id = randomUUID(), update = false) {
    const existing=update?this.playlist(id):null;
    if(existing?.event_count>1 && Object.hasOwn(input,'event_id'))throw new Error('Esta lista es compartida. Usa event_ids para cambiar sus fiestas explícitamente.');
    const eventIds=this.playlistEventIds(input,update);
    const values=[requiredString(input.name,'Nombre'),dateOnly(input.date),optionalString(input.intent,200),optionalString(input.notes)];
    transaction(this.db,()=>{
      if(update)this.db.prepare('UPDATE playlists SET name=?,date=?,intent=?,notes=?,updated_at=? WHERE id=?').run(...values,now(),id);
      else this.db.prepare('INSERT INTO playlists(id,name,date,intent,notes,created_at,updated_at) VALUES(?,?,?,?,?,?,?)').run(id,...values,now(),now());
      if(eventIds!==undefined){
        const previous=this.db.prepare('SELECT event_id FROM event_playlists WHERE playlist_id=?').all(id).map(e=>e.event_id);
        for(const eventId of previous.filter(e=>!eventIds.includes(e))){
          this.db.prepare('DELETE FROM event_playlists WHERE event_id=? AND playlist_id=?').run(eventId,id);
          this.db.prepare('UPDATE events SET updated_at=? WHERE id=?').run(now(),eventId);
        }
        for(const eventId of eventIds.filter(e=>!previous.includes(e))){
          this.db.prepare('INSERT INTO event_playlists(event_id,playlist_id,created_at) VALUES(?,?,?)').run(eventId,id,now());
          this.db.prepare('UPDATE events SET updated_at=? WHERE id=?').run(now(),eventId);
        }
      }
    });
    return this.playlist(id);
  }
  addPlaylistsToEvent(eventId, ids) {
    this.event(eventId);const playlists=this.validateIds(ids,'listas');
    for(const id of playlists)this.playlist(id);
    transaction(this.db,()=>{
      let added=0;
      for(const id of playlists){
        const result=this.db.prepare('INSERT OR IGNORE INTO event_playlists(event_id,playlist_id,created_at) VALUES(?,?,?)').run(eventId,id,now());
        if(Number(result.changes)){added++;this.db.prepare('UPDATE playlists SET updated_at=? WHERE id=?').run(now(),id);}
      }
      if(added)this.db.prepare('UPDATE events SET updated_at=? WHERE id=?').run(now(),eventId);
    });
    return this.event(eventId);
  }
  addPlaylistToEvents(playlistId, ids) {
    this.playlist(playlistId);const events=this.validateIds(ids,'fiestas');
    for(const id of events)this.event(id);
    transaction(this.db,()=>{
      let added=0;
      for(const id of events){
        const result=this.db.prepare('INSERT OR IGNORE INTO event_playlists(event_id,playlist_id,created_at) VALUES(?,?,?)').run(id,playlistId,now());
        if(Number(result.changes)){added++;this.db.prepare('UPDATE events SET updated_at=? WHERE id=?').run(now(),id);}
      }
      if(added)this.db.prepare('UPDATE playlists SET updated_at=? WHERE id=?').run(now(),playlistId);
    });
    return this.playlist(playlistId);
  }
  removePlaylistFromEvent(eventId, playlistId) {
    this.event(eventId);this.playlist(playlistId);
    transaction(this.db,()=>{
      const result=this.db.prepare('DELETE FROM event_playlists WHERE event_id=? AND playlist_id=?').run(eventId,playlistId);
      if(Number(result.changes)){
        this.db.prepare('UPDATE events SET updated_at=? WHERE id=?').run(now(),eventId);
        this.db.prepare('UPDATE playlists SET updated_at=? WHERE id=?').run(now(),playlistId);
      }
    });
    return this.event(eventId);
  }
  setPlaylistTracks(id, ids, kind = 'reorder', trackId = null) {
    const before = this.playlist(id).tracks.map(t=>t.id);
    if (!Array.isArray(ids) || ids.some(x=>typeof x!=='string') || new Set(ids).size !== ids.length) throw new Error('Orden de lista no válido.');
    if (kind==='reorder' && (ids.length!==before.length || ids.some(x=>!before.includes(x)))) throw new Error('El orden debe contener exactamente las canciones de la lista.');
    for (const track of ids) this.track(track);
    transaction(this.db,()=>{
      this.db.prepare('DELETE FROM playlist_tracks WHERE playlist_id=?').run(id);
      ids.forEach((track,index)=>this.db.prepare('INSERT INTO playlist_tracks(playlist_id,track_id,position) VALUES(?,?,?)').run(id,track,index));
      this.db.prepare('UPDATE playlists SET updated_at=? WHERE id=?').run(now(),id);
      this.log(kind,before,ids,trackId,id);
    });
    return this.playlist(id);
  }
  addToPlaylist(id, ids) {
    if (!Array.isArray(ids) || !ids.length || ids.length>100) throw new Error('Selecciona entre 1 y 100 canciones.');
    const before = this.playlist(id).tracks.map(t=>t.id);
    for (const trackId of ids) {
      const t=this.track(trackId); if(t.missing || t.error) throw new Error('No se pueden añadir archivos ausentes o con errores.');
    }
    const after = [...new Set([...before,...ids])];
    if (json(before)===json(after)) return this.playlist(id);
    return this.setPlaylistTracks(id,after,'membership',ids.length===1?ids[0]:null);
  }
  removeFromPlaylist(id, trackId) {
    const before = this.playlist(id).tracks.map(t=>t.id);
    if(!before.includes(trackId)) throw new Error('La canción no está en esta lista.');
    return this.setPlaylistTracks(id,before.filter(x=>x!==trackId),'membership',trackId);
  }
  recommendations(id) {
    const list=this.playlist(id), members=new Set(list.tracks.map(t=>t.id));
    const artists=new Set(list.tracks.map(t=>fold(t.artist)));
    const intent=fold(list.intent);
    const intentAliases={'calentamiento':'Calentar','activar pista':'Activar','fiesta':'Mantener','respiros':'Respiro','cambios de estilo':'Respiro','cierre':'Cerrar','karaoke':'Para cantar','canciones para cantar':'Para cantar','imprescindibles':'Imprescindible','comodines':'Comodín','explosion':'Pico de energía','picos':'Pico de energía'};
    const target=intentAliases[intent]||list.intent;
    const last=list.tracks.at(-1)?.id;
    const successors=new Set();
    if(last && intent) {
      // Learn from current arrangements, not obsolete snapshots: undo/removal must revoke the signal.
      const peers=this.playlists().filter(p=>p.id!==id && fold(p.intent)===intent);
      for(const peer of peers) {
        const order=this.db.prepare('SELECT track_id FROM playlist_tracks WHERE playlist_id=? ORDER BY position').all(peer.id).map(t=>t.track_id);
        const i=order.indexOf(last);if(i>=0 && order[i+1]) successors.add(order[i+1]);
      }
    }
    return this.allTracks().filter(t=>!members.has(t.id) && !t.missing && !t.error).map(t=>{
      const reasons=[]; let score=0;
      if(intent && t.classification.genres.some(g=>fold(g)===intent)) {score+=t.verified?5:2;reasons.push(`${t.verified?'Género verificado':'Género propuesto'} compatible con «${list.intent}».`);}
      if(target && t.classification.functions.some(f=>fold(f)===fold(target))) {score+=t.verified?5:2;reasons.push(`${t.verified?'Función verificada':'Función propuesta'} compatible con «${list.intent}».`);}
      if(target && t.classification.tags.some(tag=>fold(tag)===fold(target))) {score+=t.verified?5:2;reasons.push(`${t.verified?'Etiqueta verificada':'Etiqueta propuesta'} compatible con «${list.intent}»; valida que encaje con el público.`);}
      if(artists.has(fold(t.artist))) {score+=1;reasons.push('Ya has incluido a este artista en esta lista.');}
      if(successors.has(t.id)) {score+=4;reasons.push('La colocaste después del último tema en otra lista con la misma intención.');}
      return { ...t, score, reasons };
    }).filter(t=>t.score>0).sort((a,b)=>b.score-a.score || a.title.localeCompare(b.title,'es')).slice(0,8);
  }
  history(options) {
    const legacyArray = options === undefined;
    const { limit = 50, cursor = null } = options || {};
    const pageSize = limit === null ? 50 : Number(limit);
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new Error('El límite del historial debe estar entre 1 y 100.');
    let boundary = null;
    if (cursor !== null) {
      try {
        if (typeof cursor !== 'string' || cursor.length > 256 || !/^[A-Za-z0-9_-]+$/.test(cursor)) throw new Error();
        const decoded = Buffer.from(cursor, 'base64url').toString('utf8');
        if (Buffer.from(decoded).toString('base64url') !== cursor) throw new Error();
        boundary = JSON.parse(decoded);
        if (!boundary || Object.keys(boundary).sort().join(',') !== 'createdAt,rowid,snapshotRowid'
          || typeof boundary.createdAt !== 'string' || !Number.isFinite(Date.parse(boundary.createdAt))
          || new Date(boundary.createdAt).toISOString() !== boundary.createdAt
          || !Number.isSafeInteger(boundary.rowid) || boundary.rowid < 1
          || !Number.isSafeInteger(boundary.snapshotRowid) || boundary.snapshotRowid < boundary.rowid) throw new Error();
      } catch { throw new Error('El cursor del historial no es válido.'); }
    }
    const snapshotRowid = boundary?.snapshotRowid ?? this.db.prepare('SELECT coalesce(max(rowid),0) AS rowid FROM history').get().rowid;
    const rows = boundary
      ? this.db.prepare(`SELECT h.*,h.rowid AS history_rowid,t.title,t.artist,p.name AS playlist_name FROM history h LEFT JOIN tracks t ON t.id=h.track_id
          LEFT JOIN playlists p ON p.id=h.playlist_id
          WHERE h.rowid <= ? AND (h.created_at < ? OR (h.created_at = ? AND h.rowid < ?))
          ORDER BY h.created_at DESC,h.rowid DESC LIMIT ?`).all(snapshotRowid,boundary.createdAt,boundary.createdAt,boundary.rowid,pageSize+1)
      : this.db.prepare(`SELECT h.*,h.rowid AS history_rowid,t.title,t.artist,p.name AS playlist_name FROM history h LEFT JOIN tracks t ON t.id=h.track_id
          LEFT JOIN playlists p ON p.id=h.playlist_id WHERE h.rowid <= ? ORDER BY h.created_at DESC,h.rowid DESC LIMIT ?`).all(snapshotRowid,pageSize+1);
    const hasMore = rows.length > pageSize;
    const page = rows.slice(0,pageSize);
    const last = page.at(-1);
    const nextCursor = hasMore && last ? Buffer.from(JSON.stringify({ createdAt:last.created_at,rowid:last.history_rowid,snapshotRowid })).toString('base64url') : null;
    const history = page.map(h=>{
      const {before_json,after_json,history_rowid,...rest}=h;return {...rest,before:JSON.parse(h.before_json),after:JSON.parse(h.after_json)};
    });
    return legacyArray ? history : { history, nextCursor, hasMore };
  }
  undo(id) {
    return transaction(this.db,()=>{
      const h=this.db.prepare('SELECT * FROM history WHERE id=?').get(id);
      if(!h || h.undone_at) throw new Error('Este cambio ya se deshizo o no existe.');
      const before=JSON.parse(h.before_json), after=JSON.parse(h.after_json);
      if(h.kind==='classification') {
        const t=this.track(h.track_id), current={ classification:t.verified?t.classification:null,status:t.status };
        if(json(current)!==json(after)) throw new Error('Hay cambios posteriores. Deshaz primero el cambio más reciente de esta canción.');
        this.db.prepare('UPDATE tracks SET verified_json=?,status=?,updated_at=? WHERE id=?').run(before.classification?json(before.classification):null,before.status,now(),h.track_id);
      } else {
        const current=this.playlist(h.playlist_id).tracks.map(t=>t.id);
        if(json(current)!==json(after)) throw new Error('Hay cambios posteriores. Deshaz primero el cambio más reciente de esta lista.');
        this.db.prepare('DELETE FROM playlist_tracks WHERE playlist_id=?').run(h.playlist_id);
        before.forEach((track,index)=>this.db.prepare('INSERT INTO playlist_tracks(playlist_id,track_id,position) VALUES(?,?,?)').run(h.playlist_id,track,index));
        this.db.prepare('UPDATE playlists SET updated_at=? WHERE id=?').run(now(),h.playlist_id);
      }
      this.db.prepare('UPDATE history SET undone_at=? WHERE id=?').run(now(),id);
      return { ok:true };
    });
  }
  constants() { return { genres:GENRES,functions:FUNCTIONS,tags:TAGS }; }
}
