import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/database.js';
import { asyncStorage } from '../src/storage.js';
import { enqueue, createWorker } from '../src/queue.js';

test('independent workers claim each ready job once during normal processing', async () => {
  const raw = openDatabase(':memory:'),
    db = asyncStorage(raw),
    seen = [];
  const handlers = {
    email: async (job) => {
      seen.push(job.id);
      await new Promise(setImmediate);
    },
  };
  const a = createWorker(raw, handlers, { logger: () => {} }),
    b = createWorker(raw, handlers, { logger: () => {} });
  try {
    for (let i = 0; i < 4; i++) await enqueue(db, { kind: 'email', payload: { fixture: i } });
    await Promise.all([a.runOnce(), b.runOnce()]);
    await Promise.all([a.runOnce(), b.runOnce()]);
    assert.equal(new Set(seen).size, 4);
    assert.equal(seen.length, 4);
    const rows = raw.prepare('SELECT state,payload FROM background_jobs').all();
    assert.ok(rows.every((row) => row.state === 'done' && row.payload === '{}'));
  } finally {
    await a.stop();
    await b.stop();
    raw.close();
  }
});
test('retry deadlines, attempt limits and redacted transport errors survive worker recreation', async () => {
  const raw = openDatabase(':memory:'),
    db = asyncStorage(raw);
  let now = 1000000;
  const records = [];
  const handlers = {
    email: async () => {
      const error = new Error('Do not log private recipient or SMTP credentials');
      error.code = 'ECONNECTION';
      throw error;
    },
  };
  const worker = createWorker(raw, handlers, {
    clock: () => now,
    maxAttempts: 2,
    logger: (r) => records.push(r),
  });
  try {
    const id = await enqueue(
      db,
      { kind: 'email', payload: { token: 'fixture-sensitive-value' } },
      now,
    );
    assert.equal(await worker.runOnce(), true);
    let job = raw.prepare('SELECT * FROM background_jobs WHERE id=?').get(id);
    assert.equal(job.state, 'pending');
    assert.equal(job.attempts, 1);
    assert.equal(job.last_error, 'ECONNECTION');
    assert.equal(await worker.runOnce(), false);
    now = Number(job.run_at) + 1;
    assert.equal(await worker.runOnce(), true);
    job = raw.prepare('SELECT * FROM background_jobs WHERE id=?').get(id);
    assert.equal(job.state, 'failed');
    assert.equal(job.payload, '{}');
    assert.equal(job.attempts, 2);
    assert.ok(!JSON.stringify(records).includes('fixture-sensitive-value'));
    assert.ok(!JSON.stringify(records).includes('SMTP credentials'));
  } finally {
    await worker.stop();
    raw.close();
  }
});
test('a stale worker cannot acknowledge a job whose lease was reclaimed', async () => {
  const raw = openDatabase(':memory:'),
    db = asyncStorage(raw);
  let now = 1000000,
    entered,
    release;
  const started = new Promise((resolve) => {
      entered = resolve;
    }),
    pending = new Promise((resolve) => {
      release = resolve;
    });
  const a = createWorker(
    raw,
    {
      email: async () => {
        entered();
        await pending;
      },
    },
    { clock: () => now, leaseMs: 10, logger: () => {} },
  );
  const b = createWorker(
    raw,
    { email: async () => {} },
    { clock: () => now, leaseMs: 10, logger: () => {} },
  );
  try {
    const id = await enqueue(db, { kind: 'email', payload: { fixture: true } }, now);
    const first = a.runOnce();
    await started;
    now += 11;
    await b.runOnce();
    const second = raw
      .prepare('SELECT state,attempts,updated_at FROM background_jobs WHERE id=?')
      .get(id);
    release();
    await first;
    const after = raw
      .prepare('SELECT state,attempts,updated_at FROM background_jobs WHERE id=?')
      .get(id);
    assert.deepEqual(after, second);
    assert.equal(after.state, 'done');
    assert.equal(after.attempts, 2);
  } finally {
    release();
    await a.stop();
    await b.stop();
    raw.close();
  }
});

test('crashed leases have a retry ceiling and malformed payloads are dead-lettered', async () => {
  const raw = openDatabase(':memory:'),
    db = asyncStorage(raw);
  let deliveries = 0;
  const worker = createWorker(
    raw,
    {
      email: async () => {
        deliveries++;
      },
    },
    { maxAttempts: 2, logger: () => {} },
  );
  try {
    const id = await enqueue(db, { kind: 'email', payload: { token: 'sensitive' } });
    raw
      .prepare("UPDATE background_jobs SET state='processing',attempts=2,lease_until=0 WHERE id=?")
      .run(id);
    await worker.runOnce();
    assert.equal(deliveries, 0);
    assert.equal(
      raw.prepare('SELECT state FROM background_jobs WHERE id=?').get(id).state,
      'failed',
    );
    const malformed = await enqueue(db, { kind: 'email', payload: {} });
    raw.prepare('UPDATE background_jobs SET payload=? WHERE id=?').run('{broken', malformed);
    await worker.runOnce();
    const row = raw
      .prepare('SELECT state,payload,last_error FROM background_jobs WHERE id=?')
      .get(malformed);
    assert.equal(row.state, 'failed');
    assert.equal(row.payload, '{}');
    assert.equal(row.last_error, 'INVALID_JOB_PAYLOAD');
    await worker.stop();
    assert.equal(await worker.runOnce(), false);
  } finally {
    await worker.stop();
    raw.close();
  }
});
