// Deliberately requires a localhost target to avoid sending load to an unrelated service.
import { performance } from 'node:perf_hooks';
const target = new URL(process.env.LOAD_TEST_URL || 'http://127.0.0.1:4000/api/listings');
if (!['localhost', '127.0.0.1', '[::1]'].includes(target.hostname))
  throw new Error('Use a local isolated test deployment');
const concurrency = Number(process.env.LOAD_CONCURRENCY || 10),
  requests = Number(process.env.LOAD_REQUESTS || 100);
if (
  !Number.isInteger(concurrency) ||
  concurrency < 1 ||
  concurrency > 100 ||
  !Number.isInteger(requests) ||
  requests < 1 ||
  requests > 10000
)
  throw new Error('Invalid load limits');
let cursor = 0,
  failures = 0;
const durations = [];
const start = performance.now();
await Promise.all(
  Array.from({ length: concurrency }, async () => {
    while (cursor++ < requests) {
      const t = performance.now();
      try {
        const response = await fetch(target, { signal: AbortSignal.timeout(10000) });
        await response.arrayBuffer();
        if (!response.ok) failures++;
      } catch {
        failures++;
      }
      durations.push(performance.now() - t);
    }
  }),
);
durations.sort((a, b) => a - b);
console.log(
  JSON.stringify(
    {
      requests,
      concurrency,
      failures,
      p50Ms: durations[Math.ceil(durations.length * 0.5) - 1],
      p95Ms: durations[Math.ceil(durations.length * 0.95) - 1],
      elapsedMs: performance.now() - start,
    },
    null,
    2,
  ),
);
if (failures) process.exitCode = 1;
