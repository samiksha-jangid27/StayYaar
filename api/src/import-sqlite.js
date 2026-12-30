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

export async function importSqlite(source, target, { allowDemo = false } = {}) {
  if (target.dialect !== 'postgres') throw new Error('The import target must be PostgreSQL');
  if (!allowDemo && source.prepare('SELECT id FROM listings WHERE is_demo<>0 LIMIT 1').get())
    throw new Error('Do not import demo inventory into a live database');
  source.exec('BEGIN');
  try {
    return await target.transaction(async () => {
      await target.exec('SELECT pg_advisory_xact_lock(72641902)');
      for (const table of [...Object.keys(columns), 'sessions', 'idempotency_records']) {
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
      await target
        .prepare('UPDATE cache_state SET revision=? WHERE id=1')
        .run(Date.now() % 2000000000);
      return { counts, sessionsRevoked: true };
    });
  } finally {
    source.exec('ROLLBACK');
  }
}
