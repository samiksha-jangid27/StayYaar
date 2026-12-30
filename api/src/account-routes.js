import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { passwordSchema } from '@stayyaar/domain';
import { fail } from './errors.js';
import { hashPassword, verifyPassword, hashToken, clearSessionCookie, publicUser } from './auth.js';
import {
  getAccount,
  lockAccounts,
  requireActive,
  markVerified,
  queueAction,
  consumeInvitation,
} from './accounts.js';
import { enqueue } from './queue.js';

const tokenSchema = z.string().regex(/^[a-f0-9]{64}$/, 'This link is invalid. Request a new one.');
const emailSchema = z
  .email()
  .max(254)
  .transform((email) => email.toLowerCase());
export function accountRoutes(
  app,
  { db, auth, authLimiter, mailerAvailable, wakeJobs, requireEmailVerification },
) {
  const mailReady = () => {
    if (!mailerAvailable)
      fail(503, 'Email delivery is temporarily unavailable. Please try again later.');
  };
  const userDto = (user) =>
    publicUser({ ...user, requires_email_verification: requireEmailVerification });

  app.post('/api/auth/password-reset/request', authLimiter, async (req, res) => {
    const { email } = z.object({ email: emailSchema }).strict().parse(req.body);
    mailReady();
    const user = await getAccount(db, 'email', email);
    if (user)
      await db.transaction(async () => {
        await lockAccounts(db, [user.id]);
        const current = await getAccount(db, 'id', user.id);
        if (current) await queueAction(db, current, 'reset');
      });
    wakeJobs(true);
    res.status(202).json({
      ok: true,
      message: 'If an account matches, a password reset email has been requested.',
    });
  });
  app.post('/api/auth/email-verification/request', auth, authLimiter, async (req, res) => {
    mailReady();
    await db.transaction(async () => {
      await lockAccounts(db, [req.user.id]);
      await queueAction(db, await requireActive(db, req.user.id), 'verify');
    });
    wakeJobs(true);
    res.status(202).json({ ok: true });
  });
  app.post('/api/auth/email-verification/confirm', authLimiter, async (req, res) => {
    const { token } = z.object({ token: tokenSchema }).strict().parse(req.body);
    const hash = hashToken(token);
    const action = await db
      .prepare("SELECT user_id FROM auth_actions WHERE token_hash=? AND purpose='verify'")
      .get(hash);
    if (!action) fail(400, 'This link has expired or has already been used. Request a new one.');
    await db.transaction(async () => {
      await lockAccounts(db, [action.user_id]);
      if (!(await getAccount(db, 'id', action.user_id)))
        fail(400, 'This link has expired or has already been used. Request a new one.');
      const result = await db
        .prepare(
          "UPDATE auth_actions SET used_at=? WHERE token_hash=? AND purpose='verify' AND used_at IS NULL AND expires_at>?",
        )
        .run(Date.now(), hash, Date.now());
      if (!result.changes)
        fail(400, 'This link has expired or has already been used. Request a new one.');
      await markVerified(db, action.user_id);
    });
    res.json({ ok: true });
  });
  app.post('/api/auth/password-reset/confirm', authLimiter, async (req, res) => {
    const { token, password } = z
      .object({ token: tokenSchema, password: passwordSchema })
      .strict()
      .parse(req.body);
    const hash = hashToken(token);
    const action = await db
      .prepare(
        "SELECT user_id FROM auth_actions WHERE token_hash=? AND purpose='reset' AND used_at IS NULL AND expires_at>?",
      )
      .get(hash, Date.now());
    if (!action) fail(400, 'This link has expired or has already been used. Request a new one.');
    const passwordHash = await hashPassword(password);
    await db.transaction(async () => {
      await lockAccounts(db, [action.user_id]);
      if (!(await getAccount(db, 'id', action.user_id)))
        fail(400, 'This link has expired or has already been used. Request a new one.');
      const result = await db
        .prepare(
          "UPDATE auth_actions SET used_at=? WHERE token_hash=? AND purpose='reset' AND used_at IS NULL AND expires_at>?",
        )
        .run(Date.now(), hash, Date.now());
      if (!result.changes)
        fail(400, 'This link has expired or has already been used. Request a new one.');
      await db
        .prepare('UPDATE users SET password_hash=? WHERE id=?')
        .run(passwordHash, action.user_id);
      await markVerified(db, action.user_id);
      await db.prepare('DELETE FROM sessions WHERE user_id=?').run(action.user_id);
      await db.prepare('DELETE FROM idempotency_records WHERE user_id=?').run(action.user_id);
      await db.prepare('DELETE FROM auth_actions WHERE user_id=?').run(action.user_id);
      await db
        .prepare("DELETE FROM background_jobs WHERE user_id=? AND kind='email' AND state='pending'")
        .run(action.user_id);
    });
    if (req.user?.id === action.user_id) clearSessionCookie(res);
    res.json({ ok: true, signedOut: req.user?.id === action.user_id });
  });
  app.patch('/api/account', auth, async (req, res) => {
    const { name } = z
      .object({ name: z.string().trim().min(2).max(80) })
      .strict()
      .parse(req.body);
    const user = await db.transaction(async () => {
      await lockAccounts(db, [req.user.id]);
      await requireActive(db, req.user.id);
      await db.prepare('UPDATE users SET name=? WHERE id=?').run(name, req.user.id);
      return getAccount(db, 'id', req.user.id);
    });
    res.json({ user: userDto(user) });
  });
  app.post('/api/account/owner-invitation', auth, authLimiter, async (req, res) => {
    const { token } = z.object({ token: tokenSchema }).strict().parse(req.body);
    const user = await db.transaction(async () => {
      await lockAccounts(db, [req.user.id]);
      const current = await requireActive(db, req.user.id);
      if (current.role === 'owner') fail(409, 'This account is already a host');
      await consumeInvitation(db, current.email, token);
      await db.prepare("UPDATE users SET role='owner' WHERE id=?").run(current.id);
      await markVerified(db, current.id);
      return getAccount(db, 'id', current.id);
    });
    res.json({ user: userDto(user) });
  });
  app.post('/api/account/close', auth, authLimiter, async (req, res) => {
    const { password } = z
      .object({ password: z.string().min(1).max(128) })
      .strict()
      .parse(req.body);
    if (!(await verifyPassword(password, req.user.password_hash)))
      fail(403, 'Your password is incorrect');
    await db.transaction(async () => {
      await lockAccounts(db, [req.user.id]);
      const current = await requireActive(db, req.user.id);
      // Recheck the hash after acquiring the account lock; a reset may have raced this request.
      if (current.password_hash !== req.user.password_hash)
        fail(409, 'Your account changed. Please sign in again.');
      await db
        .prepare(
          "INSERT INTO account_security (user_id,disabled,erasure_state) VALUES (?,1,'pending') ON CONFLICT(user_id) DO UPDATE SET disabled=1,erasure_state='pending'",
        )
        .run(current.id);
      await db
        .prepare('UPDATE users SET name=?,email=?,password_hash=? WHERE id=?')
        .run(
          'Deleted account',
          `removed-${randomUUID()}@deleted.invalid`,
          `$disabled$${randomUUID()}`,
          current.id,
        );
      await db.prepare('DELETE FROM sessions WHERE user_id=?').run(current.id);
      await db.prepare('DELETE FROM favorites WHERE user_id=?').run(current.id);
      await db.prepare('DELETE FROM auth_actions WHERE user_id=?').run(current.id);
      await db.prepare('DELETE FROM idempotency_records WHERE user_id=?').run(current.id);
      await db
        .prepare('DELETE FROM owner_invitations WHERE created_by=? OR email=?')
        .run(current.id, current.email);
      await db.prepare('DELETE FROM staff_members WHERE user_id=?').run(current.id);
      await db
        .prepare("DELETE FROM background_jobs WHERE user_id=? AND kind='email'")
        .run(current.id);
      await db
        .prepare(
          "UPDATE inquiries SET status='cancelled' WHERE status='pending' AND (seeker_id=? OR listing_id IN (SELECT id FROM listings WHERE owner_id=?))",
        )
        .run(current.id, current.id);
      await db
        .prepare("UPDATE listings SET status='archived',updated_at=? WHERE owner_id=?")
        .run(new Date().toISOString(), current.id);
      await db
        .prepare(
          "UPDATE listing_moderation SET state='withdrawn',reason='' WHERE listing_id IN (SELECT id FROM listings WHERE owner_id=?)",
        )
        .run(current.id);
      await db.prepare('UPDATE cache_state SET revision=revision+1 WHERE id=1').run();
      await enqueue(db, { userId: current.id, kind: 'account-erasure', payload: { cursor: '' } });
    });
    clearSessionCookie(res);
    wakeJobs(true);
    res.status(202).json({
      ok: true,
      message:
        'Your account is closed and public listings are hidden. Remaining account content is being removed.',
    });
  });
}
