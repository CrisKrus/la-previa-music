import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';

export function openDatabase(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  const version=db.prepare('PRAGMA user_version').get().user_version;
  if(version>3){db.close();throw new Error('Este catálogo utiliza una versión más reciente. Actualiza la aplicación antes de abrirlo.');}
  const hasPlaylists=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='playlists'").get();
  if(file!==':memory:' && hasPlaylists && version<3){
    const backups=join(dirname(file),'backups');mkdirSync(backups,{recursive:true});
    db.prepare('VACUUM INTO ?').run(join(backups,`library-v${version}-before-v3-${Date.now()}-${randomUUID().slice(0,8)}.sqlite`));
  }
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS tracks (
      id TEXT PRIMARY KEY, path TEXT NOT NULL UNIQUE, title TEXT NOT NULL, artist TEXT NOT NULL,
      album TEXT DEFAULT '', year INTEGER, genre_raw TEXT DEFAULT '', bpm REAL, musical_key TEXT,
      duration REAL DEFAULT 0, size INTEGER NOT NULL, mtime REAL NOT NULL, sha256 TEXT,
      metadata_json TEXT DEFAULT '{}', audio_analysis_json TEXT, proposal_json TEXT NOT NULL, verified_json TEXT,
      status TEXT NOT NULL DEFAULT 'pending', error TEXT, missing INTEGER DEFAULT 0,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS track_hash ON tracks(sha256);
    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, date TEXT NOT NULL, audience TEXT DEFAULT '',
      notes TEXT DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS playlists (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, date TEXT NOT NULL,
      intent TEXT DEFAULT '', notes TEXT DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS playlist_tracks (
      playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
      track_id TEXT NOT NULL REFERENCES tracks(id), position INTEGER NOT NULL,
      PRIMARY KEY(playlist_id, track_id)
    );
    CREATE TABLE IF NOT EXISTS history (
      id TEXT PRIMARY KEY, kind TEXT NOT NULL, track_id TEXT, playlist_id TEXT,
      before_json TEXT NOT NULL, after_json TEXT NOT NULL, created_at TEXT NOT NULL, undone_at TEXT
    );
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

  `);
  const columns=db.prepare('PRAGMA table_info(tracks)').all();
  if(!columns.some(c=>c.name==='audio_analysis_json')) db.exec('ALTER TABLE tracks ADD COLUMN audio_analysis_json TEXT');
  transaction(db,()=>{
    db.exec(`CREATE TABLE IF NOT EXISTS event_playlists (
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY(event_id,playlist_id)
    );
    CREATE INDEX IF NOT EXISTS event_playlists_by_playlist ON event_playlists(playlist_id);`);
    if(db.prepare('PRAGMA user_version').get().user_version<3){
      // Old catalogs keep the nullable column for a non-destructive migration only.
      // It is cleared once and never read/written by the application afterwards.
      if(db.prepare('PRAGMA table_info(playlists)').all().some(c=>c.name==='event_id')){
        db.exec(`INSERT OR IGNORE INTO event_playlists(event_id,playlist_id,created_at)
          SELECT event_id,id,created_at FROM playlists WHERE event_id IS NOT NULL;
          UPDATE playlists SET event_id=NULL WHERE event_id IS NOT NULL;`);
      }
      db.exec('PRAGMA user_version = 3');
    }
  });
  return db;
}
export function transaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const value = fn(); db.exec('COMMIT'); return value; }
  catch (error) { db.exec('ROLLBACK'); throw error; }
}
