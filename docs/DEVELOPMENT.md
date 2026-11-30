# Development and deployment

## Commands

| Command                | Purpose                                                   |
| ---------------------- | --------------------------------------------------------- |
| `npm ci`               | Reproduce the workspace lockfile                          |
| `npm run db:seed`      | Create local database and illustrative inventory once     |
| `npm run dev`          | API and Next development servers                          |
| `npm run dev:poll`     | Polling fallback for restricted file-watcher environments |
| `npm run dev:api`      | API only, with portable polling reload                    |
| `npm run dev:mobile`   | Expo development server                                   |
| `npm run build`        | Next production build                                     |
| `npm run preview`      | Production-mode API and web preview; not deployment       |
| `npm run build:mobile` | Export web and native mobile bundles                      |
| `npm run lint`         | ESLint across all workspaces                              |
| `npm test`             | Isolated API/domain/client tests                          |
| `npm run check`        | Lint, tests, both application build checks                |
| `npm run smoke`        | Read-only readiness checks against running servers        |
| `npm run format`       | Format source and documentation                           |

The mobile scripts run Expo through `scripts/expo.mjs`, which disables automatic TypeScript setup. Source stays JavaScript; normal project commands do not create a `tsconfig.json` or install application type-checking dependencies.

Use the root lockfile; do not create workspace lockfiles. Runtime `.env` files, database files, platform build folders, and export output are ignored.

The API uses `nodemon --legacy-watch` for polling rather than macOS FSEvents. The web polling fallback uses webpack with `WATCHPACK_POLLING=1000`. The normal web dev command retains Turbopack.

## Database recovery

Use the [backup and recovery runbook](DATABASE_RECOVERY.md). The root `db:backup`, `db:restore`, and `db:inspect` commands validate snapshots and never overwrite an existing destination. A restored database deliberately has no active sessions.

## Environment

Copy the relevant `.env.example` when overriding defaults. Root `.env` is not automatically read by each workspace.

| Workspace | Variable              | Purpose                                                                |
| --------- | --------------------- | ---------------------------------------------------------------------- |
| API       | `PORT` / `HOST`       | Default 4000 / 0.0.0.0                                                 |
| API       | `DATABASE_PATH`       | Default `./data/stayyaar.sqlite`, relative to API working directory    |
| API       | `WEB_ORIGINS`         | Comma-separated exact browser origins; no wildcard                     |
| API       | `NODE_ENV`            | Production enables Secure cookies and prohibits seeding                |
| Web       | `API_ORIGIN`          | Backend origin for the Next rewrite; set before building               |
| Mobile    | `EXPO_PUBLIC_API_URL` | Reachable API base including `/api`; included in the public app bundle |

No secret belongs in an `EXPO_PUBLIC_*` variable. Native bearer tokens are obtained at runtime, not embedded in a build.

## Mobile on a physical phone

1. Start the API on your computer; `HOST=0.0.0.0` permits LAN connections.
2. Set `EXPO_PUBLIC_API_URL=http://<computer-LAN-IP>:4000/api` in `mobile/.env`.
3. Confirm your phone and computer can communicate on the network. Do not disable a firewall globally to work around a connection issue.
4. Start Expo with `npm run dev:mobile`. Use a client supporting SDK 58, or create a compatible development build following [Expo’s development build guide](https://docs.expo.dev/develop/development-builds/introduction/).
5. Test guest login, saved stays, enquiry submission, owner editing, logout, denied requests, slow network, background/resume, keyboard behaviour, screen-reader labels, and Android back navigation.

iOS simulator and local native builds require Xcode on macOS. Android requires appropriate SDK tooling. App-store distribution additionally needs developer accounts and signing. None of these accounts or signed binaries is provisioned by the repository.

The Expo web export is a useful integration preview, but it cannot validate native SecureStore, keyboards, navigation gestures, or a signed installation.

## Deploying a staging release

Deployment has not been performed as part of the current release.

- Run the API on Node 22.18+ with a persistent disk. Set `NODE_ENV=production`, a persistent `DATABASE_PATH`, and exact HTTPS web origins. Start with `npm run start -w @stayyaar/api`.
- Use a **fresh database without demo accounts**. The bootstrap creates schema automatically; it does not seed. Back up SQLite through an SQLite-consistent backup mechanism and test restoring it. Do not copy only the main database file while WAL writes are active.
- Build Next with the staging `API_ORIGIN`, then use `npm run start -w @stayyaar/web` or a compatible Next host. HTTPS must terminate before the browser. The `/api` proxy is required for the browser cookie flow.
- Serve the API itself through HTTPS for the native application. Set its public URL before exporting or building the native app.
- Keep one writable API instance for SQLite. Add monitoring, protected operational access, an abuse-report process, moderation, account recovery/deletion and a verified content policy before accepting real users.
- Do not enable Express `trust proxy` indiscriminately. If a host requires it, configure only known proxy hops and verify auth throttling with the actual forwarding chain.

A container recipe is intentionally not claimed as tested: Docker is installed in the development environment, but its daemon was unavailable. The tested path is direct Node execution.

## Dependency maintenance

The lockfile includes a scoped override to minimatch 11 for Expo fingerprint tooling to avoid an advisory in the prior version. Expo export and dependency compatibility checks are rerun after that change. Revisit the override when the SDK’s dependency catches up; do not use blanket `npm audit fix --force` upgrades.
