-- Longlight cloud saves: the D1 database `longlight-saves`, bound to the
-- Worker (.github/worker/saves.js) as DB. Run once when setting up; it is
-- safe to run again.
--
-- saves: one row per player per game, the latest copy. id is a SHA-256 hash
--        of "<game>:<cloud code>", so the table reveals no codes. body is
--        { savedAt, receivedAt, code }, where code is the game's own backup
--        code. prev is the copy from an earlier day (prev_day), kept so a bad
--        overwrite can be undone by hand. A row nobody has written to for a
--        year is deleted by the Worker.
-- usage: brand-new codes taken in, per day and game. The Worker stops at a
--        daily limit so the database cannot be filled, and deletes days
--        older than 30.

CREATE TABLE IF NOT EXISTS saves (
  game TEXT NOT NULL,
  id TEXT NOT NULL,
  day TEXT NOT NULL,
  saved_at INTEGER NOT NULL,
  received_at INTEGER NOT NULL,
  hash TEXT NOT NULL,
  body TEXT NOT NULL,
  prev TEXT,
  prev_day TEXT,
  PRIMARY KEY (game, id)
);

CREATE INDEX IF NOT EXISTS saves_received ON saves (received_at);

CREATE TABLE IF NOT EXISTS usage (
  day TEXT NOT NULL,
  game TEXT NOT NULL,
  new_saves INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, game)
);
