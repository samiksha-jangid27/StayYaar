# Production hardening: verified work and remaining gates

## Implemented in this pass

- Fixed duplicate React keys that caused search filters to appear twice.
- Debounced website search by 400ms, preserving explicit form submission.
- Optimistic saved-stay actions on web and mobile, with per-item request exclusion and rollback on failure.
- Responsive lazy image optimisation for supported listing hosts, stable image geometry, page skeletons and reduced-motion-aware transitions.
- Generated WebP hero assets: 206,205 bytes to 92,370 bytes (about 55% smaller). Unapproved external photo hosts remain browser-loaded; they are not silently proxied by the server.
- SQL-side filtering, count, ordering and LIMIT/OFFSET pagination. Favourites and enquiry reads already use joins; no per-listing owner queries were introduced.
- Optional Redis public-search cache with 30-second expiry, revision invalidation, bounded cache calls and a circuit-breaker fallback. Redis-backed rate limits are configured when Redis is supplied; production requires Redis.
- Argon2id for new passwords; successful legacy scrypt logins rehash without forcing existing users to reset passwords.
- Brotli negotiation for public search JSON, protected metrics, generated request IDs, structured request logs and optional OpenTelemetry HTTP/Express tracing.
- Idempotency keys for enquiry creation: replay returns the original result; reuse with a changed payload returns 409. Payment processing remains absent.
- Container and HTTPS gateway configuration, private Redis, persistent storage and a separate scheduled backup process.

## Executed validation

44 tests pass in the clean runtime copy, including the existing recovery and access-control suite plus password migration, SQL filters, cache failures, invalidation, Brotli, metrics and idempotent enquiry tests. Lint, Next production build and Expo iOS/Android/web exports passed. Browser search returned expected filtered results with a single form and no console errors after the key fix.

A local six-listing API probe sent 100 requests at concurrency 10 with zero errors and observed P95 about 25ms. This is a small development smoke measurement, **not a capacity benchmark**, and excludes a real Redis deployment, external-network latency and a production inventory.

## Still required before operating as a business

- Deploy and test on the actual host/domain with secret storage and HTTPS. The container stack has not been run because Docker's daemon was unavailable.
- Validate Redis and collector connectivity on that host; instrumented tests use a simulated Redis transport, not evidence of a live Redis cluster.
- Migrate SQLite to a shared production database before horizontal write scaling. Current deployment intentionally runs one API writer; it does not claim lakh-user capacity.
- Add a distributed queue for heavy product workloads as those workflows are implemented. The backup process is independent of HTTP requests, but is not a distributed job queue.
- Integrate a payment provider, durable webhook reconciliation and payment-specific idempotency before charging users.
- Configure actual host-specific rollout/automatic rollback, alerts and off-host encrypted backup replication. The repository describes a controlled rollback procedure; it does not claim automatic rollback is active.
- Finish email verification/recovery, deletion requests, moderation/report handling, trusted owner onboarding and real inventory operations.
- Physical-device, Android and signed app release acceptance testing.

The dependency audit currently reports advisories in native SVG parsing dependencies. Current icons are static application-owned data, but this does not justify claiming a clean audit. Do not introduce untrusted SVG/XML rendering; review upstream fixes before release. No secret keys are embedded in frontend source.

See [deployment instructions](../deploy/README.md), [architecture](ARCHITECTURE.md), and [recovery](DATABASE_RECOVERY.md). This pass is production hardening, not a completed business launch.
