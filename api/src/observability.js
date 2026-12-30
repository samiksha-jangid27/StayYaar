import { randomUUID } from 'node:crypto';
import { Registry, Histogram, Counter } from 'prom-client';

export function instrument({ logger = (record) => console.log(JSON.stringify(record)) } = {}) {
  const registry = new Registry();
  const duration = new Histogram({
    name: 'stayyaar_http_duration_seconds',
    help: 'Request latency by route',
    labelNames: ['method', 'route', 'status'],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 15],
    registers: [registry],
  });
  const requests = new Counter({
    name: 'stayyaar_http_requests_total',
    help: 'HTTP requests',
    labelNames: ['method', 'route', 'status'],
    registers: [registry],
  });
  return {
    registry,
    middleware(req, res, next) {
      const requestId = randomUUID(),
        start = performance.now();
      req.requestId = requestId;
      res.set('X-Request-ID', requestId);
      res.once('finish', () => {
        const route = req.route?.path || 'unmatched',
          elapsed = (performance.now() - start) / 1000;
        const labels = { method: req.method, route, status: String(res.statusCode) };
        duration.observe(labels, elapsed);
        requests.inc(labels);
        logger({
          event: 'http_request',
          requestId,
          ...labels,
          durationMs: Math.round(elapsed * 1000),
        });
      });
      next();
    },
  };
}
