-- Words players typed that the game did not know (Na Literę). No install, session or device id, no IP.
CREATE TABLE IF NOT EXISTS unknown_words (
  id bigserial PRIMARY KEY,
  ts timestamptz NOT NULL DEFAULT now(),
  category text NOT NULL,
  letter text NOT NULL,
  word text NOT NULL,
  build text,
  platform text,
  dev boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS unknown_words_cat ON unknown_words (category, letter);
-- Review decisions: accepted words go to the game data/extra-words.json, rejected ones stay hidden.
CREATE TABLE IF NOT EXISTS word_reviews (
  category text NOT NULL,
  word text NOT NULL,
  verdict text NOT NULL,
  ts timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (category, word)
);
-- Anonymous gameplay events (POST /api/events). Deliberately without any install, session or device id, no IP.
CREATE TABLE IF NOT EXISTS events (
  id          bigserial PRIMARY KEY,
  received_at timestamptz NOT NULL DEFAULT now(),
  ts          timestamptz NOT NULL,
  name        text        NOT NULL,
  build       text,
  platform    text,
  os          text,
  lang        text,
  device      text,
  dev         boolean     NOT NULL DEFAULT false,
  data        jsonb       NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS events_ts ON events (ts);
CREATE INDEX IF NOT EXISTS events_name_ts ON events (name, ts);
-- A random number of each event (not of the player): a batch resent after a lost answer is stored once.
ALTER TABLE events ADD COLUMN IF NOT EXISTS uid text;
CREATE UNIQUE INDEX IF NOT EXISTS events_uid ON events (uid);
