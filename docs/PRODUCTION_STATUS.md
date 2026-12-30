# Production hardening: verified work and remaining gates

The current budget is **₹0**. The repository is prepared for a Free-tier pilot using provider subdomains. Accounts, credentials and public deployment have not been set up. It is not yet ready for a public housing-business launch. Follow the [free hosting guide](../deploy/FREE_HOSTING.md).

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
- PostgreSQL for durable hosted storage, pooled asynchronous queries and shared database-backed sessions. SQLite remains available locally through a transaction-isolating adapter.
- Concurrent enquiry retry protection across independent PostgreSQL API instances; conditional enquiry transitions permit only one resolution.
- Transactional SQLite-to-PostgreSQL import into an empty destination, preserving inventory and revoking sessions. Demo inventory is rejected by the operator command.
- Optimised photos across discovery, detail, comparison and owner views. Unavailable photos have a neutral placeholder instead of a substituted property image.
- Bundled mobile icons replace the affected runtime SVG parsing dependencies, preserving their licence.
- Browser-install manifest/icons and a public offline reconnect notice. Private data and API responses are never cached by the service worker.
- Free Render/Netlify configuration, production health checks and an opt-in encrypted PostgreSQL backup workflow with a restore rehearsal in CI. Live backups remain inactive until operator configuration.

- Email verification, one-use password reset, session revocation and password-confirmed account closure with durable content cleanup.
- Production host invitations and staff-reviewed publication, private listing reports, paginated staff review/jobs/audit screens, and an offline staff bootstrap command.
- TLS SMTP and HTTPS email adapters, with no live credentials configured. Responsive web account screens and native account controls use the shared client.
- Versioned transactional schema migration, recovery token/staff revocation and disabled-account preservation during import. See [accounts and moderation](ACCOUNTS_AND_MODERATION.md).

## Executed validation

Remote CI passed **54 tests, zero failures and zero skips**, with live Redis and PostgreSQL 17 services. Lint, formatting, dependency audit, Next production build and Expo iOS/Android/web exports passed. The audit reported **zero known vulnerabilities at validation time** after the mobile dependency change.

CI built and started both container configurations: the persistent SQLite stack and the free-host PostgreSQL API image. It exercised website/API proxying, Redis cache hits, production cookie attributes, role checks, gateway validation and scheduled SQLite backup completion. An age-encrypted PostgreSQL dump was decrypted and restored into a separate database, with session revocation and a row-count check.

Browser checks confirmed cookie sign-in through the website, saving and reopening a stay, debounced search with retained typing focus, correct back/forward filter restoration and no horizontal overflow at 320px or 390px. The production preview had no browser errors or warnings during the walkthrough. Manifest, install icons, offline notice and service-worker response headers were checked over HTTP. Actual phone installation remains separate acceptance work.

A local six-listing SQLite API probe sent 100 requests at concurrency 10 with zero errors and observed P95 about 25ms. This is a small development smoke measurement, **not a capacity benchmark**, and excludes hosted PostgreSQL/Redis, external-network latency, cold starts and a production inventory.

## Still required before operating as a business

- Create the Free hosting accounts, set secrets privately and test the actual HTTPS subdomains. No paid resources or public deployment were created.
- Validate provider-specific Redis/PostgreSQL connectivity, usage quotas, cold-start behaviour and optional tracing/metrics collection. CI services do not prove the live provider configuration.
- Measure representative hosted traffic before capacity claims. PostgreSQL supports a shared data layer, but the Free Render instance does not provide horizontal scaling or an uptime SLA. The SQLite stack remains limited to one API writer.
- Exercise the new database-backed account job queue on the live Free host. Heavy future workloads may need a separate always-on worker; Free hosting can delay jobs while sleeping.
- Integrate a payment provider, durable webhook reconciliation and payment-specific idempotency before charging users.
- Enable and monitor encrypted off-host backups using an operator-held private identity, and rehearse restoration of actual pilot data. CI gates and readiness checks are configured; live alerts and P95-triggered automatic rollback are not active.
- Connect the Free email provider, verify the sender and inbox flows, bootstrap staff, and establish real host checks, report handling, deletion reconciliation and inventory operations. Code for these account/moderation flows is implemented; the live operating process is not.
- Add validated photo upload/storage and complete the business’s legal/privacy/support process before public launch.
- Physical-device, Android and signed app release acceptance testing.

The dependency audit is a point-in-time check. Keep reviewing new advisories and runtime patches. Only example environment files are tracked; database, Redis and telemetry credentials belong on the server. No secret keys are embedded in frontend source.

See [free pilot deployment](../deploy/FREE_HOSTING.md), [optional local/self-hosted stack](../deploy/README.md), [architecture](ARCHITECTURE.md) and [recovery](DATABASE_RECOVERY.md). The unresolved product and operational gates are deliberate release boundaries, not completed capabilities.
