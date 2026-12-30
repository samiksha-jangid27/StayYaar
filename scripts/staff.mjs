import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from '../api/src/database.js';
import { openPostgresDatabase } from '../api/src/postgres.js';
import { asyncStorage } from '../api/src/storage.js';
import { getAccount, lockAccounts } from '../api/src/accounts.js';

// Offline operator access only. There is intentionally no HTTP staff-grant endpoint.
const [action, email, ...extra] = process.argv.slice(2);
if (!['grant', 'revoke'].includes(action) || !email || extra.length)
  throw new Error('Usage: npm run staff -- grant|revoke account@email');
const database = process.env.DATABASE_URL
  ? await openPostgresDatabase(process.env.DATABASE_URL)
  : openDatabase(
      resolve(
        fileURLToPath(new URL('../api/', import.meta.url)),
        process.env.DATABASE_PATH || 'data/stayyaar.sqlite',
      ),
    );
const db = asyncStorage(database);
try {
  await db.transaction(async () => {
    const user = await getAccount(db, 'email', email.toLowerCase());
    if (!user) throw new Error('Active account not found');
    await lockAccounts(db, [user.id]);
    const current = await getAccount(db, 'id', user.id);
    if (!current) throw new Error('Active account not found');
    if (action === 'grant') {
      if (!current.verified_at)
        throw new Error('Verify this account by email before granting staff access');
      await db
        .prepare(
          'INSERT INTO staff_members (user_id,created_at) VALUES (?,?) ON CONFLICT DO NOTHING',
        )
        .run(user.id, Date.now());
    } else await db.prepare('DELETE FROM staff_members WHERE user_id=?').run(user.id);
    await db
      .prepare('INSERT INTO staff_audit VALUES (?,?,?,?,?)')
      .run(randomUUID(), null, `staff.${action}`, user.id, Date.now());
  });
  console.log(JSON.stringify({ event: `staff_${action}_completed` }));
} finally {
  await database.close();
}
