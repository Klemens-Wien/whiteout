import { DatabaseSync } from 'node:sqlite'

/** Storage of the online service. One file, no other service needed. */
export interface PlayerRow { id: string; name: string; nation: string }
export interface ScoreRow { id: string; board: string; player: string; name: string; nation: string; value: number; date: string }
export function openDb(file: string) {
  const db = new DatabaseSync(file)
  db.exec(`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, name TEXT NOT NULL, fold TEXT NOT NULL UNIQUE, nation TEXT NOT NULL, token TEXT NOT NULL UNIQUE, created TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS scores (id TEXT PRIMARY KEY, board TEXT NOT NULL, season TEXT, player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE, value REAL NOT NULL, sort REAL NOT NULL, tape TEXT NOT NULL, date TEXT NOT NULL, UNIQUE (board, player));
    CREATE INDEX IF NOT EXISTS scores_board ON scores (board, sort, date); CREATE INDEX IF NOT EXISTS scores_season ON scores (season);
    CREATE TABLE IF NOT EXISTS cups (code TEXT PRIMARY KEY, name TEXT NOT NULL, boards TEXT NOT NULL, owner TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE, until TEXT NOT NULL);`)
  const q = {
    addPlayer: db.prepare('INSERT INTO players (id, name, fold, nation, token, created) VALUES (?, ?, ?, ?, ?, ?)'), byToken: db.prepare('SELECT id, name, nation FROM players WHERE token = ?'), byFold: db.prepare('SELECT id FROM players WHERE fold = ?'), dropPlayer: db.prepare('DELETE FROM players WHERE id = ?'),
    mine: db.prepare('SELECT id, value, sort FROM scores WHERE board = ? AND player = ?'), addScore: db.prepare('INSERT INTO scores (id, board, season, player, value, sort, tape, date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'), better: db.prepare('UPDATE scores SET value = ?, sort = ?, tape = ?, date = ? WHERE id = ?'),
    rank: db.prepare('SELECT COUNT(*) + 1 AS n FROM scores WHERE board = ? AND sort < ?'), board: db.prepare('SELECT s.id, s.board, s.player, p.name, p.nation, s.value, s.sort, s.date FROM scores s JOIN players p ON p.id = s.player WHERE s.board = ? ORDER BY s.sort, s.date LIMIT ?'),
    ghost: db.prepare('SELECT s.board, p.name, s.value, s.tape FROM scores s JOIN players p ON p.id = s.player WHERE s.id = ?'), season: db.prepare('SELECT DISTINCT board FROM scores WHERE season = ?'),
    addCup: db.prepare('INSERT INTO cups (code, name, boards, owner, until) VALUES (?, ?, ?, ?, ?)'), cup: db.prepare('SELECT code, name, boards, until FROM cups WHERE code = ?'), cupsOf: db.prepare('SELECT COUNT(*) AS n FROM cups WHERE owner = ? AND until > ?'),
  }
  return { db, q, close: () => db.close() }
}
export type Db = ReturnType<typeof openDb>
