import { openDatabase } from './database.js';
import { createApp } from './app.js';
const db = openDatabase();
const origins = (
  process.env.WEB_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000,http://localhost:8081'
)
  .split(',')
  .map((v) => v.trim());
const server = createApp(db, { origins }).listen(
  Number(process.env.PORT || 4000),
  process.env.HOST || '0.0.0.0',
  () => console.log(`StayYaar API listening on http://localhost:${process.env.PORT || 4000}`),
);
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () =>
    server.close(() => {
      db.close();
      process.exit(0);
    }),
  );
