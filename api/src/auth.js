import argon2 from 'argon2';
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
const derive = promisify(scrypt);
export async function hashPassword(password) {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}
export async function verifyPassword(password, stored) {
  if (stored.startsWith('$argon2id$')) return argon2.verify(stored, password);
  const [salt, hash] = stored.split(':');
  if (!/^[0-9a-f]{32}$/.test(salt) || !/^[0-9a-f]{128}$/.test(hash)) return false;
  const actual = await derive(password, salt, 64);
  return timingSafeEqual(actual, Buffer.from(hash, 'hex'));
}
export const hashToken = (token) => createHash('sha256').update(token).digest('hex');
export function sessionToken(req) {
  const authorization = req.get('authorization');
  if (authorization?.startsWith('Bearer ')) return authorization.slice(7);
  return req.headers.cookie
    ?.split(';')
    .map((v) => v.trim())
    .find((v) => v.startsWith('stayyaar_session='))
    ?.slice(17);
}
export const publicUser = (row) => ({
  id: row.id,
  name: row.name,
  email: row.email,
  role: row.role,
  emailVerified: Boolean(row.verified_at),
  isAdmin: Boolean(row.is_admin),
  requiresEmailVerification: Boolean(row.requires_email_verification),
});
export function clearSessionCookie(res) {
  return res.clearCookie('stayyaar_session', {
    path: '/api',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
}
export async function startSession(db, req, res, user) {
  await db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
  const token = randomBytes(32).toString('hex');
  const maxAge = 7 * 24 * 60 * 60 * 1000;
  await db
    .prepare('INSERT INTO sessions VALUES (?, ?, ?)')
    .run(hashToken(token), user.id, Date.now() + maxAge);
  const native = req.get('x-session-mode') === 'bearer';
  if (!native)
    res.cookie('stayyaar_session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge,
      path: '/api',
    });
  return { user: publicUser(user), ...(native ? { token } : {}) };
}
