import { randomUUID } from 'node:crypto';
import { asyncStorage } from './storage.js';

export async function enqueue(db, { userId = null, kind, topic = '', payload }, now = Date.now()) {
  const id = randomUUID();
  await db
    .prepare(
      'INSERT INTO background_jobs (id,user_id,kind,topic,payload,run_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)',
    )
    .run(id, userId, kind, topic, JSON.stringify(payload), now, now, now);
  return id;
}

export function createWorker(
  database,
  handlers,
  {
    clock = Date.now,
    leaseMs = 120000,
    maxAttempts = 5,
    logger = (record) => console.log(JSON.stringify(record)),
  } = {},
) {
  const db = asyncStorage(database),
    kinds = Object.keys(handlers);
  let stopped = false,
    running = null,
    timer = null,
    timerAt = 0,
    requested = false,
    probeAfter = 0,
    cleanupAfter = 0;
  function schedule(at) {
    if (stopped || (timer && timerAt <= at)) return;
    clearTimeout(timer);
    timerAt = at;
    timer = setTimeout(
      () => {
        timer = null;
        timerAt = 0;
        wake(true);
      },
      Math.max(1000, at - clock() + 1),
    );
    timer.unref?.();
  }
  async function claim() {
    if (!kinds.length) return null;
    return db.transaction(async () => {
      const now = clock();
      const job = await db
        .prepare(
          `SELECT * FROM background_jobs WHERE kind IN (${kinds.map(() => '?').join(',')}) AND ((state='pending' AND run_at<=?) OR (state='processing' AND lease_until<?)) ORDER BY run_at,created_at,id LIMIT 1${db.dialect === 'postgres' ? ' FOR UPDATE SKIP LOCKED' : ''}`,
        )
        .get(...kinds, now, now);
      if (!job) return null;
      if (job.attempts >= maxAttempts) {
        await db
          .prepare(
            "UPDATE background_jobs SET state='failed',payload=?,lease_token=NULL,lease_until=NULL,last_error='LEASE_RETRY_LIMIT',updated_at=? WHERE id=?",
          )
          .run(job.kind === 'email' ? '{}' : job.payload, now, job.id);
        return { ...job, exhausted: true };
      }
      const token = randomUUID();
      await db
        .prepare(
          "UPDATE background_jobs SET state='processing',attempts=attempts+1,lease_token=?,lease_until=?,updated_at=? WHERE id=?",
        )
        .run(token, now + leaseMs, now, job.id);
      return {
        ...job,
        lease_token: token,
        attempts: job.attempts + 1,
        payload: job.payload,
      };
    });
  }
  async function runOnce() {
    if (stopped) return false;
    const job = await claim();
    if (job?.exhausted) {
      logger({
        event: 'job_failed',
        jobId: job.id,
        kind: job.kind,
        errorCode: 'LEASE_RETRY_LIMIT',
      });
      return true;
    }
    if (!job) {
      if (kinds.length) {
        const row = await db
          .prepare(
            `SELECT min(CASE WHEN state='pending' THEN run_at ELSE lease_until END) AS due FROM background_jobs WHERE kind IN (${kinds.map(() => '?').join(',')}) AND state IN ('pending','processing')`,
          )
          .get(...kinds);
        if (row?.due != null) schedule(Number(row.due));
      }
      return false;
    }
    try {
      job.payload = JSON.parse(job.payload);
      const continuation = await handlers[job.kind](job);
      let outcome;
      if (continuation?.again)
        outcome = await db
          .prepare(
            "UPDATE background_jobs SET state='pending',payload=?,attempts=0,run_at=?,lease_token=NULL,lease_until=NULL,updated_at=? WHERE id=? AND lease_token=? AND state='processing'",
          )
          .run(JSON.stringify(continuation.payload), clock(), clock(), job.id, job.lease_token);
      else
        outcome = await db
          .prepare(
            "UPDATE background_jobs SET state='done',payload='{}',lease_token=NULL,lease_until=NULL,last_error=NULL,updated_at=? WHERE id=? AND lease_token=? AND state='processing'",
          )
          .run(clock(), job.id, job.lease_token);
      logger({
        event: outcome.changes ? 'job_completed' : 'job_lease_lost',
        jobId: job.id,
        kind: job.kind,
      });
    } catch (error) {
      const invalid = error instanceof SyntaxError || error.name === 'ZodError';
      const failed = invalid || job.attempts >= maxAttempts,
        delay = Math.min(30000 * 2 ** (job.attempts - 1), 900000);
      const runAt = clock() + delay;
      // Transport error text can contain addresses or credentials; retain only a code.
      const code = invalid
        ? 'INVALID_JOB_PAYLOAD'
        : /^[A-Z0-9_]{1,40}$/.test(error.code || '')
          ? error.code
          : 'JOB_FAILED';
      await db
        .prepare(
          "UPDATE background_jobs SET state=?,payload=?,run_at=?,lease_token=NULL,lease_until=NULL,last_error=?,updated_at=? WHERE id=? AND lease_token=? AND state='processing'",
        )
        .run(
          failed ? 'failed' : 'pending',
          failed && job.kind === 'email' ? '{}' : JSON.stringify(job.payload),
          runAt,
          code,
          clock(),
          job.id,
          job.lease_token,
        );
      logger({
        event: failed ? 'job_failed' : 'job_retry',
        jobId: job.id,
        kind: job.kind,
        errorCode: code,
      });
      if (!failed) schedule(runAt);
    }
    return true;
  }
  function wake(force = false) {
    if (stopped) return;
    if (running) {
      if (force) requested = true;
      return;
    }
    if (!force && clock() < probeAfter) return;
    probeAfter = clock() + 60000;
    running = (async () => {
      if (clock() >= cleanupAfter) {
        const cutoff = clock() - 7 * 86400000;
        await db
          .prepare(
            "DELETE FROM background_jobs WHERE updated_at<? AND (state='done' OR (state='failed' AND kind='email'))",
          )
          .run(cutoff);
        await db.prepare('DELETE FROM auth_actions WHERE expires_at<?').run(cutoff);
        await db.prepare('DELETE FROM owner_invitations WHERE expires_at<?').run(cutoff);
        cleanupAfter = clock() + 86400000;
      }
      for (let count = 0; count < 5 && !stopped; count++) {
        if (!(await runOnce())) break;
        if (count === 4) requested = true;
      }
    })()
      .catch(() => logger({ event: 'job_store_unavailable' }))
      .finally(() => {
        running = null;
        if (requested && !stopped) {
          requested = false;
          wake(true);
        }
      });
  }
  return {
    wake,
    runOnce,
    async stop() {
      stopped = true;
      clearTimeout(timer);
      await running;
    },
  };
}
