import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { AsyncLocalStorage } from 'node:async_hooks';
import { migratePostgres } from './migrations.js';

// SQL comes only from application source; user values always use bound parameters.
function parameters(sql) {
  let index = 0;
  return sql
    .replace(/json_extract\(([\w.]+),\s*'\$\.(\w+)'\)/g, "($1->>'$2')")
    .replace(/\?/g, () => `$${++index}`);
}
export async function openPostgresDatabase(connectionString, { schema = 'public' } = {}) {
  if (!/^[a-z_][a-z0-9_]{0,62}$/.test(schema)) throw new Error('Invalid database schema');
  const pool = new pg.Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 10000,
    statement_timeout: 5000,
    query_timeout: 10000,
    ...(schema === 'public' ? {} : { options: `-c search_path=${schema}` }),
  });
  pool.on('error', () => console.error(JSON.stringify({ event: 'database_connection_error' })));
  const context = new AsyncLocalStorage();
  const query = (sql, values = []) => (context.getStore() || pool).query(parameters(sql), values);
  const database = {
    dialect: 'postgres',
    prepare(sql) {
      return {
        get: async (...values) => (await query(sql, values)).rows[0],
        all: async (...values) => (await query(sql, values)).rows,
        run: async (...values) => ({ changes: (await query(sql, values)).rowCount }),
      };
    },
    exec: (sql) => query(sql),
    async transaction(operation, { readOnly = false } = {}) {
      if (context.getStore()) throw new Error('Nested transactions are not supported');
      const client = await pool.connect();
      try {
        await client.query(readOnly ? 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY' : 'BEGIN');
        return await context.run(client, async () => {
          try {
            const result = await operation();
            await client.query('COMMIT');
            return result;
          } catch (error) {
            await client.query('ROLLBACK');
            throw error;
          }
        });
      } finally {
        client.release();
      }
    },
    async lockUser(id) {
      if (!context.getStore()) throw new Error('User locks require a transaction');
      await query('SELECT pg_advisory_xact_lock(hashtext(?))', [id]);
    },
    close: () => pool.end(),
  };
  try {
    if (schema !== 'public') await pool.query(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
    await database.transaction(async () => {
      await query('SELECT pg_advisory_xact_lock(72641901)');
      await query(await readFile(new URL('./postgres.sql', import.meta.url), 'utf8'));
      await migratePostgres(query);
    });
    return database;
  } catch (error) {
    await pool.end();
    throw error;
  }
}
