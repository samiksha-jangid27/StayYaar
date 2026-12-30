import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { backupDatabase, restoreDatabase, inspectDatabase } from '../api/src/recovery.js';

const [command, source, destination, ...extra] = process.argv.slice(2);
const apiDirectory = fileURLToPath(new URL('../api/', import.meta.url));
try {
  if (process.env.DATABASE_URL)
    throw new Error(
      'This command handles local SQLite only; use the encrypted PostgreSQL backup workflow for hosted data',
    );
  let report, output;
  if (command === 'backup' && source && !destination) {
    output = resolve(source);
    report = await backupDatabase(
      resolve(apiDirectory, process.env.DATABASE_PATH || 'data/stayyaar.sqlite'),
      output,
    );
  } else if (command === 'restore' && source && destination && !extra.length) {
    output = resolve(destination);
    report = await restoreDatabase(source, output);
  } else if (command === 'inspect' && source && !destination) {
    output = resolve(source);
    report = inspectDatabase(output);
  } else
    throw new Error(
      'Usage: db:backup -- DEST | db:restore -- SOURCE NEW_DEST | db:inspect -- SOURCE',
    );
  console.log(JSON.stringify({ command, file: output, ...report }, null, 2));
} catch (error) {
  console.error(`Database ${command || 'operation'} failed: ${error.message}`);
  process.exitCode = 1;
}
