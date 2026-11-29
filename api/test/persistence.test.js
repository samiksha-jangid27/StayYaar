import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../src/database.js';
import { seedDemo } from '../src/seed.js';
test('database reopens without losing records and seeding is idempotent', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'stayyaar-test-'));
  const filename = join(directory, 'test.sqlite');
  let db;
  try {
    db = openDatabase(filename);
    assert.equal(await seedDemo(db), true);
    db.prepare('INSERT INTO favorites VALUES (?, ?)').run('demo-seeker', 'sunlit-indiranagar');
    db.close();
    db = openDatabase(filename);
    assert.equal(await seedDemo(db), false);
    assert.equal(db.prepare('SELECT COUNT(*) as count FROM listings').get().count, 6);
    assert.equal(
      db.prepare('SELECT listing_id FROM favorites').get().listing_id,
      'sunlit-indiranagar',
    );
  } finally {
    db?.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
