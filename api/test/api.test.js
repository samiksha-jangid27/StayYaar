import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { openDatabase } from '../src/database.js';
import { createApp } from '../src/app.js';
import { seedDemo, DEMO_PASSWORD } from '../src/seed.js';
import { listingInput } from '@stayyaar/domain';
let db, app;
beforeEach(async () => {
  db = openDatabase(':memory:');
  await seedDemo(db);
  app = createApp(db, { rateLimits: false });
});
afterEach(() => db.close());
async function login(email = 'guest@stayyaar.demo') {
  const result = await request(app)
    .post('/api/auth/login')
    .set('X-Session-Mode', 'bearer')
    .send({ email, password: DEMO_PASSWORD })
    .expect(200);
  return { Authorization: `Bearer ${result.body.token}` };
}
test('search filters use known monthly total and report pagination', async () => {
  const { body } = await request(app)
    .get('/api/listings?city=Bengaluru&maxRent=13000&limit=1')
    .expect(200);
  assert.equal(body.total, 1);
  assert.equal(body.listings[0].id, 'bengaluru-coliving');
  assert.equal(body.listings[0].verification, 'Not verified');
  assert.equal(body.listings[0].isDemo, true);
});
test('invalid dates and pagination are rejected instead of silently ignored', async () => {
  await request(app).get('/api/listings?moveIn=2026-02-31').expect(422);
  await request(app).get('/api/listings?page=-1').expect(422);
  await request(app).get('/api/listings?city[x]=Pune').expect(422);
});
test('password hashes and email addresses are absent from public listings', async () => {
  const { text } = await request(app).get('/api/listings').expect(200);
  assert.ok(!text.includes('password_hash'));
  assert.ok(!text.includes('owner@stayyaar.demo'));
});
test('browser session is HttpOnly, excludes bearer token and expires on logout', async () => {
  const browser = request.agent(app);
  const response = await browser
    .post('/api/auth/login')
    .send({ email: 'guest@stayyaar.demo', password: DEMO_PASSWORD })
    .expect(200);
  assert.match(response.headers['set-cookie'][0], /HttpOnly/);
  assert.equal(response.body.token, undefined);
  await browser.get('/api/auth/me').expect(200);
  await browser.post('/api/auth/logout').expect(200);
  await browser.get('/api/auth/me').expect(401);
});
test('register, case-insensitive email uniqueness and expired native session', async () => {
  const response = await request(app)
    .post('/api/auth/register')
    .set('X-Session-Mode', 'bearer')
    .send({
      name: 'New guest',
      email: 'NEW@example.com',
      password: 'long-password-123',
      role: 'seeker',
    })
    .expect(201);
  assert.equal(response.body.user.email, 'new@example.com');
  await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Other guest',
      email: 'new@example.com',
      password: 'long-password-123',
      role: 'owner',
    })
    .expect(409);
  db.prepare('UPDATE sessions SET expires_at = 0').run();
  await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${response.body.token}`)
    .expect(401);
});
test('foreign origins cannot mutate authenticated data', async () => {
  await request(app)
    .put('/api/favorites/sunlit-indiranagar')
    .set(await login())
    .set('Origin', 'https://attacker.example')
    .expect(403);
});
test('favorites are idempotent, persistent and private to each account', async () => {
  const guest = await login(),
    owner = await login('owner@stayyaar.demo');
  await request(app).put('/api/favorites/sunlit-indiranagar').set(guest).expect(200);
  await request(app).put('/api/favorites/sunlit-indiranagar').set(guest).expect(200);
  assert.equal((await request(app).get('/api/favorites').set(guest)).body.listings.length, 1);
  assert.equal((await request(app).get('/api/favorites').set(owner)).body.listings.length, 0);
  await request(app).delete('/api/favorites/sunlit-indiranagar').set(guest).expect(200);
  await request(app).get('/api/favorites').expect(401);
});
test('seeker cannot publish and owners cannot edit another owner’s listing', async () => {
  const guest = await login();
  const listing = (await request(app).get('/api/listings/sunlit-indiranagar')).body.listing;
  const input = listingInput(listing);
  await request(app).post('/api/owner/listings').set(guest).send(input).expect(403);
  const other = await request(app)
    .post('/api/auth/register')
    .set('X-Session-Mode', 'bearer')
    .send({
      name: 'Other owner',
      email: 'other@example.com',
      password: 'long-password-123',
      role: 'owner',
    })
    .expect(201);
  await request(app)
    .put('/api/owner/listings/sunlit-indiranagar')
    .set('Authorization', `Bearer ${other.body.token}`)
    .send(input)
    .expect(404);
});
test('owner can create, edit and archive; private listings vanish from discovery and favorites', async () => {
  const owner = await login('owner@stayyaar.demo'),
    guest = await login();
  const input = listingInput(
    (await request(app).get('/api/listings/sunlit-indiranagar')).body.listing,
  );
  const created = await request(app)
    .post('/api/owner/listings')
    .set(owner)
    .send({ ...input, title: 'A newly published room' })
    .expect(201);
  const id = created.body.listing.id;
  assert.equal(created.body.listing.isDemo, false);
  await request(app).put(`/api/favorites/${id}`).set(guest).expect(200);
  await request(app)
    .put(`/api/owner/listings/${id}`)
    .set(owner)
    .send({ ...input, status: 'archived' })
    .expect(200);
  await request(app).get(`/api/listings/${id}`).expect(404);
  await request(app).get(`/api/listings/${id}`).set(owner).expect(200);
  assert.equal((await request(app).get('/api/favorites').set(guest)).body.listings.length, 0);
});
test('inquiry lifecycle enforces ownership, uniqueness and terminal states', async () => {
  const guest = await login(),
    owner = await login('owner@stayyaar.demo');
  const input = { message: 'I would like to arrange a visit this weekend.', moveIn: '2099-01-01' };
  const inquiry = await request(app)
    .post('/api/listings/sunlit-indiranagar/inquiries')
    .set(guest)
    .send(input)
    .expect(201);
  await request(app)
    .post('/api/listings/sunlit-indiranagar/inquiries')
    .set(guest)
    .send(input)
    .expect(409);
  await request(app)
    .patch(`/api/inquiries/${inquiry.body.id}`)
    .set(guest)
    .send({ status: 'accepted' })
    .expect(403);
  assert.equal(
    (await request(app).get('/api/inquiries').set(owner)).body.inquiries[0].senderEmail,
    'guest@stayyaar.demo',
  );
  assert.equal(
    (await request(app).get('/api/inquiries').set(guest)).body.inquiries[0].senderEmail,
    undefined,
  );
  await request(app)
    .patch(`/api/inquiries/${inquiry.body.id}`)
    .set(owner)
    .send({ status: 'accepted' })
    .expect(200);
  await request(app)
    .patch(`/api/inquiries/${inquiry.body.id}`)
    .set(guest)
    .send({ status: 'cancelled' })
    .expect(409);
});
test('enquiry messages are invisible to unrelated users', async () => {
  await request(app)
    .post('/api/listings/sunlit-indiranagar/inquiries')
    .set(await login())
    .send({ message: 'A private message for this owner alone.', moveIn: '2099-01-01' })
    .expect(201);
  const stranger = await request(app)
    .post('/api/auth/register')
    .set('X-Session-Mode', 'bearer')
    .send({
      name: 'Stranger',
      email: 'stranger@example.com',
      password: 'long-password-123',
      role: 'seeker',
    });
  const response = await request(app)
    .get('/api/inquiries')
    .set('Authorization', `Bearer ${stranger.body.token}`)
    .expect(200);
  assert.deepEqual(response.body.inquiries, []);
});
test('missing monetary amounts cannot be coerced into an explicit zero', async () => {
  const owner = await login('owner@stayyaar.demo');
  const input = listingInput(
    (await request(app).get('/api/listings/sunlit-indiranagar')).body.listing,
  );
  for (const deposit of [null, ''])
    await request(app)
      .post('/api/owner/listings')
      .set(owner)
      .send({ ...input, deposit })
      .expect(422);
});
test('auth throttling rejects repeated attempts with a bounded window', async () => {
  const limited = createApp(db, { rateLimits: true });
  for (let i = 0; i < 25; i++)
    await request(limited)
      .post('/api/auth/login')
      .send({ email: 'invalid@example.com', password: 'incorrect-password' })
      .expect(401);
  await request(limited)
    .post('/api/auth/login')
    .send({ email: 'invalid@example.com', password: 'incorrect-password' })
    .expect(429);
});
