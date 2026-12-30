# Accounts, host onboarding and private review

These features support a small discovery/enquiry pilot. No live email account, hosting account or real inventory has been configured. Staff review is editorial moderation; it does not certify identity, ownership, tenant eligibility or property safety.

## Account flows

- New accounts can browse and save immediately. Production requires confirmed inbox access before enquiries, reports or publication requests.
- Verification links expire after 24 hours; reset links after 30 minutes. Tokens are random, single-use and stored as SHA-256 hashes in the action table. Resends have a 60-second cooldown and authentication endpoints share rate limits.
- Reset requests use the same public response for known and unknown addresses. Reset confirmation changes the Argon2id hash and revokes all sessions and outstanding account-action links. A concurrent login rechecks the password hash under an account lock.
- Links use browser URL fragments, never query parameters. Opening a verification page alone does not consume a token. The website removes the fragment after success and sends no referrer from account-action pages.
- The website provides `/forgot-password`, `/reset-password`, `/verify-email`, `/join-owner` and `/account`. Native users request emails in Account and open confirmation links in their browser. Configure `EXPO_PUBLIC_WEB_URL` for native privacy/staff links.
- Closing an account requires its current password. Login is disabled, contact details are anonymised, sessions/favourites/action links are removed, owned listings are archived and pending enquiries cancelled in one transaction. A durable cleanup job redacts listing content and that account’s enquiry/report messages. Relationships and minimal audit records remain. Backups have their own retention; restoration must not be used to undo a deletion request.

Email jobs temporarily contain a raw token because they must deliver it. Treat the job table and database backups as sensitive. Successful or exhausted email jobs clear their payload. Neither logs nor the staff UI expose payloads, recipient addresses or tokens. Provider acceptance does not prove inbox delivery.

## Email configuration on a zero-budget pilot

Render Free blocks outbound SMTP on ports 25, 465 and 587. Use HTTPS delivery there: `MAIL_PROVIDER=brevo`, a private `BREVO_API_KEY`, and `MAIL_FROM` set to a sender email verified in the provider dashboard. Brevo currently offers a Free plan with 300 sends/day and no card required. The account owner must complete signup, sender verification and any transactional-email activation checks. A free inbox can receive the sender verification code, but deliverability and sender-domain warnings still need acceptance testing. No domain purchase is required by this code.

Create the API key in the provider and paste it directly into Render’s secret setting. Never paste it into chat, a GitHub file, or an `EXPO_PUBLIC_*` variable. The client cannot send email directly. The fixed HTTPS endpoint has a ten-second deadline, redacted errors and a stable per-job idempotency key.

For a server that permits SMTP, set `MAIL_PROVIDER=smtp`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` and `MAIL_FROM`. Port 465 uses implicit TLS; other ports require STARTTLS with certificate validation. Unconfigured email endpoints return 503 rather than claiming delivery. Local tests use only fictional addresses and a disposable local TLS mail server; they never send real email.

References: [Render restrictions](https://render.com/docs/free), [Brevo Free plan](https://www.brevo.com/products/transactional-email/), [sender verification](https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email), [email API](https://developers.brevo.com/reference/send-transac-email). Check the plan and account eligibility during signup; quota exhaustion is not a reason to enable billing.

## Establishing the first staff account

1. Configure email and the exact HTTPS website origin. Create an ordinary seeker account and verify its inbox using the actual email link.
2. On your trusted local machine, set `DATABASE_URL` privately to the hosted database connection, preserving its SSL options. Alternatively use the configured local SQLite database. From the repository root run:

   ```bash
   npm run staff -- grant your-verified-account@example.com
   ```

3. Refresh My account and open **Staff review console**. Staff status is stored separately from seeker/host roles; public signup cannot grant it.
4. Use `npm run staff -- revoke account@example.com` to revoke access. The CLI writes an audit event and cannot mark an unverified account as verified. Render Free has no remote shell; the trusted local command uses the database connection directly.

Protect database credentials as operator-level access. This CLI is not a public onboarding endpoint and is not included in the deployed API image. Revoke staff access promptly when someone stops operating the service.

## Host onboarding and listing review

Production host accounts require a staff-issued, email-bound invitation valid for three days. Staff sends it from `/admin`; a new user can create a host account through the link, and an existing seeker can upgrade using the same email. Staff revocation invalidates unused invitations issued by that staff account. Invitation creation is limited to 30/day per staff account.

Owners save drafts and choose **Request publication**. The API stores a draft with a pending review; only staff approval publishes it. Editing and re-requesting publication returns it to review. Rejected listings include a private explanation in owner studio. The review console displays costs, photos, household information and the owner’s contact details. Review notes and owner contact details are not public listing fields.

Decisions and report resolutions are audited. Reports are private, require 20–1500 characters, allow only one open report per account/listing, and are limited to ten/day. Resolving a report records its outcome; staff must separately archive a listing when removal is appropriate. Do not promise an emergency response or verification service that the operator has not established.

## Background jobs and operational checks

Jobs share the API database and process; no paid worker or separate queue service is required. PostgreSQL uses `FOR UPDATE SKIP LOCKED` to claim work across instances. SQLite serialises transactions locally. Jobs have a two-minute lease, five-attempt ceiling and exponential retry delays. A stale worker cannot acknowledge another worker’s lease. Handlers are designed to tolerate retries; email is at-least-once delivery and provider idempotency has provider-specific limits.

Idle workers do not repeatedly query a sleeping Free database. Startup and application requests discover persisted jobs, and known retries use timers. Free hosting sleep/restarts can delay delivery and cleanup; there is no always-on processing guarantee. Cleanup handles owned listings in batches of 100. Completed jobs and failed email metadata are retained for seven days and cleaned on worker activity; failed erasure jobs remain for operator attention.

Check `/admin` for failed jobs and pending work, and inspect structured `job_failed`, `job_retry`, `job_lease_lost` and `job_store_unavailable` events. Fix the underlying problem before using **Retry account cleanup** on a failed erasure job. Email recipients request a fresh link instead of replaying an expired email. Provider delivery status, real alert routing and a support response process still need operator setup.

## Schema version and recovery boundary

Version 2 is applied transactionally at startup under a database lock. Existing non-demo published listings return to draft/review once, so older inventory cannot bypass the new publication policy. Owners must verify their inbox before approval. Demo seeding remains local-only.

**Do not roll back to an API revision predating this account-security migration.** Older binaries do not enforce disabled-account or moderation rules. Choose a tested fix-forward release or a previously tested version-2-compatible binary. Preserve a restricted pre-upgrade backup and record this minimum compatible release in the host’s deployment process. Automated rollback across this boundary is unsafe.

Restoration clears sessions, action links, invitations, staff grants and email jobs; it resumes interrupted erasure jobs. Re-establish staff access deliberately after restoration. An older backup can contain data removed after the snapshot: reconcile deletion requests from the operator’s separately retained request ledger before reconnecting public traffic. See [SQLite recovery](DATABASE_RECOVERY.md) and [hosted PostgreSQL recovery](../deploy/FREE_HOSTING.md).
