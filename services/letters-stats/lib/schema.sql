-- Words players typed that the game did not know (Na Literę). No install, session or device id; no IP.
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
-- Review decisions: accepted words go to the game's data/extra-words.json, rejected ones stay hidden.
CREATE TABLE IF NOT EXISTS word_reviews (
  category text NOT NULL,
  word text NOT NULL,
  verdict text NOT NULL,
  ts timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (category, word)
);
