import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSearchCache } from '../src/cache.js';
import { openDatabase } from '../src/database.js';
import { seedDemo } from '../src/seed.js';
import { searchListings } from '../src/search.js';
import { searchSchema } from '@stayyaar/domain';
import { hashPassword, verifyPassword } from '../src/auth.js';
import { scryptSync } from 'node:crypto';

test('Argon2id passwords verify and legacy scrypt records remain usable', async () => {
  const hash = await hashPassword('correct-passphrase');
  assert.match(hash, /^\$argon2id\$/);
  assert.equal(await verifyPassword('correct-passphrase', hash), true);
  assert.equal(await verifyPassword('incorrect', hash), false);
  const salt = 'a'.repeat(32),
    old = `${salt}:${scryptSync('old-passphrase', salt, 64).toString('hex')}`;
  assert.equal(await verifyPassword('old-passphrase', old), true);
});
test('SQL filtering composes all filters before pagination, including literal injection input', async () => {
  const db = openDatabase(':memory:');
  try {
    await seedDemo(db);
    const result = searchListings(
      db,
      searchSchema.parse({
        city: 'Bengaluru',
        amenities: 'Kitchen,Wi-Fi',
        maxRent: '14000',
        limit: '1',
        sort: 'price-asc',
      }),
    );
    assert.equal(result.total, 1);
    assert.equal(result.listings[0].id, 'bengaluru-coliving');
    assert.equal(searchListings(db, searchSchema.parse({ q: "' OR 1=1 --" })).total, 0);
    assert.equal(
      searchListings(db, searchSchema.parse({ city: 'Pune', limit: '1', page: '2' })).listings
        .length,
      1,
    );
  } finally {
    db.close();
  }
});
test('cache keys isolate revisions and safely recover from corrupt values', async () => {
  const entries = new Map();
  const redis = { get: async (k) => entries.get(k), set: async (k, v) => entries.set(k, v) };
  const cache = createSearchCache(redis);
  await cache.write({ city: 'Pune' }, 1, { total: 2 });
  assert.equal((await cache.read({ city: 'Pune' }, 1)).total, 2);
  assert.equal(await cache.read({ city: 'Pune' }, 2), null);
  assert.equal(await cache.read({ city: 'Delhi' }, 1), null);
  for (const k of entries.keys()) entries.set(k, 'broken');
  assert.equal(await cache.read({ city: 'Pune' }, 1), null);
});
test('cache circuit opens on an unavailable Redis and requests remain bounded', async () => {
  let calls = 0;
  const cache = createSearchCache(
    {
      get: () => {
        calls++;
        return new Promise(() => {});
      },
    },
    { timeout: 10, cooldown: 1000 },
  );
  assert.equal(await cache.read({}, 1), null);
  assert.equal(await cache.read({}, 1), null);
  assert.equal(calls, 1);
});

test('public API negotiates Brotli and exposes protected latency metrics', async () => {
  const { default: request } = await import('supertest');
  const { createApp } = await import('../src/app.js');
  const db = openDatabase(':memory:');
  const previous = process.env.METRICS_TOKEN;
  process.env.METRICS_TOKEN = 'test-only-metrics';
  try {
    await seedDemo(db);
    const app = createApp(db, { rateLimits: false, logger: () => {} });
    const response = await request(app)
      .get('/api/listings')
      .set('Accept-Encoding', 'br')
      .expect(200);
    assert.equal(response.headers['content-encoding'], 'br');
    assert.match(response.headers['x-request-id'], /^[a-f0-9-]{36}$/);
    await request(app).get('/internal/metrics').expect(404);
    const metrics = await request(app)
      .get('/internal/metrics')
      .set('Authorization', 'Bearer test-only-metrics')
      .expect(200);
    assert.match(metrics.text, /stayyaar_http_duration_seconds_bucket/);
  } finally {
    db.close();
    if (previous === undefined) delete process.env.METRICS_TOKEN;
    else process.env.METRICS_TOKEN = previous;
  }
});
test('owner mutations change the cache revision and cannot leak an archived stay', async () => {
  const { default: request } = await import('supertest');
  const { createApp } = await import('../src/app.js');
  const { listingInput } = await import('@stayyaar/domain');
  const db = openDatabase(':memory:');
  const entries = new Map();
  // Fake only the Redis transport; exercise HTTP, SQL and invalidation together.
  const redis = { get: async (k) => entries.get(k), set: async (k, v) => entries.set(k, v) };
  try {
    await seedDemo(db);
    const app = createApp(db, { rateLimits: false, redis, logger: () => {} });
    await request(app).get('/api/listings').expect('X-Cache', 'MISS');
    await request(app).get('/api/listings').expect('X-Cache', 'HIT');
    const login = await request(app)
      .post('/api/auth/login')
      .set('X-Session-Mode', 'bearer')
      .send({ email: 'owner@stayyaar.demo', password: 'StayYaarDemo!2026' });
    const listing = (await request(app).get('/api/listings/sunlit-indiranagar')).body.listing;
    await request(app)
      .put('/api/owner/listings/sunlit-indiranagar')
      .set('Authorization', `Bearer ${login.body.token}`)
      .send({ ...listingInput(listing), status: 'archived' })
      .expect(200);
    const result = await request(app).get('/api/listings').expect('X-Cache', 'MISS');
    assert.equal(result.body.total, 5);
  } finally {
    db.close();
  }
});

test('enquiry idempotency replays one durable result and rejects key reuse with changed input', async () => {
  const { default: request } = await import('supertest');
  const { createApp } = await import('../src/app.js');
  const db = openDatabase(':memory:');
  try {
    await seedDemo(db);
    const app = createApp(db, { rateLimits: false, logger: () => {} });
    const login = await request(app)
      .post('/api/auth/login')
      .set('X-Session-Mode', 'bearer')
      .send({ email: 'guest@stayyaar.demo', password: 'StayYaarDemo!2026' });
    const submit = (body) =>
      request(app)
        .post('/api/listings/sunlit-indiranagar/inquiries')
        .set('Authorization', `Bearer ${login.body.token}`)
        .set('Idempotency-Key', 'replay-test-key-1234')
        .send(body);
    const body = { message: 'Please arrange a visit for this demo stay.', moveIn: '2099-01-01' };
    const first = await submit(body).expect(201),
      second = await submit(body).expect(201);
    assert.equal(first.body.id, second.body.id);
    await submit({ ...body, message: 'This is a different enquiry message.' }).expect(409);
    assert.equal(db.prepare('SELECT count(*) AS count FROM inquiries').get().count, 1);
  } finally {
    db.close();
  }
});

test(
  'live Redis shares cached search results between API instances',
  { skip: !process.env.REDIS_TEST_URL },
  async () => {
    const { createClient } = await import('redis');
    const { default: request } = await import('supertest');
    const { createApp } = await import('../src/app.js');
    const redis = createClient({ url: process.env.REDIS_TEST_URL });
    redis.on('error', () => {});
    await redis.connect();
    const db = openDatabase(':memory:');
    try {
      await seedDemo(db);
      // An isolated revision avoids collisions with other tests sharing a Redis service.
      db.prepare('UPDATE cache_state SET revision=? WHERE id=1').run(
        Math.floor(Math.random() * 1000000000),
      );
      const first = createApp(db, { redis, logger: () => {} }),
        second = createApp(db, { redis, logger: () => {} });
      await request(first).get('/api/listings').expect(200).expect('X-Cache', 'MISS');
      await request(second).get('/api/listings').expect(200).expect('X-Cache', 'HIT');
    } finally {
      db.close();
      await redis.quit();
    }
  },
);
