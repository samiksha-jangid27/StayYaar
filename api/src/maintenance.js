import { backupDatabase } from './recovery.js';
import { mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';

if (process.env.DATABASE_URL) throw new Error('This worker backs up SQLite only');

if (!process.env.BACKUP_DIRECTORY)
  throw new Error('Set BACKUP_DIRECTORY to private persistent storage');
const source = process.env.DATABASE_PATH || './data/stayyaar.sqlite';
const directory = resolve(process.env.BACKUP_DIRECTORY);
const interval = Number(process.env.BACKUP_INTERVAL_MS || 21600000);
const retention = Number(process.env.BACKUP_RETENTION_DAYS || 14);
if (!Number.isFinite(interval) || interval < 60000 || !Number.isFinite(retention) || retention < 1)
  throw new Error('Invalid backup interval or retention');
mkdirSync(directory, { recursive: true, mode: 0o700 });
let busy = false;
async function run() {
  if (busy) return;
  busy = true;
  try {
    const filename = join(
      directory,
      `stayyaar-${new Date().toISOString().replaceAll(':', '-')}.sqlite`,
    );
    await backupDatabase(source, filename);
    console.log(JSON.stringify({ event: 'backup_completed' }));
    for (const name of readdirSync(directory)) {
      if (!/^stayyaar-\d{4}-\d{2}-\d{2}T[\d.-]+Z\.sqlite$/.test(name)) continue;
      const path = join(directory, name);
      if (statSync(path).isFile() && Date.now() - statSync(path).mtimeMs > retention * 86400000)
        unlinkSync(path);
    }
  } catch (error) {
    console.error(JSON.stringify({ event: 'backup_failed', errorType: error.name }));
  } finally {
    busy = false;
  }
}
await run();
const timer = setInterval(run, interval);
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    clearInterval(timer);
    process.exitCode = 0;
  });
