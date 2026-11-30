-- Anonymous events from Bystrzakowo. Deliberately without any install, session or device id.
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
