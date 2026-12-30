# Database backup and recovery

Run these commands from the repository root. The API may remain running during backup: the command uses SQLite's backup API rather than copying the main file while WAL writes are active.

## Create and inspect a snapshot

```bash
npm run db:backup -- backups/stayyaar-2026-11-30.sqlite
npm run db:inspect -- backups/stayyaar-2026-11-30.sqlite
```

The source defaults to `api/data/stayyaar.sqlite`. The commands load `api/.env` when present; `DATABASE_PATH` is resolved relative to `api/`, as it is for the API service. Absolute paths also work. Explicit source and destination arguments are resolved relative to your current directory.

Use a unique destination for every snapshot. Existing destinations are never overwritten, including symlinks. Missing source files are not created. A complete snapshot is checked for SQLite integrity, foreign-key consistency, expected tables/columns, core schema version 1 and supported application migrations, and unexpected triggers or views before it becomes visible at the final path. Publishing uses an exclusive hard link on the destination filesystem; filesystems without hard-link support fail rather than silently replacing a file.

The CLI reports only table counts and schema version, not account details or enquiry contents. Newly created directories are private and snapshot files receive POSIX mode `0600`; review ACLs on other platforms. Snapshots still contain password hashes and private application data. Store them outside public hosting, use encrypted storage and restricted access, and define retention before handling real users. `backups/` and SQLite files are ignored by Git; do not upload backups as CI artifacts.

## Rehearse recovery into a new database

```bash
npm run db:restore -- backups/stayyaar-2026-11-30.sqlite api/data/recovered.sqlite
npm run db:inspect -- api/data/recovered.sqlite
```

Restore creates a **new** database and refuses an existing destination. It never replaces the active database or changes the backup. Restored accounts, listings, favourites and enquiries are retained; all sessions are removed so a historical snapshot cannot revive old sign-ins. Users must sign in again after recovery. Restore also clears action links, host invitations, staff grants and email jobs; interrupted account-erasure jobs resume. Regrant staff access using the offline operator command. Reconcile deletion requests made after the snapshot before reconnecting public traffic.

For a local rehearsal, stop the API, set `DATABASE_PATH=./data/recovered.sqlite` in `api/.env`, and restart it. Inspect several listings, sign in, and check saved stays and enquiries before declaring the drill successful. Keep the old database and its configuration available for rollback. In a deployed environment, perform this on an isolated staging service first, then use the host's normal controlled cutover procedure. The command does not select a production database for you.

A backup can omit changes committed after its snapshot. The optional deployment backup worker schedules local SQLite snapshots and the opt-in PostgreSQL workflow creates encrypted off-host artifacts. Neither is active until configured; inspect its last successful run and retention settings. Recovery objectives have not been measured on live pilot data. Establish and test those operational requirements before a public launch.

## Validation performed

Automated tests keep a WAL writer open, capture a snapshot, alter the source, and confirm the snapshot remains independent. Recovery tests preserve an enquiry while removing sessions; reject corrupt data, broken foreign keys, unexpected triggers and unsupported schemas; preserve existing files; and clean up temporary copies on handled failures.

An isolated command-line drill has also executed seed → backup → restore → inspect against disposable demo data. This is a local recovery rehearsal, not evidence of a production restore or off-host disaster recovery.
