import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { openDatabase } from '../src/database.js';
import { openPostgresDatabase } from '../src/postgres.js';
import { seedDemo, DEMO_PASSWORD } from '../src/seed.js';
import { importSqlite } from '../src/import-sqlite.js';
import { createApp } from '../src/app.js';
import { listingInput } from '@stayyaar/domain';

test(
  'PostgreSQL preserves data and access boundaries across independent API instances',
  {
    skip: !process.env.POSTGRES_TEST_URL,
    timeout: 60000,
  },
  async (t) => {
    const schema = `ci_${randomUUID().replaceAll('-', '')}`;
    const firstDb = await openPostgresDatabase(process.env.POSTGRES_TEST_URL, { schema });
    const secondDb = await openPostgresDatabase(process.env.POSTGRES_TEST_URL, { schema });
    const source = openDatabase(':memory:');
    const first = createApp(firstDb, { rateLimits: false, logger: () => {} });
    const second = createApp(secondDb, { rateLimits: false, logger: () => {} });
    try {
      await seedDemo(source);
      await t.test(
        'migration is transactional, preserves inventory and revokes source sessions',
        async () => {
          source
            .prepare('INSERT INTO sessions VALUES (?,?,?)')
            .run('old-session', 'demo-seeker', Date.now() + 10000);
          const report = await importSqlite(source, firstDb, { allowDemo: true });
          assert.equal(report.counts.listings, 6);
          assert.equal(
            Number((await firstDb.prepare('SELECT count(*) AS count FROM sessions').get()).count),
            0,
          );
          await assert.rejects(
            importSqlite(source, firstDb, { allowDemo: true }),
            /empty destination/,
          );
          assert.equal(
            Number((await firstDb.prepare('SELECT count(*) AS count FROM users').get()).count),
            2,
          );
        },
      );
      const login = async (app, email) => {
        const result = await request(app)
          .post('/api/auth/login')
          .set('X-Session-Mode', 'bearer')
          .send({ email, password: DEMO_PASSWORD })
          .expect(200);
        return `Bearer ${result.body.token}`;
      };
      const guest = await login(first, 'guest@stayyaar.demo');
      const owner = await login(second, 'owner@stayyaar.demo');
      await t.test(
        'SQL filters and pagination agree across backends and treat injection as literal text',
        async () => {
          const result = await request(second)
            .get('/api/listings')
            .query({
              city: 'bengaluru',
              amenities: 'Kitchen,Wi-Fi',
              maxRent: 14000,
              months: 3,
              moveIn: '2099-01-01',
              limit: 1,
            })
            .expect(200);
          assert.equal(result.body.total, 1);
          assert.equal(result.body.listings[0].id, 'bengaluru-coliving');
          const page = await request(first)
            .get('/api/listings')
            .query({ city: 'Pune', page: 2, limit: 1 })
            .expect(200);
          assert.equal(page.body.total, 2);
          assert.equal(page.body.listings.length, 1);
          const injection = await request(second)
            .get('/api/listings')
            .query({ q: "' OR 1=1 --" })
            .expect(200);
          assert.equal(injection.body.total, 0);
        },
      );
      await t.test('sessions and idempotent favourites work across API instances', async () => {
        await request(second).get('/api/auth/me').set('Authorization', guest).expect(200);
        await Promise.all(
          [first, second].map((app) =>
            request(app)
              .put('/api/favorites/sunlit-indiranagar')
              .set('Authorization', guest)
              .expect(200),
          ),
        );
        const saved = await request(second)
          .get('/api/favorites')
          .set('Authorization', guest)
          .expect(200);
        assert.equal(saved.body.listings.length, 1);
        await request(first).get('/api/owner/listings').set('Authorization', guest).expect(403);
      });
      let inquiryId;
      await t.test(
        'concurrent enquiry retries produce one result and one durable record',
        async () => {
          const send = (app) =>
            request(app)
              .post('/api/listings/sunlit-indiranagar/inquiries')
              .set('Authorization', guest)
              .set('Idempotency-Key', 'parallel-enquiry-test-1234')
              .send({
                message: 'Please arrange a visit for this sample property.',
                moveIn: '2099-01-01',
              })
              .expect(201);
          const [a, b] = await Promise.all([send(first), send(second)]);
          inquiryId = a.body.id;
          assert.equal(a.body.id, b.body.id);
          assert.equal(
            Number((await firstDb.prepare('SELECT count(*) AS count FROM inquiries').get()).count),
            1,
          );
          const inbox = await request(second)
            .get('/api/inquiries')
            .set('Authorization', owner)
            .expect(200);
          assert.equal(inbox.body.inquiries[0].title, 'The Sunday House');
        },
      );
      await t.test('racing status transitions resolve only once', async () => {
        const results = await Promise.all([
          request(first)
            .patch(`/api/inquiries/${inquiryId}`)
            .set('Authorization', owner)
            .send({ status: 'accepted' }),
          request(second)
            .patch(`/api/inquiries/${inquiryId}`)
            .set('Authorization', guest)
            .send({ status: 'cancelled' }),
        ]);
        assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
      });
      await t.test(
        'owner edits persist across instances and archived details stay private',
        async () => {
          const listing = (await request(first).get('/api/listings/sunlit-indiranagar').expect(200))
            .body.listing;
          await request(second)
            .put('/api/owner/listings/sunlit-indiranagar')
            .set('Authorization', owner)
            .send({ ...listingInput(listing), status: 'archived' })
            .expect(200);
          await request(first).get('/api/listings/sunlit-indiranagar').expect(404);
          await request(first)
            .get('/api/listings/sunlit-indiranagar')
            .set('Authorization', owner)
            .expect(200);
          const saved = await request(first)
            .get('/api/favorites')
            .set('Authorization', guest)
            .expect(200);
          assert.equal(saved.body.listings.length, 0);
        },
      );
      await t.test('failed transactions roll back every write', async () => {
        const before = (await firstDb.prepare('SELECT revision FROM cache_state WHERE id=1').get())
          .revision;
        await assert.rejects(
          firstDb.transaction(async () => {
            await firstDb.prepare('UPDATE cache_state SET revision=99 WHERE id=1').run();
            throw new Error('Test rollback');
          }),
          /Test rollback/,
        );
        assert.equal(
          (await secondDb.prepare('SELECT revision FROM cache_state WHERE id=1').get()).revision,
          before,
        );
      });
    } finally {
      source.close();
      await secondDb.close();
      await firstDb.exec(`DROP SCHEMA "${schema}" CASCADE`);
      await firstDb.close();
    }
  },
);
