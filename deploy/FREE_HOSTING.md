# ₹0 pilot deployment

The budget is zero. Use Free plans and provider subdomains: `*.netlify.app` and `*.onrender.com`. There is no need to buy a domain, VPS, paid AI service or app-store listing. Do not enable paid tiers, automatic top-ups or usage billing.

This is a small pilot deployment with service quotas and cold starts. It does not establish always-on availability or support for lakhs of concurrent users. The housing verification, reporting/moderation, account-recovery and operational requirements in [production status](../docs/PRODUCTION_STATUS.md) still apply.

## Services

| Component                                | Free service         | What to watch                                                                                             |
| ---------------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------- |
| Next.js website and browser installation | Netlify Free         | Usage credits are capped; a site can pause at its limit. Commercial projects are allowed.                 |
| Express API                              | Render Free          | Sleeps after inactivity; startup can take about a minute. Local files are disposable.                     |
| Persistent accounts, stays and enquiries | Neon Free PostgreSQL | Compute, storage, transfer and restore-history limits. Choose PostgreSQL 17 for the tested configuration. |
| Shared cache and request throttling      | Upstash Redis Free   | Command, storage and bandwidth limits; use its TLS Redis URL.                                             |

Plan sources: [Netlify pricing](https://www.netlify.com/pricing/), [commercial use](https://www.netlify.com/solutions/web-applications/), [Render free-service limits](https://render.com/docs/free), [Neon pricing](https://neon.com/pricing), [Upstash pricing](https://upstash.com/pricing/redis). Check the plan shown during signup. Upstash states that adding a payment card upgrades a Free database; keep it on Free.

## Account setup and deployment order

Account owners must complete signup and accept each provider's terms themselves. These accounts have not been created or connected by this repository. Keep database passwords and Redis credentials in provider secret fields, never in chat or Git.

1. Create a **Neon Free** project and an empty PostgreSQL 17 database. Copy the pooled connection URL privately; preserve its SSL settings. No demo seeding is needed: the API creates its schema at startup. Keep a direct connection URL separately for backup operations.
2. Create **Upstash Redis on Free**. Obtain the `rediss://` connection URL, including its password. Do not put this URL into frontend environment variables.
3. Create a **Brevo Free** email account and verify a sender address. Its HTTPS email API avoids Render’s blocked SMTP ports. Keep the API key private. Free sending currently allows 300/day; sender acceptance and real delivery must be tested. [Detailed email and staff setup](../docs/ACCOUNTS_AND_MODERATION.md).
4. Create the **Render Free** API from this repository's `render.yaml` Blueprint. It declares exactly one Free web service and no paid disks or databases. Supply `DATABASE_URL`, `REDIS_URL`, `WEB_ORIGINS`, `BREVO_API_KEY` and `MAIL_FROM` (the verified sender email). `MAIL_PROVIDER=brevo` is prepared in the Blueprint. If the website URL is not known yet, temporarily use `https://setup.invalid` as the origin, then replace it before testing browser sign-in. `METRICS_TOKEN` is generated privately. Health check: `/api/health`.
5. Import this repository into **Netlify Free**, selecting **web** as the **Package directory** and leaving **Base directory unset**. The checked-in `web/netlify.toml` builds from the workspace root and publishes `web/.next`. Set `API_ORIGIN` to the actual HTTPS Render origin, such as `https://YOUR-SERVICE.onrender.com`, without `/api`. This URL is the only backend setting the website needs. Netlify's Next adapter handles the `/api` rewrite and forwards session cookies.
6. Replace Render's `WEB_ORIGINS` with the exact Netlify HTTPS origin, without a trailing slash. Redeploy the API. Keep production deploys on commits whose GitHub checks pass; the Render Blueprint uses `checksPass`.
7. Open the website, create an account, confirm its inbox, sign out/in, search and save a stay. Bootstrap a verified staff account with the trusted local `npm run staff -- grant account@email` command. Invite a host, submit a listing for staff review and exercise the owner/enquiry/report flow using genuine pilot data. Verify that an API restart preserves the account. Check the provider dashboards for usage and errors before inviting more people.

The API image sets `DEPLOYMENT_TARGET=free` and refuses to use local SQLite. This prevents an apparently working deployment from silently losing accounts on restart. `TRUST_PROXY=1` assumes Render's immediate proxy; reassess it if the proxy chain changes. Shared proxy IPs can reduce the effective per-IP rate allowance.

Render's sleep interval can exceed the client's normal request timeout. The UI will show a retryable network error; a subsequent attempt can succeed after the service wakes. Do not install artificial keep-alive traffic to evade the Free plan's limits.

Netlify setup references: [Next.js support](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/), [monorepo settings](https://docs.netlify.com/build/configure-builds/monorepos/). Blueprint reference: [Render](https://render.com/docs/blueprint-spec).

## Mobile access without a store release

Open the HTTPS website on a phone and use the browser's **Install app** or **Add to Home Screen** action. The manifest, icons and an offline reconnect screen are included. The service worker only caches that public offline notice; account data and API responses are never cached by it. Physical-device installation still needs acceptance testing.

The Expo iOS/Android app remains available. Set `EXPO_PUBLIC_API_URL=https://YOUR-SERVICE.onrender.com/api` for a native preview, then restart Expo. This public endpoint is not a secret. Expo exports are not signed store binaries; use the home-screen web installation for the zero-cost pilot distribution path.

## Existing local data

Keep SQLite for local development. To migrate genuine local inventory, stop writes and make a validated snapshot using [the SQLite recovery runbook](../docs/DATABASE_RECOVERY.md). Set the destination `DATABASE_URL` privately and run:

```bash
npm run db:import -- /private/path/snapshot.sqlite
```

The importer requires an empty destination, copies accounts/listings/favourites/enquiries in one transaction, checks row counts and omits sessions/idempotency records. Users must sign in again. Disabled-account flags and pending erasure are preserved; real published inventory returns to review. Demo inventory is refused. Keep the original snapshot until you have checked the hosted data; this command does not overwrite the source.

## Encrypted off-host PostgreSQL backups

The opt-in GitHub workflow runs weekly and can also be started manually. It is inactive until `BACKUP_RECIPIENT` is configured. It streams a PostgreSQL custom dump directly into **age encryption**, uploads only the encrypted file, retains it for fourteen days and refuses artifacts larger than 50 MiB. Review both GitHub artifact usage and database transfer limits; a Free plan still has quotas. Monitor the last successful run and rehearse restoration periodically.

Generate an age identity **outside the repository** using the established `age-keygen` tool. Keep the private identity in secure storage under your control. Set the public recipient (`age1…`) as the repository variable `BACKUP_RECIPIENT`, and the direct database connection URL as the Actions secret `BACKUP_DATABASE_URL`. The private age identity must never be placed in GitHub, source control or chat. No live backup schedule has been enabled yet.

Rehearse a restore into a **new empty database**, never over the live one:

```bash
umask 077
age -d -i /private/path/backup-key.txt stayyaar.dump.age > /private/path/stayyaar.dump
pg_restore --no-owner --no-acl --exit-on-error --dbname="$RESTORE_DATABASE_URL" /private/path/stayyaar.dump
psql "$RESTORE_DATABASE_URL" -v ON_ERROR_STOP=1 -c 'DELETE FROM sessions; DELETE FROM idempotency_records; DELETE FROM auth_actions; DELETE FROM owner_invitations; DELETE FROM staff_members; DELETE FROM background_jobs WHERE kind=$$email$$; UPDATE background_jobs SET state=$$pending$$,lease_token=NULL,lease_until=NULL,run_at=0 WHERE kind=$$account-erasure$$ AND state=$$processing$$;'
```

Check row counts and representative accounts/stays, then switch the API's secret connection URL deliberately. Restored users must sign in again. Regrant staff deliberately, resume cleanup work and reconcile post-snapshot deletion requests before reopening traffic. Never roll back to a binary predating the account-security migration; see the [version compatibility boundary](../docs/ACCOUNTS_AND_MODERATION.md#schema-version-and-recovery-boundary). The workflow uses a PostgreSQL 18 dump client; keep restore tools compatible with the dump format. Provider restore history is useful but is not a substitute for a tested off-host backup.

## Release limits

Do not enable bookings, charges, verified badges or verified-tenant reviews until those workflows and operational checks exist. CI gates, health checks and atomic provider deployments reduce release risk; no live P95-based automatic rollback is configured. Free instances do not provide the requested horizontal scaling or an uptime SLA. No paid resources are provisioned by these files.
