import { createClient } from 'redis';
import { openDatabase } from './database.js';
import { createApp } from './app.js';
import { openPostgresDatabase } from './postgres.js';
import { asyncStorage } from './storage.js';
import { createMailer, createBrevoMailer } from './mail.js';
import { createWorker } from './queue.js';
import { accountJobHandlers } from './account-jobs.js';

const production = process.env.NODE_ENV === 'production';
if (
  production &&
  (!process.env.WEB_ORIGINS || !process.env.REDIS_URL || !process.env.METRICS_TOKEN)
)
  throw new Error('Production requires explicit WEB_ORIGINS, REDIS_URL and METRICS_TOKEN');
const origins = (
  process.env.WEB_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000,http://localhost:8081'
)
  .split(',')
  .map((v) => v.trim());
if (production && origins.some((origin) => !origin.startsWith('https://')))
  throw new Error('Production web origins must use HTTPS');
let redis = null;
if (process.env.REDIS_URL) {
  redis = createClient({
    url: process.env.REDIS_URL,
    disableOfflineQueue: true,
    socket: {
      connectTimeout: 2000,
      reconnectStrategy: (retries) => Math.min(1000 * retries, 10000),
    },
    commandOptions: { timeout: 1500, rejectInFlight: true },
  });
  redis.on('error', () => console.error(JSON.stringify({ event: 'redis_unavailable' })));
  let deadline;
  try {
    await Promise.race([
      redis.connect(),
      new Promise((_, reject) => {
        deadline = setTimeout(() => reject(new Error('Redis startup deadline exceeded')), 15000);
      }),
    ]);
  } catch (error) {
    redis.destroy();
    throw error;
  } finally {
    clearTimeout(deadline);
  }
}
if (production && process.env.DEPLOYMENT_TARGET === 'free' && !process.env.DATABASE_URL)
  throw new Error('Free hosting requires durable PostgreSQL; local files are ephemeral');
const db = process.env.DATABASE_URL
  ? await openPostgresDatabase(process.env.DATABASE_URL)
  : openDatabase();
const storage = asyncStorage(db);
if (production && (await storage.prepare('SELECT id FROM listings WHERE is_demo<>0 LIMIT 1').get()))
  throw new Error('Production cannot serve demo inventory');
if (process.env.MAIL_PROVIDER && !['smtp', 'brevo'].includes(process.env.MAIL_PROVIDER))
  throw new Error('Unsupported MAIL_PROVIDER');
const mailer =
  process.env.MAIL_PROVIDER === 'brevo'
    ? createBrevoMailer({ apiKey: process.env.BREVO_API_KEY, from: process.env.MAIL_FROM })
    : process.env.SMTP_HOST
      ? createMailer({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT || 465),
          user: process.env.SMTP_USER,
          password: process.env.SMTP_PASSWORD,
          from: process.env.MAIL_FROM,
        })
      : null;
const worker = createWorker(
  storage,
  accountJobHandlers(storage, { mailer, webOrigin: origins[0] }),
);
const app = createApp(db, {
  origins,
  redis,
  mailerAvailable: Boolean(mailer),
  wakeJobs: worker.wake,
});
// Request-driven discovery lets an idle Free database sleep. Known retries use deadlines.
worker.wake(true);
// Configure only an explicitly supplied proxy chain; do not blindly trust forwarded IPs.
if (process.env.TRUST_PROXY)
  app.set('trust proxy', process.env.TRUST_PROXY === '1' ? 1 : process.env.TRUST_PROXY.split(','));
const server = app.listen(Number(process.env.PORT || 4000), process.env.HOST || '0.0.0.0', () =>
  console.log(JSON.stringify({ event: 'server_started', port: Number(process.env.PORT || 4000) })),
);
server.requestTimeout = 20000;
server.headersTimeout = 10000;
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    const deadline = setTimeout(() => process.exit(1), 25000);
    deadline.unref();
    server.close(async () => {
      await worker.stop();
      mailer?.close();
      await db.close();
      await redis?.quit();
      process.exit(0);
    });
  });
