import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, ApiError } from '../src/index.js';
test('native session headers and cookies have distinct contracts', async () => {
  let captured;
  const fetcher = async (url, options) => {
    captured = { url, options };
    return new Response(JSON.stringify({ user: { id: 'guest' } }), { status: 200 });
  };
  const native = createClient({
    baseUrl: 'https://api.example.test/api',
    sessionMode: 'bearer',
    getToken: () => 'opaque-token',
    fetcher,
  });
  await native.listings({ city: 'New Delhi', type: '', maxRent: 0 });
  assert.match(captured.url, /city=New\+Delhi/);
  assert.ok(!captured.url.includes('type='));
  assert.equal(captured.options.headers.Authorization, 'Bearer opaque-token');
  assert.equal(captured.options.headers['X-Session-Mode'], 'bearer');
  await createClient({ fetcher }).me();
  assert.equal(captured.options.headers.Authorization, undefined);
  assert.equal(captured.options.credentials, 'include');
});
test('API validation details survive the shared HTTP boundary', async () => {
  const client = createClient({
    fetcher: async () =>
      new Response(
        JSON.stringify({
          error: 'Invalid date',
          fields: [{ path: 'moveIn', message: 'Invalid date' }],
        }),
        { status: 422 },
      ),
  });
  await assert.rejects(
    client.inquire('id', { moveIn: 'bad', message: 'Hello' }),
    (e) => e instanceof ApiError && e.status === 422 && e.fields[0].path === 'moveIn',
  );
});

test('request deadlines still apply when a caller supplies a cancellation signal', async () => {
  const caller = new AbortController();
  const client = createClient({
    timeoutMs: 10,
    fetcher: async (_url, { signal }) =>
      new Promise((_resolve, reject) =>
        signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), {
          once: true,
        }),
      ),
  });
  await assert.rejects(
    client.listings({}, caller.signal),
    (e) => e instanceof ApiError && e.status === 408,
  );
  assert.equal(caller.signal.aborted, false);
});
test('caller cancellation is preserved without masquerading as a timeout', async () => {
  const caller = new AbortController();
  const client = createClient({
    fetcher: async (_url, { signal }) => {
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      return new Promise((_resolve, reject) =>
        signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), {
          once: true,
        }),
      );
    },
  });
  const result = client.listings({}, caller.signal);
  caller.abort();
  await assert.rejects(result, (e) => e.name === 'AbortError');
});
test('protected 401 responses report their captured revision; failed login does not expire a session', async () => {
  const expired = [];
  const client = createClient({
    getSessionVersion: () => 7,
    onUnauthorized: (v) => expired.push(v),
    fetcher: async () => new Response('{}', { status: 401 }),
  });
  await assert.rejects(client.favorites(), (e) => e.status === 401);
  await assert.rejects(
    client.login({ email: 'guest@example.com', password: 'wrong' }),
    (e) => e.status === 401,
  );
  assert.deepEqual(expired, [7]);
});
test('native requests never fall back to an ambient browser cookie', async () => {
  let credentials;
  await createClient({
    sessionMode: 'bearer',
    fetcher: async (_url, options) => {
      credentials = options.credentials;
      return new Response('{}');
    },
  }).me();
  assert.equal(credentials, 'omit');
});

test('network failures show a readable connection error and do not expire sign-in', async () => {
  let expired = false;
  const client = createClient({
    onUnauthorized: () => {
      expired = true;
    },
    fetcher: async () => {
      throw new TypeError('fetch failed: native transport error');
    },
  });
  await assert.rejects(
    client.me(),
    (e) => e instanceof ApiError && e.status === 0 && /Check your connection/.test(e.message),
  );
  assert.equal(expired, false);
});
