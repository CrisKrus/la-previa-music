import { readdir, stat, realpath } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import { classify } from './classifier.mjs';
import { safeAnalyzeAudio } from './audio-analysis.mjs';
import { mediaExecutable } from './runtime.mjs';
import { transaction } from './database.mjs';
const exec = promisify(execFile);
const extensions = new Set(['.mp3', '.flac', '.wav', '.m4a', '.aac', '.ogg', '.aiff']);
export async function hashFile(file) {
  const hash = createHash('sha256');
  for await (const buffer of createReadStream(file)) hash.update(buffer);
  return hash.digest('hex');
}
export async function audioFiles(source) {
  const found = [];
  async function walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue;
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(file);
      else if (entry.isFile() && extensions.has(path.extname(file).toLowerCase())) found.push(file);
    }
  }
  await walk(source);
  return found.sort();
}

// Reconcile only exact, globally unique content fingerprints. A path whose
// contents changed is treated as a possible replacement, not as the same
// track, when that track's former contents are found at one unambiguous path.
async function reconcileMoves(db, root, files) {
  const rows = db.prepare('SELECT id,path,sha256,size,mtime,error FROM tracks').all();
  const rowByPath = new Map(rows.map(row => [row.path, row]));
  const paths = new Set(files.map(file => path.relative(root, file)));
  const candidates = [];
  for (const file of files) {
    const relative = path.relative(root, file);
    const row = rowByPath.get(relative);
    const info = await stat(file);
    if (!row || row.size !== info.size || row.mtime !== info.mtimeMs) candidates.push({ file, path: relative });
  }

  // Hash only newly discovered or changed files; an unchanged library scan
  // does not reread every audio file. Bound concurrent reads like the scanner.
  const hashes = new Map();
  let cursor = 0;
  async function hashWorker() {
    while (cursor < candidates.length) {
      const candidate = candidates[cursor++];
      try { hashes.set(candidate.path, await hashFile(candidate.file)); }
      catch { /* The regular scan reports the actual read/analysis error. */ }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, candidates.length) }, hashWorker));

  const knownHashCounts = new Map();
  for (const row of rows) if (row.sha256) knownHashCounts.set(row.sha256, (knownHashCounts.get(row.sha256) || 0) + 1);
  const pathsByHash = new Map();
  for (const candidate of candidates) {
    const hash = hashes.get(candidate.path);
    if (hash) pathsByHash.set(hash, [...(pathsByHash.get(hash) || []), candidate.path]);
  }

  const moves = [];
  for (const row of rows) {
    if (!row.sha256 || row.error || knownHashCounts.get(row.sha256) !== 1) continue;
    const currentHash = hashes.get(row.path);
    const sourceGone = !paths.has(row.path);
    const sourceReplaced = currentHash && currentHash !== row.sha256;
    if (!sourceGone && !sourceReplaced) continue;
    const targets = (pathsByHash.get(row.sha256) || []).filter(candidatePath => candidatePath !== row.path);
    if (targets.length === 1) moves.push({ id: row.id, from: row.path, to: targets[0] });
  }

  // Don't evict an existing record at a destination unless that record is
  // itself part of the same unambiguous move set (e.g. two files swapped paths).
  let safeMoves = moves;
  while (true) {
    const movingIds = new Set(safeMoves.map(move => move.id));
    const next = safeMoves.filter(move => {
      const occupant = rowByPath.get(move.to);
      return !occupant || movingIds.has(occupant.id);
    });
    if (next.length === safeMoves.length) break;
    safeMoves = next;
  }
  if (!safeMoves.length) return { count: 0, hashes };

  transaction(db, () => {
    const now = new Date().toISOString();
    // Stage paths first so swaps/cycles remain atomic under UNIQUE(path).
    for (const move of safeMoves) {
      let temporary;
      do { temporary = `__la_previa_reconcile__/${randomUUID()}`; }
      while (rowByPath.has(temporary));
      db.prepare('UPDATE tracks SET path=? WHERE id=?').run(temporary, move.id);
    }
    for (const move of safeMoves) {
      db.prepare('UPDATE tracks SET path=?,missing=0,updated_at=? WHERE id=?').run(move.to, now, move.id);
    }
  });
  return { count: safeMoves.length, hashes };
}

export async function metadata(file) {
  const { stdout } = await exec(mediaExecutable('ffprobe'), ['-v', 'error', '-protocol_whitelist', 'file,pipe', '-show_entries', 'format=duration:format_tags:stream=codec_type', '-of', 'json', file], { timeout: 20000, maxBuffer: 1024 * 1024 });
  const result = JSON.parse(stdout);
  if (!result.streams?.some(s => s.codec_type === 'audio')) throw new Error('El archivo no contiene una pista de audio.');
  const tags = Object.fromEntries(Object.entries(result.format?.tags || {}).map(([k,v]) => [k.toLowerCase(), String(v)]));
  const stem = path.basename(file, path.extname(file));
  const parts = stem.split(' - ');
  const title = tags.title || (parts.length > 1 ? parts.slice(1).join(' - ') : stem);
  const artist = tags.artist || (parts.length > 1 ? parts[0] : 'Artista desconocido');
  const yearString = tags.originaldate || tags.originalyear || tags.date || tags.year || '';
  const yearMatch = yearString.match(/\b(19\d{2}|20\d{2})\b/);
  const bpm = Number(tags.tbpm || tags.bpm);
  return { title, artist, album: tags.album || '', year: yearMatch ? Number(yearMatch[0]) : null,
    genre_raw: tags.genre || '', bpm: bpm > 0 && bpm < 400 ? bpm : null,
    musical_key: tags.initialkey || tags.tkey || null, duration: Number(result.format?.duration) || 0, tags };
}

export async function scanLibrary({ db, source, onProgress = () => {}, learned = [] }) {
  const root = await realpath(source);
  const previousRoot = db.prepare("SELECT value FROM settings WHERE key='source_root'").get()?.value;
  if (previousRoot && previousRoot !== root && db.prepare('SELECT count(*) AS n FROM tracks').get().n) throw new Error('Esta base de datos pertenece a otra fuente. Usa un directorio de datos distinto.');
  await exec(mediaExecutable('ffprobe'), ['-version'], { timeout: 5000 });
  const files = await audioFiles(root);
  const reconciled = await reconcileMoves(db, root, files);
  const state = { running: true, total: files.length, processed: 0, imported: 0, unchanged: 0, renamed: reconciled.count, errors: 0, current: '', startedAt: new Date().toISOString() };
  onProgress({ ...state });
  const known = new Set();
  let cursor = 0;
  async function worker() {
    while (cursor < files.length) {
      const file = files[cursor++];
      const relative = path.relative(root, file);
      known.add(relative);
      state.current = path.basename(file);
      const existing = db.prepare('SELECT * FROM tracks WHERE path=?').get(relative);
      const info = await stat(file);
      if (existing && !existing.error && existing.size === info.size && existing.mtime === info.mtimeMs) {
        db.prepare('UPDATE tracks SET missing=0 WHERE id=?').run(existing.id);
        state.unchanged++;
      } else {
        let data, error = null, sha256 = null;
        try { [data, sha256] = await Promise.all([metadata(file), reconciled.hashes.has(relative) ? reconciled.hashes.get(relative) : hashFile(file)]); }
        catch (e) {
          error = 'No se pudo analizar el audio: ' + String(e.message).split('\n')[0].slice(0, 350);
          data = { title: path.basename(file, path.extname(file)), artist: 'Artista desconocido', album: '', year: null, genre_raw: '', bpm: null, musical_key: null, duration: 0, tags: {} };
          state.errors++;
        }
        const audio=error?null:await safeAnalyzeAudio(file,data.duration);
        if(audio)Object.assign(audio,{sourceSha256:sha256,sourceSize:info.size,sourceMtimeMs:info.mtimeMs});
        let id = existing?.id;
        if (!id) {
          id = createHash('sha256').update(relative).digest('hex').slice(0, 24);
          // A path may be reused after its former track was moved and kept its
          // stable ID. In that case the new file needs a fresh identity.
          if (db.prepare('SELECT id FROM tracks WHERE id=?').get(id)) id = randomUUID();
        }
        const now = new Date().toISOString();
        // Verified classifications survive every rescan, including changed source tags.
        db.prepare(`INSERT INTO tracks(id,path,title,artist,album,year,genre_raw,bpm,musical_key,duration,size,mtime,sha256,metadata_json,audio_analysis_json,proposal_json,error,created_at,updated_at)
          VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(path) DO UPDATE SET
          title=excluded.title,artist=excluded.artist,album=excluded.album,year=excluded.year,genre_raw=excluded.genre_raw,
          bpm=excluded.bpm,musical_key=excluded.musical_key,duration=excluded.duration,size=excluded.size,mtime=excluded.mtime,
          sha256=excluded.sha256,metadata_json=excluded.metadata_json,audio_analysis_json=excluded.audio_analysis_json,proposal_json=excluded.proposal_json,error=excluded.error,missing=0,updated_at=excluded.updated_at`)
          .run(id, relative, data.title, data.artist, data.album, data.year, data.genre_raw, data.bpm, data.musical_key, data.duration,
            info.size, info.mtimeMs, sha256, JSON.stringify(data.tags), audio?JSON.stringify(audio):null, JSON.stringify(classify({...data,audio_analysis:audio}, learned)), error, existing?.created_at || now, now);
        state.imported++;
      }
      state.processed++;
      onProgress({ ...state });
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  for (const row of db.prepare('SELECT id,path FROM tracks').all()) {
    if (!known.has(row.path)) db.prepare('UPDATE tracks SET missing=1 WHERE id=?').run(row.id);
  }
  db.prepare("INSERT INTO settings(key,value) VALUES('source_root',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(root);
  db.prepare("INSERT INTO settings(key,value) VALUES('last_scan',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(new Date().toISOString());
  Object.assign(state, { running: false, current: '', finishedAt: new Date().toISOString() });
  onProgress({ ...state });
  return state;
}
