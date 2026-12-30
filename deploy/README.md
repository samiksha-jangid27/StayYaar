# Deployment configuration and release boundaries

The current budget is **₹0**: use [the Free-tier pilot guide](FREE_HOSTING.md) for public hosting. The Compose stack below is for local infrastructure testing or a host that already exists; it does not provision a server, buy a domain or enable paid services.

The Compose stack provides HTTPS termination with Caddy, a Next server, one API writer with persistent SQLite, private Redis and an independent scheduled backup process. Do not scale the SQLite API service to multiple writable replicas. Web replicas can scale behind the gateway; a PostgreSQL migration remains necessary before horizontal backend scaling.

```bash
export DOMAIN=stays.example.com
export METRICS_TOKEN=replace-with-a-long-random-secret
# Point DNS at the deployment host, then:
docker compose -f deploy/compose.yml up -d --build
```

Only the gateway publishes ports. Redis is never published to the Internet. Use a host secret manager for environment values. Keep the API, database and backup volumes private. Do not use demo seed data for a live business. Review actual proxy addresses before changing TRUST_PROXY; trusting forwarded headers from public clients defeats IP rate limits.

The API refuses production startup without exact HTTPS origins, Redis and a metrics token. Redis-backed rate limiting fails closed when the limiter store is unavailable; public search caching has a bounded timeout and circuit-breaker fallback to SQL. Search cache entries expire after 30 seconds and owner writes increment the database cache revision. Direct operational SQL updates must also increment that revision or wait for expiry.

## Observability

Set OTEL_EXPORTER_OTLP_ENDPOINT to a private OTLP collector and OTEL_SERVICE_NAME to identify the service. Tracing preloads before Express. Request logs include generated request IDs, method, route, status and duration; they exclude passwords, bearer tokens, query strings and message bodies. Review collector data handling and sampling before storing real user data.

GET /internal/metrics requires the bearer METRICS_TOKEN and is blocked by the public gateway. Scrape it over the private service network. Request duration is a Prometheus histogram; P95 can be queried with:

```promql
histogram_quantile(0.95, sum by (le, route) (rate(stayyaar_http_duration_seconds_bucket[5m])))
```

Run npm run load:test against an isolated local deployment. It reports observed P50/P95, concurrency and errors, not an assumed capacity. The script refuses remote destinations.

## Backups

The backup process runs outside request handling every six hours, keeping 14 days of matching snapshots in a private volume. It validates each snapshot before pruning old ones and logs failure events. Configure off-host encrypted replication and alert on missing successful backups. A same-host volume does not protect against host loss. Use docs/DATABASE_RECOVERY.md for a restore rehearsal; restored sessions are revoked.

## Release and rollback

Before rollout, build and validate in CI and preserve the previous image digest. Start staging against a copy of the database, exercise sign-in/search/owner edits, verify backups and metrics, then promote immutable image digests through your host's deployment mechanism. Route traffic only after readiness succeeds. Roll back the service image on failed readiness or elevated error rates; schema rollback requires a separate compatible migration or controlled restore. This repository does not claim an automated rollback integration with an unspecified hosting provider.

## Still required for a business launch

- Host, domain, secret storage, off-host backups, monitoring collector and an actual staging rollout.
- Password recovery/email verification, account deletion and moderation/report handling, verified property processes, real inventory and owner onboarding.
- Payment-provider integration and webhook reconciliation before collecting money. There is no checkout endpoint, so no payment idempotency or double-charge prevention is claimed.
- PostgreSQL and a measured migration before horizontally scaling writes; distributed job infrastructure for new heavy asynchronous product features. The independent backup process does not claim to be a distributed queue.
- Android/physical-device and signed-binary acceptance tests.

CI built and ran this container stack and the separate PostgreSQL/free-host image, including an encrypted PostgreSQL restore rehearsal. Public TLS, provider credentials, deployment behaviour and operational monitoring still need validation on the actual host. This does not establish support for hundreds of thousands of users.
