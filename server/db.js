const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// Support DATABASE_PATH env var for Railway (absolute) or default to ./db/tab.db
const dbPath = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.join(__dirname, '..', 'db', 'tab.db');

const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS tournaments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  short_name TEXT,
  format TEXT DEFAULT 'BP',
  rounds_count INTEGER DEFAULT 5,
  break_size INTEGER DEFAULT 8,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS institutions (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT
);

CREATE TABLE IF NOT EXISTS teams (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  institution_id TEXT REFERENCES institutions(id),
  break_category TEXT DEFAULT 'open',
  emoji TEXT,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS speakers (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT,
  gender TEXT,
  language_status TEXT DEFAULT 'native'
);

CREATE TABLE IF NOT EXISTS adjudicators (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  institution_id TEXT REFERENCES institutions(id),
  base_score REAL DEFAULT 75,
  gender TEXT,
  independent INTEGER DEFAULT 0,
  trainee INTEGER DEFAULT 0,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS conflicts (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK(type IN ('personal','institutional')),
  adj_id TEXT NOT NULL REFERENCES adjudicators(id) ON DELETE CASCADE,
  target_id TEXT NOT NULL,
  target_type TEXT NOT NULL CHECK(target_type IN ('team','adj'))
);

CREATE TABLE IF NOT EXISTS venues (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  priority INTEGER DEFAULT 1,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS rounds (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  seq INTEGER NOT NULL,
  name TEXT,
  stage TEXT DEFAULT 'preliminary' CHECK(stage IN ('preliminary','elimination')),
  status TEXT DEFAULT 'draft' CHECK(status IN ('draft','confirmed','completed')),
  motion TEXT,
  info_slide TEXT,
  started_at TEXT
);

CREATE TABLE IF NOT EXISTS debates (
  id TEXT PRIMARY KEY,
  round_id TEXT NOT NULL REFERENCES rounds(id) ON DELETE CASCADE,
  venue_id TEXT REFERENCES venues(id),
  og_team_id TEXT REFERENCES teams(id),
  oo_team_id TEXT REFERENCES teams(id),
  cg_team_id TEXT REFERENCES teams(id),
  co_team_id TEXT REFERENCES teams(id),
  bracket INTEGER DEFAULT 0,
  importance INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS debate_adjudicators (
  id TEXT PRIMARY KEY,
  debate_id TEXT NOT NULL REFERENCES debates(id) ON DELETE CASCADE,
  adj_id TEXT NOT NULL REFERENCES adjudicators(id),
  role TEXT DEFAULT 'chair' CHECK(role IN ('chair','panelist','trainee'))
);

CREATE TABLE IF NOT EXISTS ballots (
  id TEXT PRIMARY KEY,
  debate_id TEXT NOT NULL REFERENCES debates(id) ON DELETE CASCADE,
  adj_id TEXT REFERENCES adjudicators(id),
  og_rank INTEGER,
  oo_rank INTEGER,
  cg_rank INTEGER,
  co_rank INTEGER,
  og_points INTEGER,
  oo_points INTEGER,
  cg_points INTEGER,
  co_points INTEGER,
  confirmed INTEGER DEFAULT 0,
  submitted_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS speaker_scores (
  id TEXT PRIMARY KEY,
  ballot_id TEXT NOT NULL REFERENCES ballots(id) ON DELETE CASCADE,
  speaker_id TEXT NOT NULL REFERENCES speakers(id),
  position INTEGER,
  score REAL
);

CREATE TABLE IF NOT EXISTS feedback (
  id TEXT PRIMARY KEY,
  debate_id TEXT NOT NULL REFERENCES debates(id) ON DELETE CASCADE,
  source_adj_id TEXT REFERENCES adjudicators(id),
  target_adj_id TEXT NOT NULL REFERENCES adjudicators(id),
  score INTEGER CHECK(score BETWEEN 1 AND 5),
  comments TEXT,
  submitted_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS checkins (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  round_id TEXT REFERENCES rounds(id),
  entity_id TEXT NOT NULL,
  entity_type TEXT NOT NULL CHECK(entity_type IN ('team','adjudicator')),
  checked_in INTEGER DEFAULT 1,
  timestamp TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS break_categories (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  break_size INTEGER DEFAULT 8,
  rule TEXT DEFAULT 'standard' CHECK(rule IN ('standard','aida'))
);

CREATE TABLE IF NOT EXISTS break_teams (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES break_categories(id) ON DELETE CASCADE,
  team_id TEXT NOT NULL REFERENCES teams(id),
  rank INTEGER,
  remark TEXT DEFAULT 'none' CHECK(remark IN ('none','capped','lost_coin','ineligible'))
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tournament_access (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK(role IN ('admin','staff')),
  invite_token TEXT UNIQUE,
  token_expires_at TEXT,
  accepted INTEGER DEFAULT 0,
  invited_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_teams_tournament ON teams(tournament_id);
CREATE INDEX IF NOT EXISTS idx_speakers_team ON speakers(team_id);
CREATE INDEX IF NOT EXISTS idx_debates_round ON debates(round_id);
CREATE INDEX IF NOT EXISTS idx_ballots_debate ON ballots(debate_id);
CREATE INDEX IF NOT EXISTS idx_speaker_scores_ballot ON speaker_scores(ballot_id);
CREATE INDEX IF NOT EXISTS idx_tournament_access_token ON tournament_access(invite_token);
CREATE INDEX IF NOT EXISTS idx_tournament_access_user ON tournament_access(user_id, tournament_id);
`);

module.exports = db;
