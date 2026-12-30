CREATE TABLE IF NOT EXISTS account_security (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  verified_at BIGINT,
  disabled INTEGER NOT NULL DEFAULT 0 CHECK(disabled IN (0,1)),
  erasure_state TEXT NOT NULL DEFAULT 'none' CHECK(erasure_state IN ('none','pending','complete'))
);
CREATE TABLE IF NOT EXISTS staff_members (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS auth_actions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK(purpose IN ('verify','reset')),
  expires_at BIGINT NOT NULL,
  used_at BIGINT,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_actions_account ON auth_actions(user_id,purpose,created_at);
CREATE INDEX IF NOT EXISTS auth_actions_expiry ON auth_actions(expires_at);
CREATE TABLE IF NOT EXISTS owner_invitations (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  created_by TEXT NOT NULL REFERENCES users(id),
  expires_at BIGINT NOT NULL,
  used_at BIGINT,
  created_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS background_jobs (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('email','account-erasure')),
  topic TEXT NOT NULL DEFAULT '',
  payload TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','processing','done','failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  run_at BIGINT NOT NULL,
  lease_until BIGINT,
  lease_token TEXT,
  last_error TEXT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS background_jobs_ready ON background_jobs(state,run_at,lease_until);
CREATE INDEX IF NOT EXISTS background_jobs_account ON background_jobs(user_id,kind);
CREATE TABLE IF NOT EXISTS listing_moderation (
  listing_id TEXT PRIMARY KEY REFERENCES listings(id) ON DELETE CASCADE,
  state TEXT NOT NULL CHECK(state IN ('pending','approved','rejected','withdrawn')),
  reason TEXT NOT NULL DEFAULT '',
  requested_at BIGINT NOT NULL,
  reviewed_at BIGINT,
  reviewed_by TEXT REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS listing_moderation_queue ON listing_moderation(state,requested_at);
CREATE TABLE IF NOT EXISTS listing_reports (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES listings(id),
  reporter_id TEXT NOT NULL REFERENCES users(id),
  category TEXT NOT NULL CHECK(category IN ('fake-listing','incorrect-price','misleading-photos','safety','other')),
  message TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'open' CHECK(state IN ('open','reviewed','dismissed')),
  resolution TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL,
  resolved_at BIGINT,
  resolved_by TEXT REFERENCES users(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS listing_reports_one_open ON listing_reports(listing_id,reporter_id) WHERE state='open';
CREATE TABLE IF NOT EXISTS staff_audit (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES users(id),
  action TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS owner_invitations_email ON owner_invitations(email);
CREATE INDEX IF NOT EXISTS owner_invitations_expiry ON owner_invitations(expires_at);
CREATE INDEX IF NOT EXISTS listing_reports_queue ON listing_reports(state,created_at,id);
CREATE INDEX IF NOT EXISTS listing_reports_daily ON listing_reports(reporter_id,created_at);
CREATE INDEX IF NOT EXISTS staff_audit_daily ON staff_audit(actor_id,action,created_at);
CREATE INDEX IF NOT EXISTS staff_audit_time ON staff_audit(created_at,id);
CREATE INDEX IF NOT EXISTS background_jobs_time ON background_jobs(created_at,id);
