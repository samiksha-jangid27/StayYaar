import { z } from 'zod';
import { hashToken } from './auth.js';
import { getAccount } from './accounts.js';
import { asyncStorage } from './storage.js';

const emailJob = z
  .object({
    action: z.enum(['verify', 'reset', 'owner-invite']),
    token: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();
export function accountJobHandlers(database, { mailer, webOrigin }) {
  const db = asyncStorage(database);
  const origin = new URL(webOrigin).origin;
  const handlers = {
    async 'account-erasure'(job) {
      const state = await db
        .prepare('SELECT * FROM account_security WHERE user_id=?')
        .get(job.user_id);
      if (!state?.disabled || state.erasure_state !== 'pending') return;
      const cursor = z
        .string()
        .max(128)
        .parse(job.payload.cursor || '');
      return db.transaction(async () => {
        const rows = await db
          .prepare('SELECT id FROM listings WHERE owner_id=? AND id>? ORDER BY id LIMIT 100')
          .all(job.user_id, cursor);
        for (const row of rows)
          await db
            .prepare(
              "UPDATE listings SET details=?,city='',status='archived',updated_at=? WHERE id=? AND owner_id=?",
            )
            .run(
              JSON.stringify({
                title: 'Removed listing',
                photos: [],
                amenities: [],
                redacted: true,
                status: 'archived',
              }),
              new Date().toISOString(),
              row.id,
              job.user_id,
            );
        if (rows.length === 100) return { again: true, payload: { cursor: rows.at(-1).id } };
        await db
          .prepare(
            "UPDATE inquiries SET message='Content removed after account closure' WHERE seeker_id=?",
          )
          .run(job.user_id);
        await db
          .prepare(
            "UPDATE listing_reports SET message='Content removed after account closure' WHERE reporter_id=?",
          )
          .run(job.user_id);
        await db
          .prepare("UPDATE account_security SET erasure_state='complete' WHERE user_id=?")
          .run(job.user_id);
      });
    },
  };
  if (mailer)
    handlers.email = async (job) => {
      const data = emailJob.parse(job.payload),
        now = Date.now();
      let to, subject, text;
      if (data.action === 'owner-invite') {
        const invite = await db
          .prepare(
            `SELECT i.email FROM owner_invitations i JOIN staff_members s ON s.user_id=i.created_by JOIN account_security a ON a.user_id=s.user_id WHERE i.token_hash=? AND i.used_at IS NULL AND i.expires_at>? AND a.disabled=0 AND a.verified_at IS NOT NULL`,
          )
          .get(hashToken(data.token), now);
        if (!invite) return;
        to = invite.email;
        subject = 'Your StayYaar host invitation';
        text = `You have been invited to list a property on StayYaar. Accept using this email address:\n${origin}/join-owner#token=${data.token}\n This invitation expires in three days. Listing approval does not verify a property or tenancy.`;
      } else {
        const user = await getAccount(db, 'id', job.user_id);
        const action = await db
          .prepare(
            'SELECT token_hash FROM auth_actions WHERE token_hash=? AND user_id=? AND purpose=? AND used_at IS NULL AND expires_at>?',
          )
          .get(hashToken(data.token), job.user_id, data.action, now);
        if (!user || !action || (data.action === 'verify' && user.verified_at)) return;
        to = user.email;
        subject =
          data.action === 'verify' ? 'Confirm your StayYaar email' : 'Reset your StayYaar password';
        text =
          data.action === 'verify'
            ? `Confirm your email:\n${origin}/verify-email#token=${data.token}\nThis link expires in 24 hours. If you did not request this, you can ignore this message.`
            : `Reset your password:\n${origin}/reset-password#token=${data.token}\nThis link expires in 30 minutes and can be used once. If you did not request it, ignore this message; your password has not changed.`;
      }
      await mailer.send({ to, subject, text, messageId: `<${job.id}@stayyaar.mail>` });
    };
  return handlers;
}
