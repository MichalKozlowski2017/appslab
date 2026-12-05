-- Anonymous gameplay events of the kitten (POST /api/events). Deliberately without any install, session or device id, no IP.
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
  data        jsonb       NOT NULL DEFAULT '{}'::jsonb,
  -- A random number of each event (not of the player): a batch resent after a lost answer is stored once.
  uid         text
);
CREATE INDEX IF NOT EXISTS events_ts ON events (ts);
CREATE INDEX IF NOT EXISTS events_name_ts ON events (name, ts);
CREATE UNIQUE INDEX IF NOT EXISTS events_uid ON events (uid);
