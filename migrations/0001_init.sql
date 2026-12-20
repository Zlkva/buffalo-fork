-- Catalog of source files and their index state.
CREATE TABLE files (
  path        TEXT PRIMARY KEY,          -- origin path, e.g. /vods/public/dec_2026/x.mp4 (decoded)
  dir         TEXT NOT NULL,             -- e.g. /vods/public/dec_2026/
  name        TEXT NOT NULL,
  listed_size TEXT,                      -- size as shown in the origin listing ("39 GB")
  modified    TEXT,                      -- listing timestamp
  first_seen  INTEGER NOT NULL,          -- unix ms
  last_seen   INTEGER NOT NULL,
  status      TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','queued','indexing','ready','failed','unsupported','gone')),
  status_at   INTEGER NOT NULL,
  attempts    INTEGER NOT NULL DEFAULT 0,
  error       TEXT,
  version     TEXT,                      -- current index version token (R2 prefix component)
  size        INTEGER,
  etag        TEXT,
  duration    REAL,
  segments    INTEGER,
  index_bytes INTEGER,
  codecs      TEXT,
  resolution  TEXT,
  warnings    TEXT,
  indexed_at  INTEGER,
  index_ms    INTEGER,
  plays       INTEGER NOT NULL DEFAULT 0, -- playlist fetches (approximate)
  last_play   INTEGER
);
CREATE INDEX files_status ON files(status);
CREATE INDEX files_dir ON files(dir);

-- Small key/value state (crawl bookkeeping, counters).
CREATE TABLE state (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Recent activity for the admin panel.
CREATE TABLE events (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  at    INTEGER NOT NULL,
  kind  TEXT NOT NULL,
  path  TEXT,
  detail TEXT
);
CREATE INDEX events_at ON events(at);
