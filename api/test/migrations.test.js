import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../src/database.js';

test('legacy real listings enter review once and repeated startup preserves later approval', () => {
  const directory = mkdtempSync(join(tmpdir(), 'stayyaar-migration-')),
    filename = join(directory, 'legacy.sqlite');
  const old = new DatabaseSync(filename);
  old.exec(readFileSync(new URL('../src/schema.sql', import.meta.url), 'utf8'));
  old
    .prepare('INSERT INTO users VALUES (?,?,?,?,?,?)')
    .run(
      'legacy-owner',
      'Fixture owner',
      'owner@example.test',
      'unused-fixture-hash',
      'owner',
      '2026-01-01',
    );
  old
    .prepare('INSERT INTO listings VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run(
      'real-fixture',
      'legacy-owner',
      'Pune',
      'Private room',
      12000,
      'published',
      JSON.stringify({ title: 'Legacy fixture property', status: 'published' }),
      0,
      '2026-01-01',
      '2026-01-01',
    );
  old.close();
  try {
    let db = openDatabase(filename);
    assert.equal(db.prepare('SELECT status FROM listings').get().status, 'draft');
    assert.equal(db.prepare('SELECT state FROM listing_moderation').get().state, 'pending');
    assert.equal(
      db.prepare('SELECT max(version) AS version FROM schema_migrations').get().version,
      2,
    );
    db.exec(
      "UPDATE listings SET status='published';UPDATE listing_moderation SET state='approved';",
    );
    db.close();
    db = openDatabase(filename);
    assert.equal(db.prepare('SELECT status FROM listings').get().status, 'published');
    db.close();
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
