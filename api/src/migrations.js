import { readFileSync } from 'node:fs';
export const CURRENT_SCHEMA_VERSION = 2;
const migrations = [
  { version: 2, file: new URL('./migrations/002-accounts.sql', import.meta.url) },
];
const tracking =
  'CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at BIGINT NOT NULL)';
const stageLegacy =
  "INSERT INTO listing_moderation (listing_id,state,requested_at) SELECT id,'pending',? FROM listings WHERE is_demo=0 AND status='published' ON CONFLICT(listing_id) DO NOTHING";

export function migrateSQLite(db) {
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec(tracking);
    const latest =
      db.prepare('SELECT max(version) AS version FROM schema_migrations').get().version || 0;
    if (latest > CURRENT_SCHEMA_VERSION) throw new Error('Database requires a newer API version');
    db.prepare('INSERT INTO schema_migrations VALUES (1,?) ON CONFLICT DO NOTHING').run(Date.now());
    for (const migration of migrations)
      if (migration.version > latest) {
        db.exec(readFileSync(migration.file, 'utf8'));
        if (migration.version === 2) {
          db.prepare(stageLegacy).run(Date.now());
          db.exec(
            "UPDATE cache_state SET revision=revision+1 WHERE id=1 AND EXISTS (SELECT 1 FROM listings WHERE is_demo=0 AND status='published'); UPDATE listings SET status='draft' WHERE is_demo=0 AND status='published';",
          );
        }
        db.prepare('INSERT INTO schema_migrations VALUES (?,?)').run(migration.version, Date.now());
      }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
// The caller holds PostgreSQL's startup advisory lock and transaction.
export async function migratePostgres(query) {
  await query(tracking);
  const latest = Number(
    (await query('SELECT max(version) AS version FROM schema_migrations')).rows[0].version || 0,
  );
  if (latest > CURRENT_SCHEMA_VERSION) throw new Error('Database requires a newer API version');
  await query('INSERT INTO schema_migrations VALUES (1,?) ON CONFLICT DO NOTHING', [Date.now()]);
  for (const migration of migrations)
    if (migration.version > latest) {
      await query(readFileSync(migration.file, 'utf8'));
      if (migration.version === 2) {
        await query(stageLegacy, [Date.now()]);
        await query(
          "UPDATE cache_state SET revision=revision+1 WHERE id=1 AND EXISTS (SELECT 1 FROM listings WHERE is_demo=0 AND status='published'); UPDATE listings SET status='draft' WHERE is_demo=0 AND status='published';",
        );
      }
      await query('INSERT INTO schema_migrations VALUES (?,?)', [migration.version, Date.now()]);
    }
}
