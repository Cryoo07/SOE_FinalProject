-- Banana Quiz - PostgreSQL schema
--
-- Run this once against an empty database:
--   psql -U postgres -d banana_quiz -f db/schema.sql
-- or with the helper script:
--   npm run db:init
--
-- The server also applies a defensive ALTER on start-up, but these CREATE
-- statements are the authoritative definition of the schema.

CREATE TABLE IF NOT EXISTS users (
    id            BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username      VARCHAR(50) NOT NULL UNIQUE,
    password_hash TEXT        NOT NULL, -- bcrypt hash, never the plain password
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    role          VARCHAR(20) NOT NULL DEFAULT 'user'
                  CONSTRAINT users_role_check CHECK (role IN ('user', 'admin'))
);

CREATE TABLE IF NOT EXISTS scores (
    id         BIGINT      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    score      INTEGER     NOT NULL CHECK (score >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Supports the "best score" aggregation used by /api/profile and /api/leaderboard.
CREATE INDEX IF NOT EXISTS scores_user_id_idx ON scores (user_id);

-- Supports ORDER BY score DESC on the leaderboard.
CREATE INDEX IF NOT EXISTS scores_score_idx ON scores (score DESC);
