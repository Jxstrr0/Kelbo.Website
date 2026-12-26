-- The tables of the D1 database "longlight-account", used by the account
-- Worker (account.js, beside this file). Run once when the database is
-- made; every line is safe to run again.
--
-- What is kept about a person: an email address, whether they are a
-- Supporter, and Stripe's ids for their records there. Nothing else.
-- Times are milliseconds since 1970.

-- One row per account.
CREATE TABLE IF NOT EXISTS users (
  id              TEXT PRIMARY KEY,            -- a random id, made here
  email           TEXT NOT NULL UNIQUE,        -- lower case
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER,
  stripe_customer TEXT UNIQUE,                 -- Stripe's customer id, once there is one
  lifetime        INTEGER NOT NULL DEFAULT 0,  -- 1 = bought Supporter once
  lifetime_pi     TEXT,                        -- the Stripe payment behind it (so a refund can undo it)
  sub_id          TEXT,                        -- the Stripe subscription, for monthly Supporters
  sub_active      INTEGER NOT NULL DEFAULT 0,  -- 1 = the monthly subscription is running
  gifted          INTEGER NOT NULL DEFAULT 0   -- 1 = Supporter for good, given by Kelbo; nothing from Stripe changes it
);
-- A database made before the gifted column (8 Dec 2026) gets it with
--   ALTER TABLE users ADD COLUMN gifted INTEGER NOT NULL DEFAULT 0;
-- (run once; it isn't safe to run again, so it isn't run from here).
CREATE INDEX IF NOT EXISTS users_sub ON users (sub_id);
CREATE INDEX IF NOT EXISTS users_pi ON users (lifetime_pi);

-- Sign-in links that were emailed. Only a fingerprint of the code is kept.
CREATE TABLE IF NOT EXISTS login_tokens (
  token_hash TEXT PRIMARY KEY,
  email      TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at    INTEGER
);

-- Browsers that are signed in. Only a fingerprint of the cookie is kept.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash   TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL,
  created_at   INTEGER NOT NULL,
  refreshed_at INTEGER NOT NULL,
  expires_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);

-- Stripe messages already dealt with, so a repeat does nothing. Two more
-- kinds of row share it (account.js, webhook): "undone:<payment>", a payment
-- refunded in full or disputed, and "spare:<payment or subscription>", a
-- second one paid by accident, with the Stripe customer in "type".
CREATE TABLE IF NOT EXISTS stripe_events (
  id          TEXT PRIMARY KEY,
  type        TEXT,
  received_at INTEGER NOT NULL
);

-- Counters that slow down someone hammering the forms. The key is a
-- fingerprint of what is counted; rows are deleted once their time is up.
CREATE TABLE IF NOT EXISTS throttle (
  key        TEXT NOT NULL,
  bucket     INTEGER NOT NULL,
  n          INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  PRIMARY KEY (key, bucket)
);
