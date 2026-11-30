import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, createSessionController } from '../src/index.js';

test('an expired stored session is removed and concurrent stale responses emit once', async () => {
  let stored = 'old-token';
  const events = [];
  const session = createSessionController({
    storage: {
      read: async () => stored,
      write: async (value) => {
        stored = value;
      },
    },
  });
  session.subscribe((event) => events.push(event));
  await session.restore();
  const version = session.getVersion();
  await Promise.all([session.expire(version), session.expire(version)]);
  assert.equal(stored, null);
  assert.equal(session.getToken(), null);
  assert.deepEqual(events, [{ reason: 'expired', hadToken: true }]);
});
test('a late 401 from an old request cannot remove a newer login', async () => {
  const session = createSessionController();
  await session.renew('old-token');
  let respond;
  const client = createClient({
    getToken: session.getToken,
    getSessionVersion: session.getVersion,
    onUnauthorized: session.expire,
    fetcher: () =>
      new Promise((resolve) => {
        respond = resolve;
      }),
  });
  const request = client.favorites();
  await Promise.resolve();
  await session.renew('new-token');
  respond(new Response('{}', { status: 401 }));
  await assert.rejects(request, (e) => e.status === 401);
  assert.equal(session.getToken(), 'new-token');
});
test('an old keychain read cannot overwrite a new login', async () => {
  let resolveRead;
  const session = createSessionController({
    storage: {
      read: () =>
        new Promise((resolve) => {
          resolveRead = resolve;
        }),
      write: async () => {},
    },
  });
  const restore = session.restore();
  await session.renew('new-token');
  resolveRead('stale-token');
  await restore;
  assert.equal(session.getToken(), 'new-token');
});
test('queued storage writes preserve a new login after expiry cleanup', async () => {
  let stored;
  let finishClear;
  const writes = [];
  const session = createSessionController({
    storage: {
      read: async () => null,
      write: async (value) => {
        writes.push(value);
        if (value === null)
          await new Promise((resolve) => {
            finishClear = resolve;
          });
        stored = value;
      },
    },
  });
  await session.renew('old-token');
  const expired = session.expire(session.getVersion());
  const newLogin = session.renew('new-token');
  // Allow the queued clear to start, without a timing-dependent sleep.
  while (!finishClear) await Promise.resolve();
  finishClear();
  await Promise.all([expired, newLogin]);
  assert.deepEqual(writes, ['old-token', null, 'new-token']);
  assert.equal(stored, 'new-token');
  assert.equal(session.getToken(), 'new-token');
});
test('failed secure storage does not leave an authenticated token in memory', async () => {
  const events = [];
  const session = createSessionController({
    storage: {
      read: async () => null,
      write: async () => {
        throw new Error('Keychain unavailable');
      },
    },
  });
  session.subscribe((event) => events.push(event));
  await assert.rejects(session.renew('new-token'), /Keychain unavailable/);
  assert.equal(session.getToken(), null);
  assert.equal(events[0].reason, 'storage-error');
});
test('cookie sessions invalidate old requests without reading an HttpOnly cookie', async () => {
  const session = createSessionController();
  await session.renew();
  const old = session.getVersion();
  await session.renew();
  assert.equal(await session.expire(old), false);
  assert.equal(await session.expire(session.getVersion()), true);
});

test('failed expiry cleanup cannot invalidate a newer session', async () => {
  const events = [];
  const session = createSessionController({
    storage: {
      read: async () => null,
      write: async (value) => {
        if (value === null) throw new Error('temporary keychain failure');
      },
    },
  });
  session.subscribe((event) => events.push(event));
  await session.renew('old-token');
  const expired = session.expire(session.getVersion());
  const login = session.renew('new-token');
  await Promise.all([expired, login]);
  assert.equal(session.getToken(), 'new-token');
  assert.equal(events.filter((e) => e.reason === 'storage-error').length, 0);
});
