import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { migrateSQLite } from './migrations.js';

export function openDatabase(filename = process.env.DATABASE_PATH || './data/stayyaar.sqlite') {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  try {
    if (db.prepare('PRAGMA user_version').get().user_version > 1)
      throw new Error('Unsupported core database schema version');
    db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
    db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
    migrateSQLite(db);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

export function publicListing(row) {
  if (!row) return null;
  return {
    ...(typeof row.details === 'string' ? JSON.parse(row.details) : row.details),
    id: row.id,
    ownerId: row.owner_id,
    status: row.status,
    city: row.city,
    type: row.type,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isDemo: Boolean(row.is_demo),
    verification: 'Not verified',
    householdSource: 'Owner-provided; confirm during a visit',
  };
}
