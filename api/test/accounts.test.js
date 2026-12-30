import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { openDatabase } from '../src/database.js';
import { asyncStorage } from '../src/storage.js';
import { seedDemo, DEMO_PASSWORD } from '../src/seed.js';
import { createApp } from '../src/app.js';
import { createWorker } from '../src/queue.js';
import { accountJobHandlers } from '../src/account-jobs.js';
import { listingInput } from '@stayyaar/domain';

async function fixture() {
  const raw = openDatabase(':memory:'),
    db = asyncStorage(raw),
    messages = [];
  await seedDemo(raw);
  raw
    .prepare('INSERT INTO account_security (user_id,verified_at) VALUES (?,?)')
    .run('demo-owner', Date.now());
  raw.prepare('INSERT INTO staff_members VALUES (?,?)').run('demo-owner', Date.now());
  const app = createApp(raw, {
    rateLimits: false,
    logger: () => {},
    mailerAvailable: true,
    requireEmailVerification: true,
    requireOwnerInvitations: true,
    requireListingReview: true,
  });
  const worker = createWorker(
    raw,
    accountJobHandlers(raw, {
      webOrigin: 'https://stayyaar.test',
      mailer: { send: async (message) => messages.push(message) },
    }),
    { logger: () => {} },
  );
  const login = async (email, password = DEMO_PASSWORD) => {
    const r = await request(app)
      .post('/api/auth/login')
      .set('X-Session-Mode', 'bearer')
      .send({ email, password })
      .expect(200);
    return `Bearer ${r.body.token}`;
  };
  const pendingToken = async (topic) =>
    JSON.parse(
      (
        await db
          .prepare(
            "SELECT payload FROM background_jobs WHERE topic=? AND state='pending' ORDER BY created_at DESC LIMIT 1",
          )
          .get(topic)
      ).payload,
    ).token;
  return {
    raw,
    db,
    app,
    worker,
    messages,
    login,
    pendingToken,
    close: async () => {
      await worker.stop();
      raw.close();
    },
  };
}
test('verification is single-use, delivered by a job, and required before sending enquiries', async () => {
  const f = await fixture();
  try {
    const register = await request(f.app)
      .post('/api/auth/register')
      .set('X-Session-Mode', 'bearer')
      .send({
        name: 'New visitor',
        email: 'visitor@example.test',
        password: 'ExamplePassphrase!42',
        role: 'seeker',
      })
      .expect(201);
    assert.equal(register.body.user.emailVerified, false);
    const bearer = `Bearer ${register.body.token}`;
    await request(f.app)
      .post('/api/listings/sunlit-indiranagar/inquiries')
      .set('Authorization', bearer)
      .send({
        message: 'Please arrange a visit for this sample accommodation.',
        moveIn: '2099-01-01',
      })
      .expect(403);
    const token = await f.pendingToken('verify');
    await f.worker.runOnce();
    assert.equal(f.messages.length, 1);
    assert.equal(f.messages[0].to, 'visitor@example.test');
    assert.ok(f.messages[0].text.includes(`https://stayyaar.test/verify-email#token=${token}`));
    const job = await f.db.prepare('SELECT payload,state FROM background_jobs').get();
    assert.equal(job.payload, '{}');
    assert.equal(job.state, 'done');
    await request(f.app).post('/api/auth/email-verification/confirm').send({ token }).expect(200);
    await request(f.app).post('/api/auth/email-verification/confirm').send({ token }).expect(400);
    const me = await request(f.app).get('/api/auth/me').set('Authorization', bearer).expect(200);
    assert.equal(me.body.user.emailVerified, true);
    await request(f.app)
      .post('/api/listings/sunlit-indiranagar/inquiries')
      .set('Authorization', bearer)
      .send({
        message: 'Please arrange a visit for this sample accommodation.',
        moveIn: '2099-01-01',
      })
      .expect(201);
  } finally {
    await f.close();
  }
});
test('reset requests have the same public response, and confirmation revokes all old sessions', async () => {
  const f = await fixture();
  try {
    const bearer = await f.login('guest@stayyaar.demo');
    const known = await request(f.app)
      .post('/api/auth/password-reset/request')
      .send({ email: 'guest@stayyaar.demo' })
      .expect(202);
    const unknown = await request(f.app)
      .post('/api/auth/password-reset/request')
      .send({ email: 'missing@example.test' })
      .expect(202);
    assert.deepEqual(known.body, unknown.body);
    const token = await f.pendingToken('reset');
    await request(f.app)
      .post('/api/auth/password-reset/confirm')
      .send({ token, password: 'A fresh passphrase 2026!' })
      .expect(200);
    await request(f.app).get('/api/auth/me').set('Authorization', bearer).expect(401);
    await request(f.app)
      .post('/api/auth/login')
      .send({ email: 'guest@stayyaar.demo', password: DEMO_PASSWORD })
      .expect(401);
    await f.login('guest@stayyaar.demo', 'A fresh passphrase 2026!');
    await request(f.app)
      .post('/api/auth/password-reset/confirm')
      .send({ token, password: 'Another passphrase 2026!' })
      .expect(400);
    assert.match(
      f.raw.prepare('SELECT password_hash FROM users WHERE id=?').get('demo-seeker').password_hash,
      /^\$argon2id\$/,
    );
  } finally {
    await f.close();
  }
});
test('expired action links and forged staff fields do not change accounts', async () => {
  const f = await fixture();
  try {
    await request(f.app)
      .post('/api/auth/password-reset/request')
      .send({ email: 'guest@stayyaar.demo' })
      .expect(202);
    const token = await f.pendingToken('reset');
    f.raw.prepare('UPDATE auth_actions SET expires_at=?').run(Date.now() - 1);
    await request(f.app)
      .post('/api/auth/password-reset/confirm')
      .send({ token, password: 'A fresh passphrase 2026!' })
      .expect(400);
    const bearer = await f.login('guest@stayyaar.demo');
    await request(f.app)
      .patch('/api/account')
      .set('Authorization', bearer)
      .send({ name: 'Changed name', isAdmin: true })
      .expect(422);
    await request(f.app).get('/api/admin/overview').set('Authorization', bearer).expect(403);
    await request(f.app)
      .post('/api/auth/register')
      .send({
        name: 'Forged staff',
        email: 'fake@example.test',
        password: 'A fresh passphrase 2026!',
        role: 'owner',
      })
      .expect(403);
  } finally {
    await f.close();
  }
});
test('invitations are email-bound and publication requires staff review after owner edits', async () => {
  const f = await fixture();
  try {
    const staff = await f.login('owner@stayyaar.demo');
    await request(f.app)
      .post('/api/admin/owner-invitations')
      .set('Authorization', staff)
      .send({ email: 'host@example.test' })
      .expect(202);
    const token = await f.pendingToken('owner-invite');
    await request(f.app)
      .post('/api/auth/register')
      .send({
        name: 'Wrong recipient',
        email: 'wrong@example.test',
        password: 'A fresh passphrase 2026!',
        role: 'owner',
        invitationToken: token,
      })
      .expect(403);
    const host = await request(f.app)
      .post('/api/auth/register')
      .set('X-Session-Mode', 'bearer')
      .send({
        name: 'Invited host',
        email: 'host@example.test',
        password: 'A fresh passphrase 2026!',
        role: 'owner',
        invitationToken: token,
      })
      .expect(201);
    assert.equal(host.body.user.emailVerified, true);
    const auth = `Bearer ${host.body.token}`;
    const original = (await request(f.app).get('/api/listings/sunlit-indiranagar')).body.listing;
    const input = { ...listingInput(original), title: 'A new sample listing for staff review' };
    const created = await request(f.app)
      .post('/api/owner/listings')
      .set('Authorization', auth)
      .send(input)
      .expect(201);
    const id = created.body.listing.id;
    assert.equal(created.body.listing.status, 'draft');
    assert.equal(created.body.listing.review.state, 'pending');
    await request(f.app).get(`/api/listings/${id}`).expect(404);
    await request(f.app)
      .post(`/api/admin/listings/${id}/decision`)
      .set('Authorization', auth)
      .send({ action: 'approve' })
      .expect(403);
    await request(f.app)
      .post(`/api/admin/listings/${id}/decision`)
      .set('Authorization', staff)
      .send({ action: 'approve' })
      .expect(200);
    const published = await request(f.app).get(`/api/listings/${id}`).expect(200);
    assert.equal(published.body.listing.status, 'published');
    assert.equal(published.body.listing.verification, 'Not verified');
    assert.equal(published.body.listing.review, undefined);
    await request(f.app)
      .put(`/api/owner/listings/${id}`)
      .set('Authorization', auth)
      .send({ ...input, title: 'Changed sample listing needing a new review' })
      .expect(200);
    await request(f.app).get(`/api/listings/${id}`).expect(404);
    await request(f.app)
      .post(`/api/admin/listings/${id}/decision`)
      .set('Authorization', staff)
      .send({ action: 'reject', reason: 'The itemised charges need clarification.' })
      .expect(200);
    const studio = await request(f.app)
      .get('/api/owner/listings')
      .set('Authorization', auth)
      .expect(200);
    assert.equal(studio.body.listings[0].review.state, 'rejected');
    assert.match(studio.body.listings[0].review.reason, /charges/);
    const jobs = await request(f.app)
      .get('/api/admin/jobs')
      .set('Authorization', staff)
      .expect(200);
    assert.ok(!jobs.text.includes(token));
    assert.ok(!jobs.text.includes('payload'));
  } finally {
    await f.close();
  }
});
test('reports stay private, are limited to one open report, and decisions are audited', async () => {
  const f = await fixture();
  try {
    f.raw
      .prepare('INSERT INTO account_security (user_id,verified_at) VALUES (?,?)')
      .run('demo-seeker', Date.now());
    const guest = await f.login('guest@stayyaar.demo'),
      staff = await f.login('owner@stayyaar.demo');
    const body = {
      category: 'incorrect-price',
      message: 'The listed maintenance charge does not match the advertised amount.',
    };
    const report = await request(f.app)
      .post('/api/listings/sunlit-indiranagar/reports')
      .set('Authorization', guest)
      .send(body)
      .expect(201);
    await request(f.app)
      .post('/api/listings/sunlit-indiranagar/reports')
      .set('Authorization', guest)
      .send(body)
      .expect(409);
    await request(f.app).get('/api/admin/reports').set('Authorization', guest).expect(403);
    const list = await request(f.app)
      .get('/api/admin/reports?limit=1')
      .set('Authorization', staff)
      .expect(200);
    assert.equal(list.body.total, 1);
    assert.equal(list.body.items[0].message, body.message);
    const publicDetail = await request(f.app).get('/api/listings/sunlit-indiranagar').expect(200);
    assert.ok(!publicDetail.text.includes(body.message));
    await request(f.app)
      .patch(`/api/admin/reports/${report.body.id}`)
      .set('Authorization', staff)
      .send({
        state: 'reviewed',
        resolution: 'The owner has been asked to correct the advertised charges.',
      })
      .expect(200);
    await request(f.app)
      .patch(`/api/admin/reports/${report.body.id}`)
      .set('Authorization', staff)
      .send({ state: 'dismissed', resolution: 'Attempt to resolve an already reviewed report.' })
      .expect(409);
    assert.equal(
      f.raw
        .prepare("SELECT count(*) AS count FROM staff_audit WHERE action='report.reviewed'")
        .get().count,
      1,
    );
    await request(f.app)
      .post('/api/admin/listings/sunlit-indiranagar/decision')
      .set('Authorization', staff)
      .send({ action: 'archive', reason: 'Removed pending correction of the reported charges.' })
      .expect(200);
    await request(f.app).get('/api/listings/sunlit-indiranagar').expect(404);
    const archived = await request(f.app)
      .get('/api/admin/listings?state=archived')
      .set('Authorization', staff)
      .expect(200);
    const rejected = await request(f.app)
      .get('/api/admin/listings?state=rejected')
      .set('Authorization', staff)
      .expect(200);
    assert.equal(archived.body.total, 1);
    assert.equal(rejected.body.total, 0);
  } finally {
    await f.close();
  }
});
test('account closure requires a password, immediately revokes access, and queues content erasure', async () => {
  const f = await fixture();
  try {
    f.raw
      .prepare('INSERT INTO account_security (user_id,verified_at) VALUES (?,?)')
      .run('demo-seeker', Date.now());
    const guest = await f.login('guest@stayyaar.demo');
    await request(f.app)
      .put('/api/favorites/sunlit-indiranagar')
      .set('Authorization', guest)
      .expect(200);
    await request(f.app)
      .post('/api/listings/sunlit-indiranagar/inquiries')
      .set('Authorization', guest)
      .send({
        message: 'My private enquiry text should be removed after account closure.',
        moveIn: '2099-01-01',
      })
      .expect(201);
    await request(f.app)
      .post('/api/account/close')
      .set('Authorization', guest)
      .send({ password: 'incorrect' })
      .expect(403);
    await request(f.app)
      .post('/api/account/close')
      .set('Authorization', guest)
      .send({ password: DEMO_PASSWORD })
      .expect(202);
    await request(f.app).get('/api/auth/me').set('Authorization', guest).expect(401);
    await request(f.app)
      .post('/api/auth/login')
      .send({ email: 'guest@stayyaar.demo', password: DEMO_PASSWORD })
      .expect(401);
    assert.equal(
      f.raw.prepare('SELECT name FROM users WHERE id=?').get('demo-seeker').name,
      'Deleted account',
    );
    assert.equal(f.raw.prepare('SELECT count(*) AS count FROM favorites').get().count, 0);
    await f.worker.runOnce();
    assert.equal(
      f.raw.prepare('SELECT erasure_state FROM account_security WHERE user_id=?').get('demo-seeker')
        .erasure_state,
      'complete',
    );
    assert.match(
      f.raw.prepare('SELECT message FROM inquiries').get().message,
      /removed after account closure/,
    );
  } finally {
    await f.close();
  }
});
test('closing a host hides stays immediately and removes stored property contents in the job', async () => {
  const f = await fixture();
  try {
    const host = await f.login('owner@stayyaar.demo');
    await request(f.app)
      .post('/api/account/close')
      .set('Authorization', host)
      .send({ password: DEMO_PASSWORD })
      .expect(202);
    const search = await request(f.app).get('/api/listings').expect(200);
    assert.equal(search.body.total, 0);
    assert.equal(f.raw.prepare('SELECT count(*) AS count FROM staff_members').get().count, 0);
    await f.worker.runOnce();
    const details = JSON.parse(
      f.raw.prepare('SELECT details FROM listings WHERE id=?').get('sunlit-indiranagar').details,
    );
    assert.equal(details.redacted, true);
    assert.deepEqual(details.photos, []);
  } finally {
    await f.close();
  }
});
