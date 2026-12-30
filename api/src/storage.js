import { AsyncLocalStorage } from 'node:async_hooks';

const adapters = new WeakMap();
// The HTTP layer awaits storage calls. Keep SQLite transactions isolated while
// allowing the PostgreSQL adapter to perform real asynchronous network queries.
export function asyncStorage(database) {
  if (database.dialect) return database;
  if (adapters.has(database)) return adapters.get(database);
  const context = new AsyncLocalStorage();
  let tail = Promise.resolve();
  async function exclusive(operation) {
    const previous = tail;
    let release;
    tail = new Promise((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await operation();
    } finally {
      release();
    }
  }
  const run = (operation) => (context.getStore() ? operation() : exclusive(operation));
  const adapter = {
    dialect: 'sqlite',
    prepare(sql) {
      return Object.fromEntries(
        ['get', 'all', 'run'].map((method) => [
          method,
          (...values) => run(() => database.prepare(sql)[method](...values)),
        ]),
      );
    },
    exec: (sql) => run(() => database.exec(sql)),
    async transaction(operation) {
      if (context.getStore()) throw new Error('Nested transactions are not supported');
      return exclusive(() =>
        context.run(true, async () => {
          database.exec('BEGIN IMMEDIATE');
          try {
            const result = await operation();
            database.exec('COMMIT');
            return result;
          } catch (error) {
            database.exec('ROLLBACK');
            throw error;
          }
        }),
      );
    },
  };
  adapters.set(database, adapter);
  return adapter;
}
