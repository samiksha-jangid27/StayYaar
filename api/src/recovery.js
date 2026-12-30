import { DatabaseSync, backup } from 'node:sqlite';
import { mkdirSync, mkdtempSync, chmodSync, linkSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { CURRENT_SCHEMA_VERSION } from './migrations.js';

const columns = {
  users: ['id', 'name', 'email', 'password_hash', 'role', 'created_at'],
  sessions: ['token_hash', 'user_id', 'expires_at'],
  listings: [
    'id',
    'owner_id',
    'city',
    'type',
    'monthly_total',
    'status',
    'details',
    'is_demo',
    'created_at',
    'updated_at',
  ],
  favorites: ['user_id', 'listing_id'],
  inquiries: ['id', 'listing_id', 'seeker_id', 'message', 'move_in', 'status', 'created_at'],
};
function validate(db) {
  const version = db.prepare('PRAGMA user_version').get().user_version;
  if (version !== 1) throw new Error(`Unsupported database schema version: ${version}`);
  if (
    db
      .prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name='schema_migrations'")
      .get()
  ) {
    const latest = db
      .prepare('SELECT max(version) AS version FROM schema_migrations')
      .get().version;
    if (latest > CURRENT_SCHEMA_VERSION) throw new Error('Unsupported application schema version');
  }
  const check = db.prepare('PRAGMA integrity_check').all();
  if (check.length !== 1 || check[0].integrity_check !== 'ok')
    throw new Error('Database integrity check failed');
  if (db.prepare('PRAGMA foreign_key_check').all().length)
    throw new Error('Database contains broken foreign keys');
  if (db.prepare("SELECT name FROM sqlite_schema WHERE type IN ('trigger', 'view')").all().length)
    throw new Error('Unexpected triggers or views in the database');
  const counts = {};
  for (const [table, names] of Object.entries(columns)) {
    if (!db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name = ?").get(table))
      throw new Error(`Missing application table: ${table}`);
    db.prepare(`SELECT ${names.join(',')} FROM ${table} LIMIT 0`);
    counts[table] = db.prepare(`SELECT count(*) AS count FROM ${table}`).get().count;
  }
  return { schemaVersion: version, counts };
}
export function inspectDatabase(filename) {
  const db = new DatabaseSync(resolve(filename), { readOnly: true });
  try {
    db.exec('PRAGMA trusted_schema=OFF');
    return validate(db);
  } finally {
    db.close();
  }
}

async function copyDatabase(source, destination, restore) {
  if (resolve(source) === resolve(destination))
    throw new Error('Source and destination must differ');
  const db = new DatabaseSync(resolve(source), { readOnly: true });
  let temporary;
  try {
    db.exec('PRAGMA trusted_schema=OFF');
    mkdirSync(dirname(resolve(destination)), { recursive: true, mode: 0o700 });
    temporary = mkdtempSync(join(dirname(resolve(destination)), '.stayyaar-recovery-'));
    const snapshot = join(temporary, 'snapshot.sqlite');
    await backup(db, snapshot);
    const copy = new DatabaseSync(snapshot);
    let report;
    try {
      copy.exec('PRAGMA trusted_schema=OFF');
      validate(copy);
      if (restore) {
        copy.exec('PRAGMA journal_mode=DELETE; DELETE FROM sessions;');
        if (
          copy
            .prepare(
              "SELECT name FROM sqlite_schema WHERE type='table' AND name='idempotency_records'",
            )
            .get()
        )
          copy.exec('DELETE FROM idempotency_records');
        for (const table of ['auth_actions', 'owner_invitations', 'staff_members'])
          if (
            copy.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name=?").get(table)
          )
            copy.exec(`DELETE FROM ${table}`);
        if (
          copy
            .prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name='background_jobs'")
            .get()
        ) {
          copy.exec("DELETE FROM background_jobs WHERE kind='email'");
          copy
            .prepare(
              "UPDATE background_jobs SET state='pending',lease_token=NULL,lease_until=NULL,run_at=? WHERE kind='account-erasure' AND state='processing'",
            )
            .run(Date.now());
        }
      }
      report = validate(copy);
    } finally {
      copy.close();
    }
    chmodSync(snapshot, 0o600);
    // Publish only a complete snapshot, atomically refusing existing destinations.
    linkSync(snapshot, resolve(destination));
    return report;
  } finally {
    db.close();
    if (temporary) rmSync(temporary, { recursive: true, force: true });
  }
}
export const backupDatabase = (source, destination) => copyDatabase(source, destination, false);
export const restoreDatabase = (source, destination) => copyDatabase(source, destination, true);
