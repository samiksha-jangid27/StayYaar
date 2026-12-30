import { randomBytes } from 'node:crypto';
import { hashToken } from './auth.js';
import { enqueue } from './queue.js';
import { fail } from './errors.js';

export const accountColumns = `u.*, a.verified_at, COALESCE(a.disabled,0) AS disabled, CASE WHEN s.user_id IS NULL THEN 0 ELSE 1 END AS is_admin`;
export const accountJoins = `LEFT JOIN account_security a ON a.user_id=u.id LEFT JOIN staff_members s ON s.user_id=u.id`;
export function getAccount(db, field, value) {
  if (!['id', 'email'].includes(field)) throw new Error('Unsupported account lookup');
  return db
    .prepare(
      `SELECT ${accountColumns} FROM users u ${accountJoins} WHERE u.${field}=? AND COALESCE(a.disabled,0)=0`,
    )
    .get(value);
}
export async function lockAccounts(db, ids) {
  for (const id of [...new Set(ids)].sort()) await db.lockUser?.(id);
}
export async function requireActive(db, id) {
  const user = await getAccount(db, 'id', id);
  if (!user) fail(401, 'Please sign in to continue');
  return user;
}
export async function requireStaff(db, id) {
  const user = await requireActive(db, id);
  if (!user.is_admin || !user.verified_at) fail(403, 'A verified staff account is required');
  return user;
}
export async function markVerified(db, id, now = Date.now()) {
  await db
    .prepare(
      'INSERT INTO account_security (user_id,verified_at) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET verified_at=excluded.verified_at',
    )
    .run(id, now);
}
export async function queueAction(db, user, purpose, now = Date.now()) {
  if (purpose === 'verify' && user.verified_at) return false;
  if (
    await db
      .prepare('SELECT token_hash FROM auth_actions WHERE user_id=? AND purpose=? AND created_at>?')
      .get(user.id, purpose, now - 60000)
  )
    return false;
  const token = randomBytes(32).toString('hex');
  await db.prepare('DELETE FROM auth_actions WHERE user_id=? AND purpose=?').run(user.id, purpose);
  await db
    .prepare(
      "DELETE FROM background_jobs WHERE user_id=? AND kind='email' AND topic=? AND state='pending'",
    )
    .run(user.id, purpose);
  await db
    .prepare(
      'INSERT INTO auth_actions (token_hash,user_id,purpose,expires_at,created_at) VALUES (?,?,?,?,?)',
    )
    .run(
      hashToken(token),
      user.id,
      purpose,
      now + (purpose === 'verify' ? 86400000 : 1800000),
      now,
    );
  await enqueue(
    db,
    { userId: user.id, kind: 'email', topic: purpose, payload: { action: purpose, token } },
    now,
  );
  return true;
}
export async function consumeInvitation(db, email, token, now = Date.now()) {
  if (!token) fail(403, 'A valid owner invitation is required');
  const invite = await db
    .prepare(
      `SELECT i.* FROM owner_invitations i JOIN staff_members s ON s.user_id=i.created_by JOIN account_security a ON a.user_id=s.user_id WHERE i.token_hash=? AND i.email=? AND i.used_at IS NULL AND i.expires_at>? AND a.disabled=0 AND a.verified_at IS NOT NULL`,
    )
    .get(hashToken(token), email, now);
  if (!invite) fail(403, 'This owner invitation is invalid or has expired');
  const result = await db
    .prepare(
      'UPDATE owner_invitations SET used_at=? WHERE token_hash=? AND used_at IS NULL AND expires_at>?',
    )
    .run(now, invite.token_hash, now);
  if (!result.changes) fail(409, 'This invitation has already been used');
}
