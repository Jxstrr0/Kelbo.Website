-- Longlight leaderboards: the D1 database `longlight-scores`, bound to the
-- Worker (.github/worker/scores.js) as DB. Run once when setting up; it is
-- safe to run again.
--
-- scores: one row per player per day per game. id is a SHA-256 hash of
--         "<game>:<player key>", so the table reveals no keys. name is what
--         the player typed, after the Worker's filter ('' once taken down).
--         Rows are deleted after 30 days, or at once when the player leaves.
-- nameless: players whose name was taken down by hand. They still play, but
--         their scores show without a name.
-- usage:  new rows per day, per game ("flarestack") and per address
--         ("a:<fingerprint of the day and the address>", kept two days).

CREATE TABLE IF NOT EXISTS scores (
  game TEXT NOT NULL,
  day TEXT NOT NULL,
  id TEXT NOT NULL,
  score INTEGER NOT NULL,
  assisted INTEGER NOT NULL,
  name TEXT NOT NULL,
  renames INTEGER NOT NULL DEFAULT 0,
  received_at INTEGER NOT NULL,
  PRIMARY KEY (game, day, id)
);

CREATE INDEX IF NOT EXISTS scores_board ON scores (game, day, score DESC, received_at);
CREATE INDEX IF NOT EXISTS scores_player ON scores (game, id);

CREATE TABLE IF NOT EXISTS usage (
  day TEXT NOT NULL,
  who TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, who)
);

CREATE TABLE IF NOT EXISTS nameless (
  id TEXT PRIMARY KEY
);
