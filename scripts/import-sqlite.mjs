import { DatabaseSync } from 'node:sqlite';
import { inspectDatabase } from '../api/src/recovery.js';
import { openPostgresDatabase } from '../api/src/postgres.js';
import { importSqlite } from '../api/src/import-sqlite.js';

const [snapshot, ...extra] = process.argv.slice(2);
if (!snapshot || extra.length || !process.env.DATABASE_URL)
  throw new Error('Set DATABASE_URL privately, then run db:import -- VALIDATED_SNAPSHOT.sqlite');
inspectDatabase(snapshot);
const source = new DatabaseSync(snapshot, { readOnly: true });
const target = await openPostgresDatabase(process.env.DATABASE_URL);
try {
  console.log(JSON.stringify(await importSqlite(source, target)));
} finally {
  source.close();
  await target.close();
}
