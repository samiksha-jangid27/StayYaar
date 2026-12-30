import { z } from 'zod';
import { randomUUID, randomBytes } from 'node:crypto';
import { fail } from './errors.js';
import { hashToken } from './auth.js';
import { requireStaff, getAccount, lockAccounts } from './accounts.js';
import { moderationColumns, moderationJoin, ownerListing } from './moderation.js';
import { enqueue } from './queue.js';

const pages = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
const reportInput = z
  .object({
    category: z.enum(['fake-listing', 'incorrect-price', 'misleading-photos', 'safety', 'other']),
    message: z.string().trim().min(20).max(1500),
  })
  .strict();
const resultPage = (rows, total, { page, limit }) => ({
  items: rows,
  total: Number(total),
  page,
  pages: Math.ceil(Number(total) / limit),
});
async function audit(db, actor, action, resource) {
  await db
    .prepare('INSERT INTO staff_audit VALUES (?,?,?,?,?)')
    .run(randomUUID(), actor, action, resource, Date.now());
}
export function moderationRoutes(app, { db, auth, verified, mailerAvailable, wakeJobs }) {
  const staff = async (req, _res, next) => {
    await requireStaff(db, req.user.id);
    next();
  };
  app.post('/api/listings/:id/reports', auth, verified, async (req, res) => {
    const input = reportInput.parse(req.body);
    const id = randomUUID();
    await db.transaction(async () => {
      await lockAccounts(db, [req.user.id]);
      if (!(await getAccount(db, 'id', req.user.id))) fail(401, 'Please sign in to continue');
      const listing = await db
        .prepare("SELECT id,owner_id FROM listings WHERE id=? AND status='published'")
        .get(req.params.id);
      if (!listing) fail(404, 'Stay not found');
      if (listing.owner_id === req.user.id)
        fail(422, 'Use your owner studio to change this listing');
      if (
        await db
          .prepare(
            "SELECT id FROM listing_reports WHERE listing_id=? AND reporter_id=? AND state='open'",
          )
          .get(listing.id, req.user.id)
      )
        fail(409, 'You already have an open report for this stay');
      const count = Number(
        (
          await db
            .prepare(
              'SELECT count(*) AS count FROM listing_reports WHERE reporter_id=? AND created_at>?',
            )
            .get(req.user.id, Date.now() - 86400000)
        ).count,
      );
      if (count >= 10) fail(429, 'You have reached the daily report limit');
      await db
        .prepare(
          'INSERT INTO listing_reports (id,listing_id,reporter_id,category,message,created_at) VALUES (?,?,?,?,?,?)',
        )
        .run(id, listing.id, req.user.id, input.category, input.message, Date.now());
    });
    res.status(201).json({ id, state: 'open' });
  });
  app.get('/api/admin/overview', auth, staff, async (_req, res) => {
    const result = await db
      .prepare(
        `SELECT (SELECT count(*) FROM listing_moderation WHERE state='pending') AS pending_listings,(SELECT count(*) FROM listing_reports WHERE state='open') AS open_reports,(SELECT count(*) FROM background_jobs WHERE state='failed') AS failed_jobs,(SELECT count(*) FROM background_jobs WHERE state IN ('pending','processing')) AS pending_jobs`,
      )
      .get();
    res.json(
      Object.fromEntries(Object.entries(result).map(([key, value]) => [key, Number(value)])),
    );
  });
  app.get('/api/admin/listings', auth, staff, async (req, res) => {
    const filters = pages
      .extend({
        state: z.enum(['pending', 'published', 'archived', 'rejected']).default('pending'),
      })
      .parse(req.query);
    const predicate = ['pending', 'rejected'].includes(filters.state) ? 'm.state=?' : 'l.status=?';
    const total = (
      await db
        .prepare(`SELECT count(*) AS count FROM listings l ${moderationJoin} WHERE ${predicate}`)
        .get(filters.state)
    ).count;
    const rows = await db
      .prepare(
        `SELECT ${moderationColumns},u.name AS owner_name,u.email AS owner_email,a.verified_at AS owner_verified_at FROM listings l ${moderationJoin} JOIN users u ON u.id=l.owner_id LEFT JOIN account_security a ON a.user_id=u.id WHERE ${predicate} ORDER BY l.updated_at DESC,l.id LIMIT ? OFFSET ?`,
      )
      .all(filters.state, filters.limit, (filters.page - 1) * filters.limit);
    res.json(
      resultPage(
        rows.map((row) => ({
          ...ownerListing(row),
          ownerName: row.owner_name,
          ownerEmail: row.owner_email,
          ownerEmailVerified: Boolean(row.owner_verified_at),
        })),
        total,
        filters,
      ),
    );
  });
  app.post('/api/admin/listings/:id/decision', auth, staff, async (req, res) => {
    const input = z
      .object({
        action: z.enum(['approve', 'reject', 'archive']),
        reason: z.string().trim().max(1000).default(''),
      })
      .strict()
      .refine((value) => value.action === 'approve' || value.reason.length >= 10, {
        message: 'Explain the decision in at least 10 characters',
        path: ['reason'],
      })
      .parse(req.body);
    const found = await db.prepare('SELECT owner_id FROM listings WHERE id=?').get(req.params.id);
    if (!found) fail(404, 'Stay not found');
    await db.transaction(async () => {
      await lockAccounts(db, [req.user.id, found.owner_id]);
      await requireStaff(db, req.user.id);
      const listing = await db
        .prepare(
          `SELECT * FROM listings WHERE id=?${db.dialect === 'postgres' ? ' FOR UPDATE' : ''}`,
        )
        .get(req.params.id);
      const review = await db
        .prepare('SELECT * FROM listing_moderation WHERE listing_id=?')
        .get(listing.id);
      const owner = await getAccount(db, 'id', listing.owner_id);
      if (
        input.action !== 'archive' &&
        (!review || review.state !== 'pending' || listing.status !== 'draft')
      )
        fail(409, 'This listing is no longer waiting for review');
      if (input.action === 'approve' && (!owner?.verified_at || owner.disabled))
        fail(409, 'The owner must have a verified, active account');
      const status =
        input.action === 'approve'
          ? 'published'
          : input.action === 'archive'
            ? 'archived'
            : 'draft';
      const state =
        input.action === 'approve'
          ? 'approved'
          : input.action === 'archive'
            ? 'withdrawn'
            : 'rejected';
      await db
        .prepare('UPDATE listings SET status=?,updated_at=? WHERE id=?')
        .run(status, new Date().toISOString(), listing.id);
      await db
        .prepare(
          'INSERT INTO listing_moderation (listing_id,state,reason,requested_at,reviewed_at,reviewed_by) VALUES (?,?,?,?,?,?) ON CONFLICT(listing_id) DO UPDATE SET state=excluded.state,reason=excluded.reason,reviewed_at=excluded.reviewed_at,reviewed_by=excluded.reviewed_by',
        )
        .run(listing.id, state, input.reason, Date.now(), Date.now(), req.user.id);
      await db.prepare('UPDATE cache_state SET revision=revision+1 WHERE id=1').run();
      await audit(db, req.user.id, `listing.${input.action}`, listing.id);
    });
    res.json({ ok: true });
  });
  app.get('/api/admin/reports', auth, staff, async (req, res) => {
    const filters = pages
      .extend({ state: z.enum(['open', 'reviewed', 'dismissed']).default('open') })
      .parse(req.query);
    const total = (
      await db
        .prepare('SELECT count(*) AS count FROM listing_reports WHERE state=?')
        .get(filters.state)
    ).count;
    const rows = await db
      .prepare(
        `SELECT r.*,json_extract(l.details,'$.title') AS listing_title,u.name AS reporter_name FROM listing_reports r JOIN listings l ON l.id=r.listing_id JOIN users u ON u.id=r.reporter_id WHERE r.state=? ORDER BY r.created_at DESC,r.id LIMIT ? OFFSET ?`,
      )
      .all(filters.state, filters.limit, (filters.page - 1) * filters.limit);
    res.json(resultPage(rows, total, filters));
  });
  app.patch('/api/admin/reports/:id', auth, staff, async (req, res) => {
    const { state, resolution } = z
      .object({
        state: z.enum(['reviewed', 'dismissed']),
        resolution: z.string().trim().min(10).max(1000),
      })
      .strict()
      .parse(req.body);
    await db.transaction(async () => {
      await lockAccounts(db, [req.user.id]);
      await requireStaff(db, req.user.id);
      const result = await db
        .prepare(
          "UPDATE listing_reports SET state=?,resolution=?,resolved_at=?,resolved_by=? WHERE id=? AND state='open'",
        )
        .run(state, resolution, Date.now(), req.user.id, req.params.id);
      if (!result.changes) fail(409, 'This report is missing or has already been resolved');
      await audit(db, req.user.id, `report.${state}`, req.params.id);
    });
    res.json({ ok: true });
  });
  app.post('/api/admin/owner-invitations', auth, staff, async (req, res) => {
    const { email } = z
      .object({
        email: z
          .email()
          .max(254)
          .transform((value) => value.toLowerCase()),
      })
      .strict()
      .parse(req.body);
    if (!mailerAvailable) fail(503, 'Email delivery is temporarily unavailable');
    await db.transaction(async () => {
      await lockAccounts(db, [req.user.id]);
      await requireStaff(db, req.user.id);
      const current = await getAccount(db, 'email', email);
      if (current?.role === 'owner') fail(409, 'This account is already a host');
      const recent = Number(
        (
          await db
            .prepare(
              "SELECT count(*) AS count FROM staff_audit WHERE actor_id=? AND action='owner.invited' AND created_at>?",
            )
            .get(req.user.id, Date.now() - 86400000)
        ).count,
      );
      if (recent >= 30) fail(429, 'The daily invitation limit has been reached');
      const token = randomBytes(32).toString('hex');
      await db
        .prepare('DELETE FROM owner_invitations WHERE email=? AND used_at IS NULL')
        .run(email);
      await db
        .prepare(
          'INSERT INTO owner_invitations (token_hash,email,created_by,expires_at,created_at) VALUES (?,?,?,?,?)',
        )
        .run(hashToken(token), email, req.user.id, Date.now() + 259200000, Date.now());
      const job = await enqueue(db, {
        userId: req.user.id,
        kind: 'email',
        topic: 'owner-invite',
        payload: { action: 'owner-invite', token },
      });
      await audit(db, req.user.id, 'owner.invited', job);
    });
    wakeJobs(true);
    res.status(202).json({ ok: true });
  });
  app.get('/api/admin/jobs', auth, staff, async (req, res) => {
    const filters = pages.parse(req.query);
    const total = (await db.prepare('SELECT count(*) AS count FROM background_jobs').get()).count;
    const rows = await db
      .prepare(
        'SELECT id,kind,topic,state,attempts,last_error,created_at,updated_at FROM background_jobs ORDER BY created_at DESC,id LIMIT ? OFFSET ?',
      )
      .all(filters.limit, (filters.page - 1) * filters.limit);
    res.json(resultPage(rows, total, filters));
  });
  app.post('/api/admin/jobs/:id/retry', auth, staff, async (req, res) => {
    await db.transaction(async () => {
      await lockAccounts(db, [req.user.id]);
      await requireStaff(db, req.user.id);
      const result = await db
        .prepare(
          "UPDATE background_jobs SET state='pending',payload=?,attempts=0,run_at=?,lease_token=NULL,lease_until=NULL,last_error=NULL,updated_at=? WHERE id=? AND kind='account-erasure' AND state='failed'",
        )
        .run(JSON.stringify({ cursor: '' }), Date.now(), Date.now(), req.params.id);
      if (!result.changes) fail(409, 'Only failed account cleanup jobs can be retried here');
      await audit(db, req.user.id, 'job.retried', req.params.id);
    });
    wakeJobs(true);
    res.status(202).json({ ok: true });
  });
  app.get('/api/admin/audit', auth, staff, async (req, res) => {
    const filters = pages.parse(req.query);
    const total = (await db.prepare('SELECT count(*) AS count FROM staff_audit').get()).count;
    const rows = await db
      .prepare(
        'SELECT a.id,a.action,a.resource_id,a.created_at,u.name AS actor_name FROM staff_audit a LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.created_at DESC,a.id LIMIT ? OFFSET ?',
      )
      .all(filters.limit, (filters.page - 1) * filters.limit);
    res.json(resultPage(rows, total, filters));
  });
}
