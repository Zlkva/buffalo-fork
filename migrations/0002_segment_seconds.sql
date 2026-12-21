-- Segment length each file was indexed with, so a SEGMENT_SECONDS change can be migrated gradually.
ALTER TABLE files ADD COLUMN segment_seconds REAL;

-- Index versions replaced by a re-index. They stay servable for a grace period (viewers who
-- loaded the old playlist keep playing), then the cron deletes their objects.
CREATE TABLE retired_versions (
  path       TEXT NOT NULL,
  version    TEXT NOT NULL,
  retired_at INTEGER NOT NULL,
  PRIMARY KEY (path, version)
);
