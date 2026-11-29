import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { randomUUID } from 'node:crypto';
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

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const fail = (status, message) => {
  throw new HttpError(status, message);
};

export function createApp(
  db,
  {
    origins = ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:8081'],
    rateLimits = true,
  } = {},
) {
  const app = express();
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
      rateLimit({ windowMs: 60000, limit: 180, standardHeaders: 'draft-8', legacyHeaders: false }),
    );
  app.use((req, _res, next) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      const origin = req.get('origin');
      if (origin && !origins.includes(origin))
        return next(new HttpError(403, 'Origin is not allowed'));
      if (req.body && !req.is('application/json'))
        return next(new HttpError(415, 'Use application/json'));
    }
    const token = sessionToken(req);
    if (token)
      req.user = db
        .prepare(
          'SELECT u.* FROM users u JOIN sessions s ON s.user_id = u.id WHERE s.token_hash = ? AND s.expires_at > ?',
        )
        .get(hashToken(token), Date.now());
    next();
  });
  const auth = (req, _res, next) =>
    req.user ? next() : next(new HttpError(401, 'Please sign in to continue'));
  const owner = (req, _res, next) =>
    req.user?.role === 'owner' ? next() : next(new HttpError(403, 'An owner account is required'));
  const getListing = (id) =>
    publicListing(db.prepare('SELECT * FROM listings WHERE id = ?').get(id));
  const authLimiter = rateLimits
    ? rateLimit({
        windowMs: 15 * 60000,
        limit: 25,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
      })
    : (_req, _res, next) => next();

  app.get('/api/health', (_req, res) => {
    db.prepare('SELECT 1').get();
    res.json({ status: 'ok', service: 'stayyaar-api' });
  });
  app.post('/api/auth/register', authLimiter, async (req, res) => {
    const input = registerSchema.parse(req.body);
    if (db.prepare('SELECT id FROM users WHERE email = ?').get(input.email))
      fail(409, 'An account already exists with this email');
    const user = { ...input, id: randomUUID(), createdAt: new Date().toISOString() };
    const passwordHash = await hashPassword(input.password);
    try {
      db.prepare('INSERT INTO users VALUES (?, ?, ?, ?, ?, ?)').run(
        user.id,
        user.name,
        user.email,
        passwordHash,
        user.role,
        user.createdAt,
      );
    } catch (error) {
      if (error.errcode === 2067) fail(409, 'An account already exists with this email');
      throw error;
    }
    res.status(201).json(startSession(db, req, res, user));
  });
  app.post('/api/auth/login', authLimiter, async (req, res) => {
    const input = loginSchema.parse(req.body);
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(input.email);
    // Always run the derivation, including for an unknown email.
    const stored = user?.password_hash || `${'0'.repeat(32)}:${'0'.repeat(128)}`;
    const valid = await verifyPassword(input.password, stored);
    if (!user || !valid) fail(401, 'Email or password is incorrect');
    res.json(startSession(db, req, res, user));
  });
  app.get('/api/auth/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));
  app.post('/api/auth/logout', (req, res) => {
    const token = sessionToken(req);
    if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
    res
      .clearCookie('stayyaar_session', {
        path: '/api',
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
      })
      .json({ ok: true });
  });

  app.get('/api/listings', (req, res) => {
    const filters = searchSchema.parse(req.query);
    let sql = "SELECT * FROM listings WHERE status = 'published'";
    const values = [];
    if (filters.city) {
      sql += ' AND city = ? COLLATE NOCASE';
      values.push(filters.city);
    }
    if (filters.type) {
      sql += ' AND type = ?';
      values.push(filters.type);
    }
    if (filters.maxRent) {
      sql += ' AND monthly_total <= ?';
      values.push(filters.maxRent);
    }
    let listings = db
      .prepare(sql)
      .all(...values)
      .map(publicListing)
      .filter((l) => {
        const text = `${l.title} ${l.city} ${l.locality}`.toLowerCase();
        return (
          (!filters.q || text.includes(filters.q.toLowerCase())) &&
          (!filters.moveIn || l.availableFrom <= filters.moveIn) &&
          (!filters.months || l.minStayMonths <= filters.months) &&
          filters.amenities.every((a) => l.amenities.includes(a))
        );
      });
    listings.sort((a, b) =>
      filters.sort === 'price-asc'
        ? monthlyTotal(a) - monthlyTotal(b)
        : filters.sort === 'price-desc'
          ? monthlyTotal(b) - monthlyTotal(a)
          : b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id),
    );
    const total = listings.length;
    listings = listings.slice((filters.page - 1) * filters.limit, filters.page * filters.limit);
    res.json({ listings, total, page: filters.page, pages: Math.ceil(total / filters.limit) });
  });
  app.get('/api/listings/:id', (req, res) => {
    const listing = getListing(req.params.id);
    if (!listing || (listing.status !== 'published' && listing.ownerId !== req.user?.id))
      fail(404, 'Stay not found');
    res.json({ listing });
  });
  app.get('/api/favorites', auth, (req, res) =>
    res.json({
      listings: db
        .prepare(
          "SELECT l.* FROM listings l JOIN favorites f ON l.id = f.listing_id WHERE f.user_id = ? AND l.status = 'published' ORDER BY l.created_at DESC",
        )
        .all(req.user.id)
        .map(publicListing),
    }),
  );
  app.put('/api/favorites/:id', auth, (req, res) => {
    const listing = getListing(req.params.id);
    if (!listing || listing.status !== 'published') fail(404, 'Stay not found');
    db.prepare('INSERT OR IGNORE INTO favorites VALUES (?, ?)').run(req.user.id, listing.id);
    res.json({ saved: true });
  });
  app.delete('/api/favorites/:id', auth, (req, res) => {
    db.prepare('DELETE FROM favorites WHERE user_id = ? AND listing_id = ?').run(
      req.user.id,
      req.params.id,
    );
    res.json({ saved: false });
  });
  app.post('/api/listings/:id/inquiries', auth, (req, res) => {
    const input = inquirySchema.parse(req.body);
    if (input.moveIn < new Date().toISOString().slice(0, 10))
      fail(422, 'Move-in date must be today or later');
    const listing = getListing(req.params.id);
    if (!listing || listing.status !== 'published') fail(404, 'Stay not found');
    if (listing.ownerId === req.user.id) fail(422, 'You cannot enquire about your own listing');
    if (input.moveIn < listing.availableFrom)
      fail(422, 'Choose a date on or after the available date');
    if (
      db
        .prepare(
          "SELECT id FROM inquiries WHERE listing_id = ? AND seeker_id = ? AND status = 'pending'",
        )
        .get(listing.id, req.user.id)
    )
      fail(409, 'You already have a pending enquiry for this stay');
    const id = randomUUID();
    db.prepare('INSERT INTO inquiries VALUES (?, ?, ?, ?, ?, ?, ?)').run(
      id,
      listing.id,
      req.user.id,
      input.message,
      input.moveIn,
      'pending',
      new Date().toISOString(),
    );
    res.status(201).json({ id, status: 'pending' });
  });
  app.get('/api/inquiries', auth, (req, res) => {
    const inquiries = db
      .prepare(
        `SELECT i.*, l.owner_id, json_extract(l.details, '$.title') AS title, u.name, u.email FROM inquiries i JOIN listings l ON l.id = i.listing_id JOIN users u ON u.id = i.seeker_id WHERE i.seeker_id = ? OR l.owner_id = ? ORDER BY i.created_at DESC`,
      )
      .all(req.user.id, req.user.id)
      .map((i) => ({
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
  app.patch('/api/inquiries/:id', auth, (req, res) => {
    const { status } = z
      .object({ status: z.enum(['accepted', 'declined', 'cancelled']) })
      .strict()
      .parse(req.body);
    const inquiry = db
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
    db.prepare('UPDATE inquiries SET status = ? WHERE id = ?').run(status, inquiry.id);
    res.json({ id: inquiry.id, status });
  });

  app.get('/api/owner/listings', auth, owner, (req, res) =>
    res.json({
      listings: db
        .prepare('SELECT * FROM listings WHERE owner_id = ? ORDER BY updated_at DESC')
        .all(req.user.id)
        .map(publicListing),
    }),
  );
  app.post('/api/owner/listings', auth, owner, (req, res) => {
    const input = listingSchema.parse(req.body);
    const id = randomUUID(),
      now = new Date().toISOString();
    db.prepare('INSERT INTO listings VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)').run(
      id,
      req.user.id,
      input.city,
      input.type,
      monthlyTotal(input),
      input.status,
      JSON.stringify(input),
      now,
      now,
    );
    res.status(201).json({ listing: getListing(id) });
  });
  app.put('/api/owner/listings/:id', auth, owner, (req, res) => {
    const listing = getListing(req.params.id);
    if (!listing || listing.ownerId !== req.user.id) fail(404, 'Stay not found');
    const input = listingSchema.parse(req.body);
    db.prepare(
      'UPDATE listings SET city=?, type=?, monthly_total=?, status=?, details=?, updated_at=? WHERE id=? AND owner_id=?',
    ).run(
      input.city,
      input.type,
      monthlyTotal(input),
      input.status,
      JSON.stringify(input),
      new Date().toISOString(),
      listing.id,
      req.user.id,
    );
    res.json({ listing: getListing(listing.id) });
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
          message: error.message,
        }),
      );
    res
      .status(error.status || 500)
      .json({ error: error.status ? error.message : 'Something went wrong. Please try again.' });
  });
  return app;
}
