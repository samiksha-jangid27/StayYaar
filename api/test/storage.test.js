import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/database.js';
import { asyncStorage } from '../src/storage.js';

test('an awaited SQLite transaction cannot expose uncommitted changes to another request', async () => {
  const raw = openDatabase(':memory:'),
    db = asyncStorage(raw);
  let entered, release;
  const ready = new Promise((resolve) => {
    entered = resolve;
  });
  const pending = new Promise((resolve) => {
    release = resolve;
  });
  try {
    const write = db.transaction(async () => {
      await db.prepare('UPDATE cache_state SET revision=99 WHERE id=1').run();
      entered();
      await pending;
      throw new Error('Test rollback');
    });
    const rejected = assert.rejects(write, /Test rollback/);
    await ready;
    let observed = false;
    const read = db
      .prepare('SELECT revision FROM cache_state WHERE id=1')
      .get()
      .then((row) => {
        observed = true;
        return row;
      });
    await new Promise(setImmediate);
    assert.equal(observed, false);
    release();
    await rejected;
    assert.equal((await read).revision, 0);
  } finally {
    raw.close();
  }
});
