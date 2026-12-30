CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE CHECK(email=lower(email)),
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('seeker','owner')),
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS listings (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id),
  city TEXT NOT NULL,
  type TEXT NOT NULL,
  monthly_total INTEGER NOT NULL CHECK(monthly_total>0),
  status TEXT NOT NULL CHECK(status IN ('published','draft','archived')),
  details JSONB NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS listings_search ON listings(status,city,monthly_total);
CREATE INDEX IF NOT EXISTS listings_owner ON listings(owner_id);
CREATE TABLE IF NOT EXISTS favorites (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  PRIMARY KEY(user_id,listing_id)
);
CREATE TABLE IF NOT EXISTS inquiries (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES listings(id),
  seeker_id TEXT NOT NULL REFERENCES users(id),
  message TEXT NOT NULL,
  move_in TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','declined','cancelled')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS inquiries_seeker ON inquiries(seeker_id);
CREATE UNIQUE INDEX IF NOT EXISTS inquiries_one_pending ON inquiries(listing_id,seeker_id) WHERE status='pending';
CREATE TABLE IF NOT EXISTS cache_state (id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL);
INSERT INTO cache_state VALUES (1,0) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS idempotency_records (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  response TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  PRIMARY KEY(user_id,key)
);
CREATE INDEX IF NOT EXISTS idempotency_expiry ON idempotency_records(expires_at);
