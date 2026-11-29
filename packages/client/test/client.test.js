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
