CREATE TABLE IF NOT EXISTS users (
 id SERIAL PRIMARY KEY,
 name TEXT NOT NULL,
 email TEXT NOT NULL UNIQUE,
 password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS readings (
 id SERIAL PRIMARY KEY,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 date DATE NOT NULL,
 slot TEXT NOT NULL CHECK (slot IN ('morning','after_breakfast','after_lunch','after_dinner')),
 value INTEGER NOT NULL CHECK (value BETWEEN 40 AND 600),
 UNIQUE(user_id, date, slot)
);
CREATE INDEX IF NOT EXISTS readings_user_date ON readings(user_id, date);

CREATE TABLE IF NOT EXISTS auth_sessions (
 token_id UUID PRIMARY KEY,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_sessions_expiry ON auth_sessions(expires_at);

ALTER TABLE auth_sessions ADD COLUMN IF NOT EXISTS refresh_hash TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS auth_sessions_refresh_hash ON auth_sessions(refresh_hash);
