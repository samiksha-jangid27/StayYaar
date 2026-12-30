import { enqueue } from './queue.js';
const columns = {
  users: ['id', 'name', 'email', 'password_hash', 'role', 'created_at'],
  listings: [
    'id',
    'owner_id',
    'city',
    'type',
    'monthly_total',
    'status',
    'details',
    'is_demo',
    'created_at',
    'updated_at',
  ],
  favorites: ['user_id', 'listing_id'],
  inquiries: ['id', 'listing_id', 'seeker_id', 'message', 'move_in', 'status', 'created_at'],
};

const historyColumns = {
  listing_moderation: [
    'listing_id',
    'state',
    'reason',
    'requested_at',
    'reviewed_at',
    'reviewed_by',
  ],
  listing_reports: [
    'id',
    'listing_id',
    'reporter_id',
    'category',
    'message',
    'state',
    'resolution',
    'created_at',
    'resolved_at',
    'resolved_by',
  ],
  staff_audit: ['id', 'actor_id', 'action', 'resource_id', 'created_at'],
};

export async function importSqlite(source, target, { allowDemo = false } = {}) {
  if (target.dialect !== 'postgres') throw new Error('The import target must be PostgreSQL');
  if (!allowDemo && source.prepare('SELECT id FROM listings WHERE is_demo<>0 LIMIT 1').get())
    throw new Error('Do not import demo inventory into a live database');
  source.exec('BEGIN');
  try {
    return await target.transaction(async () => {
      await target.exec('SELECT pg_advisory_xact_lock(72641902)');
      for (const table of [
        ...Object.keys(columns),
        'sessions',
        'idempotency_records',
        'account_security',
        'staff_members',
        'auth_actions',
        'owner_invitations',
        'background_jobs',
        'listing_moderation',
        'listing_reports',
        'staff_audit',
      ]) {
        if (Number((await target.prepare(`SELECT count(*) AS count FROM ${table}`).get()).count))
          throw new Error('Import requires an empty destination; existing data was not changed');
      }
      const counts = {};
      for (const [table, names] of Object.entries(columns)) {
        const rows = source.prepare(`SELECT ${names.join(',')} FROM ${table}`).all();
        for (const row of rows)
          await target
            .prepare(
              `INSERT INTO ${table} (${names.join(',')}) VALUES (${names.map(() => '?').join(',')})`,
            )
            .run(...names.map((name) => row[name]));
        counts[table] = rows.length;
        if (
          Number((await target.prepare(`SELECT count(*) AS count FROM ${table}`).get()).count) !==
          rows.length
        )
          throw new Error('Imported row count does not match source');
      }
      if (
        source
          .prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name='account_security'")
          .get()
      ) {
        for (const row of source.prepare('SELECT * FROM account_security').all()) {
          await target
            .prepare(
              'INSERT INTO account_security (user_id,verified_at,disabled,erasure_state) VALUES (?,?,?,?)',
            )
            .run(row.user_id, row.verified_at, row.disabled, row.erasure_state);
          if (row.disabled && row.erasure_state === 'pending')
            await enqueue(target, {
              userId: row.user_id,
              kind: 'account-erasure',
              payload: { cursor: '' },
            });
        }
      }
      for (const [table, names] of Object.entries(historyColumns)) {
        if (
          !source.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name=?").get(table)
        )
          continue;
        const rows = source.prepare(`SELECT ${names.join(',')} FROM ${table}`).all();
        for (const row of rows)
          await target
            .prepare(
              `INSERT INTO ${table} (${names.join(',')}) VALUES (${names.map(() => '?').join(',')})`,
            )
            .run(...names.map((name) => row[name]));
        counts[table] = rows.length;
      }
      if (!allowDemo) {
        await target
          .prepare(
            "INSERT INTO listing_moderation (listing_id,state,requested_at) SELECT id,'pending',? FROM listings WHERE status='published' ON CONFLICT(listing_id) DO UPDATE SET state='pending',reason='',requested_at=excluded.requested_at,reviewed_at=NULL,reviewed_by=NULL",
          )
          .run(Date.now());
        await target.prepare("UPDATE listings SET status='draft' WHERE status='published'").run();
      }
      await target
        .prepare('UPDATE cache_state SET revision=? WHERE id=1')
        .run(Date.now() % 2000000000);
      return { counts, sessionsRevoked: true };
    });
  } finally {
    source.exec('ROLLBACK');
  }
}
