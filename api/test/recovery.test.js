import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync,
  rmSync,
  existsSync,
  statSync,
  writeFileSync,
  readFileSync,
  readdirSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../src/database.js';
import { seedDemo } from '../src/seed.js';
import { backupDatabase, restoreDatabase, inspectDatabase } from '../src/recovery.js';

async function fixture(run) {
  const directory = mkdtempSync(join(tmpdir(), 'stayyaar-recovery-test-'));
  const source = join(directory, 'live.sqlite');
  const db = openDatabase(source);
  try {
    await seedDemo(db);
    await run({ directory, source, db });
  } finally {
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
}
test('backup includes committed WAL data while the writer remains open', () =>
  fixture(async ({ directory, source, db }) => {
    db.prepare('INSERT INTO favorites VALUES (?,?)').run('demo-seeker', 'sunlit-indiranagar');
    const destination = join(directory, 'backup.sqlite');
    const report = await backupDatabase(source, destination);
    assert.equal(report.counts.favorites, 1);
    assert.equal(report.counts.listings, 6);
    assert.equal(statSync(destination).mode & 0o777, 0o600);
    db.prepare('DELETE FROM favorites').run();
    assert.equal(inspectDatabase(destination).counts.favorites, 1);
    assert.equal(inspectDatabase(source).counts.favorites, 0);
  }));
test('restore preserves accounts and enquiries but revokes old sessions', () =>
  fixture(async ({ directory, source, db }) => {
    db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(
      'example-session-hash',
      'demo-seeker',
      Date.now() + 100000,
    );
    db.prepare('INSERT INTO inquiries VALUES (?,?,?,?,?,?,?)').run(
      'example-inquiry',
      'sunlit-indiranagar',
      'demo-seeker',
      'A demo enquiry to preserve.',
      '2099-01-01',
      'pending',
      new Date().toISOString(),
    );
    const snapshot = join(directory, 'backup.sqlite'),
      restored = join(directory, 'recovered.sqlite');
    await backupDatabase(source, snapshot);
    const report = await restoreDatabase(snapshot, restored);
    assert.equal(report.counts.sessions, 0);
    assert.equal(report.counts.users, 2);
    assert.equal(report.counts.inquiries, 1);
    assert.equal(inspectDatabase(snapshot).counts.sessions, 1);
    assert.equal(inspectDatabase(source).counts.sessions, 1);
    const recovered = openDatabase(restored);
    try {
      assert.equal(
        recovered.prepare('SELECT message FROM inquiries').get().message,
        'A demo enquiry to preserve.',
      );
    } finally {
      recovered.close();
    }
  }));
test('neither operation overwrites an existing file or the source', () =>
  fixture(async ({ directory, source }) => {
    const destination = join(directory, 'important-file');
    writeFileSync(destination, 'keep this file');
    for (const operation of [backupDatabase, restoreDatabase]) {
      await assert.rejects(operation(source, destination), (e) => e.code === 'EEXIST');
      await assert.rejects(operation(source, source), /must differ/);
    }
    assert.equal(readFileSync(destination, 'utf8'), 'keep this file');
    assert.equal(
      readdirSync(directory).filter((name) => name.startsWith('.stayyaar-recovery-')).length,
      0,
    );
  }));
test('missing sources are not created and unsupported schemas are rejected', () =>
  fixture(async ({ directory, source, db }) => {
    const missing = join(directory, 'missing.sqlite'),
      destination = join(directory, 'backup.sqlite');
    await assert.rejects(backupDatabase(missing, destination));
    assert.equal(existsSync(missing), false);
    db.exec('PRAGMA user_version=99');
    await assert.rejects(backupDatabase(source, destination), /Unsupported/);
    assert.equal(existsSync(destination), false);
  }));
test('corrupt input and broken relationships fail before publishing a restore', () =>
  fixture(async ({ directory, source, db }) => {
    const corrupt = join(directory, 'corrupt.sqlite'),
      destination = join(directory, 'restored.sqlite');
    writeFileSync(corrupt, 'not a SQLite database');
    await assert.rejects(restoreDatabase(corrupt, destination));
    assert.equal(existsSync(destination), false);
    db.exec('PRAGMA foreign_keys=OFF');
    db.prepare('INSERT INTO favorites VALUES (?,?)').run('missing-user', 'sunlit-indiranagar');
    await assert.rejects(restoreDatabase(source, destination), /foreign keys/);
    assert.equal(existsSync(destination), false);
  }));
test('unexpected triggers are rejected without executing them', () =>
  fixture(async ({ directory, source, db }) => {
    db.exec('CREATE TRIGGER unexpected AFTER DELETE ON sessions BEGIN DELETE FROM users; END');
    await assert.rejects(
      restoreDatabase(source, join(directory, 'restored.sqlite')),
      /triggers or views/,
    );
    assert.equal(db.prepare('SELECT count(*) AS count FROM users').get().count, 2);
  }));

test('restore clears action links and staff grants while resuming account erasure', () =>
  fixture(async ({ directory, source, db }) => {
    const now = Date.now();
    db.prepare('INSERT INTO staff_members VALUES (?,?)').run('demo-owner', now);
    db.prepare('INSERT INTO auth_actions VALUES (?,?,?,?,?,?)').run(
      'fixture-hash',
      'demo-owner',
      'verify',
      now + 10000,
      null,
      now,
    );
    db.prepare('INSERT INTO owner_invitations VALUES (?,?,?,?,?,?)').run(
      'invitation',
      'fixture@example.test',
      'demo-owner',
      now + 10000,
      null,
      now,
    );
    for (const [id, kind] of [
      ['mail', 'email'],
      ['erase', 'account-erasure'],
    ])
      db.prepare(
        "INSERT INTO background_jobs (id,user_id,kind,payload,state,lease_token,lease_until,run_at,created_at,updated_at) VALUES (?,?,?,'{}','processing','lease',?,?,?,?)",
      ).run(id, 'demo-owner', kind, now + 10000, now, now, now);
    const destination = join(directory, 'restored.sqlite');
    await restoreDatabase(source, destination);
    const restored = openDatabase(destination);
    try {
      for (const table of ['auth_actions', 'owner_invitations', 'staff_members'])
        assert.equal(restored.prepare(`SELECT count(*) AS n FROM ${table}`).get().n, 0);
      assert.equal(
        restored.prepare("SELECT count(*) AS n FROM background_jobs WHERE kind='email'").get().n,
        0,
      );
      const job = restored.prepare("SELECT * FROM background_jobs WHERE id='erase'").get();
      assert.equal(job.state, 'pending');
      assert.equal(job.lease_token, null);
    } finally {
      restored.close();
    }
    db.prepare('INSERT INTO schema_migrations VALUES (99,?)').run(now);
    await assert.rejects(
      backupDatabase(source, join(directory, 'future.sqlite')),
      /Unsupported application/,
    );
  }));
