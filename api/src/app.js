import { instrument } from './observability.js';
import { createSearchCache } from './cache.js';
import compression from 'compression';
import { RedisStore } from 'rate-limit-redis';
import { searchListingsAsync } from './search.js';
import { asyncStorage } from './storage.js';
import { HttpError, fail } from './errors.js';
import {
  accountColumns,
  accountJoins,
  getAccount,
  markVerified,
  queueAction,
  consumeInvitation,
  lockAccounts,
  requireActive,
} from './accounts.js';
import { accountRoutes } from './account-routes.js';
import { moderationRoutes } from './moderation-routes.js';
import { moderationColumns, moderationJoin, ownerListing, updateReview } from './moderation.js';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { randomUUID, createHash } from 'node:crypto';
import { z } from 'zod';
import {
  listingSchema,
  registerSchema,
  loginSchema,
  inquirySchema,
  searchSchema,
  monthlyTotal,
} from '@stayyaar/domain';
import { publicListing } from './database.js';
import {
  hashPassword,
  verifyPassword,
  hashToken,
  sessionToken,
  publicUser,
  startSession,
} from './auth.js';

const dummyHash = hashPassword('dummy-password-not-an-account');

export function createApp(
  database,
  {
    origins = ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:8081'],
    rateLimits = true,
    redis = null,
    mailerAvailable = false,
    wakeJobs = () => {},
    requireEmailVerification = process.env.NODE_ENV === 'production',
    requireOwnerInvitations = process.env.NODE_ENV === 'production',
    requireListingReview = process.env.NODE_ENV === 'production',
    logger = process.env.NODE_ENV === 'test' ? () => {} : undefined,
  } = {},
) {
  const db = asyncStorage(database);
  const app = express();
  const monitoring = instrument({ logger });
  const cache = createSearchCache(redis);
  app.use(monitoring.middleware);
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/') && req.path !== '/api/health')
      res.once('finish', () => wakeJobs());
    next();
  });
  app.use(
    compression({
      filter: (req, res) =>
        req.method === 'GET' && req.path === '/api/listings' && compression.filter(req, res),
    }),
  );
  app.get('/internal/metrics', async (req, res) => {
    if (
      !process.env.METRICS_TOKEN ||
      req.get('authorization') !== `Bearer ${process.env.METRICS_TOKEN}`
    )
      return res.sendStatus(404);
    res.type(monitoring.registry.contentType).send(await monitoring.registry.metrics());
  });
  const store = (prefix) =>
    redis
      ? new RedisStore({ prefix, sendCommand: (...args) => redis.sendCommand(args) })
      : undefined;
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: origins, credentials: true }));
  app.use(express.json({ limit: '64kb' }));
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  if (rateLimits)
    app.use(
      '/api',
      rateLimit({
        store: store('stayyaar:limits:all:'),
        windowMs: 60000,
        limit: 180,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
      }),
    );
  app.use(async (req, _res, next) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const origin = req.get('origin');
      if (origin && !origins.includes(origin))
        return next(new HttpError(403, 'Origin is not allowed'));
      if (req.body && !req.is('application/json'))
        return next(new HttpError(415, 'Use application/json'));
    }
    const token = sessionToken(req);
    if (token)
      req.user = await db
        .prepare(
          `SELECT ${accountColumns} FROM users u ${accountJoins} JOIN sessions active_session ON active_session.user_id=u.id WHERE active_session.token_hash=? AND active_session.expires_at>? AND COALESCE(a.disabled,0)=0`,
        )
        .get(hashToken(token), Date.now());
    if (req.user) req.user.requires_email_verification = requireEmailVerification;
    next();
  });
  const auth = (req, _res, next) =>
    req.user ? next() : next(new HttpError(401, 'Please sign in to continue'));
  const owner = (req, _res, next) =>
    req.user?.role === 'owner' ? next() : next(new HttpError(403, 'An owner account is required'));
  const verified = (req, _res, next) =>
    !requireEmailVerification || req.user?.verified_at
      ? next()
      : next(new HttpError(403, 'Confirm your email from your account page to continue'));
  const getListing = async (id, ownerId) => {
    const row = await db
      .prepare(`SELECT ${moderationColumns} FROM listings l ${moderationJoin} WHERE l.id=?`)
      .get(id);
    return row && row.owner_id === ownerId ? ownerListing(row) : publicListing(row);
  };
  const authLimiter = rateLimits
    ? rateLimit({
        store: store('stayyaar:limits:auth:'),
        windowMs: 15 * 60000,
        limit: 25,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
      })
    : (_req, _res, next) => next();

  app.get('/api/health', async (_req, res) => {
    await db.prepare('SELECT 1').get();
    res.json({ status: 'ok', service: 'stayyaar-api' });
  });
  accountRoutes(app, {
    db,
    auth,
    authLimiter,
    mailerAvailable,
    wakeJobs,
    requireEmailVerification,
  });
  moderationRoutes(app, { db, auth, verified, mailerAvailable, wakeJobs });
  app.post('/api/auth/register', authLimiter, async (req, res) => {
    const input = registerSchema.parse(req.body);
    if (await db.prepare('SELECT id FROM users WHERE email = ?').get(input.email))
      fail(409, 'An account already exists with this email');
    const user = {
      ...input,
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      requires_email_verification: requireEmailVerification,
    };
    const passwordHash = await hashPassword(input.password);
    let sessionResult;
    try {
      sessionResult = await db.transaction(async () => {
        const invited =
          input.role === 'owner' && (requireOwnerInvitations || input.invitationToken);
        if (invited) await consumeInvitation(db, input.email, input.invitationToken);
        await db
          .prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?, ?)')
          .run(user.id, user.name, user.email, passwordHash, user.role, user.createdAt);
        if (invited) {
          await markVerified(db, user.id);
          user.verified_at = Date.now();
        } else if (mailerAvailable) await queueAction(db, user, 'verify');
        return startSession(db, req, res, user);
      });
    } catch (error) {
      if (error.errcode === 2067 || error.code === '23505')
        fail(409, 'An account already exists with this email');
      throw error;
    }
    res.status(201).json(sessionResult);
    wakeJobs(true);
  });
  app.post('/api/auth/login', authLimiter, async (req, res) => {
    const input = loginSchema.parse(req.body);
    const user = await getAccount(db, 'email', input.email);
    if (user) user.requires_email_verification = requireEmailVerification;
    // Always run the derivation, including for an unknown email.
    const stored = user?.password_hash || (await dummyHash);
    const valid = await verifyPassword(input.password, stored);
    if (!user || !valid) fail(401, 'Email or password is incorrect');
    const upgradedHash = stored.startsWith('$argon2id$')
      ? null
      : await hashPassword(input.password);
    const result = await db.transaction(async () => {
      await lockAccounts(db, [user.id]);
      const current = await requireActive(db, user.id);
      if (current.password_hash !== stored)
        fail(401, 'Your account changed. Please sign in again.');
      if (upgradedHash)
        await db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(upgradedHash, user.id);
      current.requires_email_verification = requireEmailVerification;
      return startSession(db, req, res, current);
    });
    res.json(result);
  });
  app.get('/api/auth/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));
  app.post('/api/auth/logout', async (req, res) => {
    const token = sessionToken(req);
    if (token) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
    res
      .clearCookie('stayyaar_session', {
        path: '/api',
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
      })
      .json({ ok: true });
  });

  app.get('/api/listings', async (req, res) => {
    const filters = searchSchema.parse(req.query);
    const { revision } = await db.prepare('SELECT revision FROM cache_state WHERE id=1').get();
    const cached = await cache.read(filters, revision);
    if (cached) {
      res.set('X-Cache', 'HIT');
      return res.json(cached);
    }
    const result = await searchListingsAsync(db, filters);
    await cache.write(filters, revision, result);
    res.set('X-Cache', 'MISS').json(result);
  });
  app.get('/api/listings/:id', async (req, res) => {
    const listing = await getListing(req.params.id, req.user?.id);
    if (!listing || (listing.status !== 'published' && listing.ownerId !== req.user?.id))
      fail(404, 'Stay not found');
    res.json({ listing });
  });
  app.get('/api/favorites', auth, async (req, res) =>
    res.json({
      listings: (
        await db
          .prepare(
            "SELECT l.* FROM listings l JOIN favorites f ON l.id = f.listing_id WHERE f.user_id = ? AND l.status = 'published' ORDER BY l.created_at DESC",
          )
          .all(req.user.id)
      ).map(publicListing),
    }),
  );
  app.put('/api/favorites/:id', auth, async (req, res) => {
    await db.transaction(async () => {
      await lockAccounts(db, [req.user.id]);
      await requireActive(db, req.user.id);
      const listing = await getListing(req.params.id);
      if (!listing || listing.status !== 'published') fail(404, 'Stay not found');
      await db
        .prepare('INSERT INTO favorites VALUES (?, ?) ON CONFLICT(user_id,listing_id) DO NOTHING')
        .run(req.user.id, listing.id);
    });
    res.json({ saved: true });
  });
  app.delete('/api/favorites/:id', auth, async (req, res) => {
    await db
      .prepare('DELETE FROM favorites WHERE user_id = ? AND listing_id = ?')
      .run(req.user.id, req.params.id);
    res.json({ saved: false });
  });
  app.post('/api/listings/:id/inquiries', auth, verified, async (req, res) => {
    const input = inquirySchema.parse(req.body);
    const idempotencyKey = req.get('idempotency-key');
    if (idempotencyKey && !/^[a-zA-Z0-9_-]{16,128}$/.test(idempotencyKey))
      fail(422, 'Invalid idempotency key');
    const fingerprint = createHash('sha256')
      .update(JSON.stringify({ listing: req.params.id, ...input }))
      .digest('hex');
    const target = await getListing(req.params.id);
    if (!target) fail(404, 'Stay not found');
    const result = await db.transaction(async () => {
      await lockAccounts(db, [req.user.id, target.ownerId]);
      await requireActive(db, req.user.id);
      await db.prepare('DELETE FROM idempotency_records WHERE expires_at < ?').run(Date.now());
      if (idempotencyKey) {
        const existing = await db
          .prepare('SELECT * FROM idempotency_records WHERE user_id=? AND key=?')
          .get(req.user.id, idempotencyKey);
        if (existing) {
          if (existing.fingerprint !== fingerprint)
            fail(409, 'This idempotency key was used for a different enquiry');
          return JSON.parse(existing.response);
        }
      }
      if (input.moveIn < new Date().toISOString().slice(0, 10))
        fail(422, 'Move-in date must be today or later');
      const listing = await getListing(req.params.id);
      if (!listing || listing.status !== 'published') fail(404, 'Stay not found');
      if (listing.ownerId === req.user.id) fail(422, 'You cannot enquire about your own listing');
      if (input.moveIn < listing.availableFrom)
        fail(422, 'Choose a date on or after the available date');
      if (
        await db
          .prepare(
            "SELECT id FROM inquiries WHERE listing_id = ? AND seeker_id = ? AND status = 'pending'",
          )
          .get(listing.id, req.user.id)
      )
        fail(409, 'You already have a pending enquiry for this stay');
      const id = randomUUID();
      await db
        .prepare('INSERT INTO inquiries VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(
          id,
          listing.id,
          req.user.id,
          input.message,
          input.moveIn,
          'pending',
          new Date().toISOString(),
        );
      if (idempotencyKey)
        await db
          .prepare('INSERT INTO idempotency_records VALUES (?,?,?,?,?)')
          .run(
            req.user.id,
            idempotencyKey,
            fingerprint,
            JSON.stringify({ id, status: 'pending' }),
            Date.now() + 86400000,
          );
      return { id, status: 'pending' };
    });
    res.status(201).json(result);
  });
  app.get('/api/inquiries', auth, async (req, res) => {
    const inquiries = (
      await db
        .prepare(
          `SELECT i.*, l.owner_id, json_extract(l.details, '$.title') AS title, u.name, u.email FROM inquiries i JOIN listings l ON l.id = i.listing_id JOIN users u ON u.id = i.seeker_id WHERE i.seeker_id = ? OR l.owner_id = ? ORDER BY i.created_at DESC`,
        )
        .all(req.user.id, req.user.id)
    ).map((i) => ({
      id: i.id,
      listingId: i.listing_id,
      title: i.title,
      message: i.message,
      moveIn: i.move_in,
      status: i.status,
      createdAt: i.created_at,
      direction: i.owner_id === req.user.id ? 'received' : 'sent',
      ...(i.owner_id === req.user.id ? { senderName: i.name, senderEmail: i.email } : {}),
    }));
    res.json({ inquiries });
  });
  app.patch('/api/inquiries/:id', auth, async (req, res) => {
    const { status } = z
      .object({ status: z.enum(['accepted', 'declined', 'cancelled']) })
      .strict()
      .parse(req.body);
    const inquiry = await db
      .prepare(
        'SELECT i.*, l.owner_id FROM inquiries i JOIN listings l ON l.id = i.listing_id WHERE i.id = ?',
      )
      .get(req.params.id);
    if (!inquiry || ![inquiry.seeker_id, inquiry.owner_id].includes(req.user.id))
      fail(404, 'Enquiry not found');
    if (inquiry.status !== 'pending') fail(409, 'This enquiry has already been resolved');
    if (
      status === 'cancelled' ? inquiry.seeker_id !== req.user.id : inquiry.owner_id !== req.user.id
    )
      fail(403, 'You cannot make this change');
    const update = await db
      .prepare("UPDATE inquiries SET status = ? WHERE id = ? AND status = 'pending'")
      .run(status, inquiry.id);
    if (!update.changes) fail(409, 'This enquiry has already been resolved');
    res.json({ id: inquiry.id, status });
  });

  app.get('/api/owner/listings', auth, owner, async (req, res) =>
    res.json({
      listings: (
        await db
          .prepare(
            `SELECT ${moderationColumns} FROM listings l ${moderationJoin} WHERE l.owner_id=? ORDER BY l.updated_at DESC`,
          )
          .all(req.user.id)
      ).map(ownerListing),
    }),
  );
  app.post('/api/owner/listings', auth, owner, async (req, res) => {
    const input = listingSchema.parse(req.body);
    if (input.status === 'published' && requireEmailVerification && !req.user.verified_at)
      fail(403, 'Confirm your email before requesting publication');
    const stored = {
      ...input,
      status: input.status === 'published' && requireListingReview ? 'draft' : input.status,
    };
    const id = randomUUID(),
      now = new Date().toISOString();
    await db.transaction(async () => {
      await lockAccounts(db, [req.user.id]);
      await requireActive(db, req.user.id);
      await db
        .prepare('INSERT INTO listings VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)')
        .run(
          id,
          req.user.id,
          input.city,
          input.type,
          monthlyTotal(input),
          stored.status,
          JSON.stringify(stored),
          now,
          now,
        );
      await updateReview(db, id, input.status, requireListingReview);
      await db.prepare('UPDATE cache_state SET revision=revision+1 WHERE id=1').run();
    });
    res.status(201).json({ listing: await getListing(id, req.user.id) });
  });
  app.put('/api/owner/listings/:id', auth, owner, async (req, res) => {
    const listing = await getListing(req.params.id);
    if (!listing || listing.ownerId !== req.user.id) fail(404, 'Stay not found');
    const input = listingSchema.parse(req.body);
    if (input.status === 'published' && requireEmailVerification && !req.user.verified_at)
      fail(403, 'Confirm your email before requesting publication');
    const stored = {
      ...input,
      status: input.status === 'published' && requireListingReview ? 'draft' : input.status,
    };
    await db.transaction(async () => {
      await lockAccounts(db, [req.user.id]);
      await requireActive(db, req.user.id);
      await db
        .prepare(
          'UPDATE listings SET city=?, type=?, monthly_total=?, status=?, details=?, updated_at=? WHERE id=? AND owner_id=?',
        )
        .run(
          input.city,
          input.type,
          monthlyTotal(input),
          stored.status,
          JSON.stringify(stored),
          new Date().toISOString(),
          listing.id,
          req.user.id,
        );
      await updateReview(db, listing.id, input.status, requireListingReview);
      await db.prepare('UPDATE cache_state SET revision=revision+1 WHERE id=1').run();
    });
    res.json({ listing: await getListing(listing.id, req.user.id) });
  });
  app.use((_req, _res, next) => next(new HttpError(404, 'Endpoint not found')));
  app.use((error, req, res, _next) => {
    if (error instanceof z.ZodError)
      return res.status(422).json({
        error: error.issues[0]?.message || 'Invalid input',
        fields: error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    if (error.type === 'entity.too.large')
      return res.status(413).json({ error: 'Request is too large' });
    if (error instanceof SyntaxError && 'body' in error)
      return res.status(400).json({ error: 'Invalid JSON body' });
    if (!error.status)
      console.error(
        JSON.stringify({
          event: 'request_error',
          method: req.method,
          path: req.path,
          errorType: error.name,
          requestId: req.requestId,
        }),
      );
    res
      .status(error.status || 500)
      .json({ error: error.status ? error.message : 'Something went wrong. Please try again.' });
  });
  return app;
}
