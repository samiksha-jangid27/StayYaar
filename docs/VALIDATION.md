# Validation record

Recorded on **30 November 2026** for the initial web, native-client and API release.

## Subsequent hardening validation

The hardening pipeline passed **54 tests with zero failures/skips**, a clean dependency audit, lint/format checks, the Next production build and all three Expo exports. Live Redis and PostgreSQL services exercised shared caching, migration, cross-instance sessions, concurrent retries and status transitions. Both API container configurations passed the website/proxy/cookie/RBAC smoke test. The encrypted PostgreSQL backup was decrypted and restored into a disposable database, with restored sessions revoked and the account count checked. [Executed remote run](https://github.com/samiksha-jangid27/StayYaar/actions/runs/52696548629).

The latest browser walkthrough also verified retained focus during debounced search, back/forward filter restoration, cookie sign-in through the website proxy and saving/reopening a stay. Phone widths of 320px and 390px had no horizontal overflow. Manifest/icons/offline resources were reachable in the production preview. The mobile icon change passed iOS/Android/web exports; a React Native web preview had no console errors. These are separate from physical-device installation and a public provider deployment, which remain unperformed.

The sections below preserve the earlier validation record. See [production status](PRODUCTION_STATUS.md) for current release boundaries and the [₹0 deployment guide](../deploy/FREE_HOSTING.md) for unconfigured provider steps.

## Automated checks executed locally

| Check                                    | Observed result                                              |
| ---------------------------------------- | ------------------------------------------------------------ |
| `npm run format:check`                   | Pass                                                         |
| `npm run lint`                           | Pass across API, packages, mobile and web                    |
| `npm test`                               | **37 tests passed**, zero failed or skipped                  |
| `npm run build`                          | Next 16.4.6 production build passed                          |
| `npm run build:mobile`                   | Expo SDK 58 web export and iOS/Android Hermes exports passed |
| `npx expo install --check` in mobile     | Dependencies up to date                                      |
| `npx expo-doctor` in mobile              | **20/20 checks passed**                                      |
| `npm audit --audit-level=moderate`       | Zero reported vulnerabilities at validation time             |
| `npm run smoke` against running services | API health, listing collection and website response passed   |
| `git diff --check`                       | Pass                                                         |

The dependency audit is a point-in-time result, not a guarantee about future advisories. The scoped Expo fingerprint minimatch override and pinned nodemon version avoid advisories encountered during setup.

## Browser walkthrough executed

Using seeded local data in the in-app browser:

- Searched Bengaluru from the home page and received two matching stays.
- Compared two stays and inspected rent, maintenance, deposits, variable utilities, and known move-in totals.
- Signed in as demo guest, saved a stay, sent an enquiry, and saw its pending state in the inbox.
- Signed in as demo owner, accepted that enquiry, opened the owner editor, and successfully saved the listing.
- Inspected the website at desktop, 390px and 320px widths. Fixed the decorative background overflow; measured document width equals viewport width at both phone sizes.
- Opened the Expo **web export** at phone width, signed in as guest, and saw the stay previously saved from the website and the accepted enquiry from the same API.
- Switched the Expo client to owner, opened the native-style editor and successfully saved a listing.

Preview images are in [images](images/). The Expo screenshot shows the React Native web rendering; it is not presented as an iOS or Android device capture.

## Native iOS walkthrough

Executed in Expo Go (SDK 58) on a dedicated iPhone 16 simulator running iOS 18.6, using isolated local demo data:

- Signed in as the demo guest and saved a stay.
- Terminated and reopened Expo Go; the account and saved stay restored through native SecureStore.
- Expired only the isolated demo sessions in the QA database. Opening the inbox returned the app to sign-in with an expiry message.
- Signed in again and recovered the persisted favourite.
- Stopped the QA API and signed out. The app cleared local sign-in and stated that server-side revocation could not be confirmed.
- Restarted the API and Expo Go; the account screen remained signed out, confirming saved credentials had been removed.
- Entered Bengaluru and submitted native search; the app returned the two seeded Bengaluru stays.

![Saved stay in the iOS simulator](images/ios-simulator-saved.jpg)

[Session recovery screenshot](images/ios-session-recovery.jpg). These are native simulator captures, not the Expo web preview. They do not prove physical-device, standalone app, or store-distribution behaviour.

The client regression tests now also cover stale 401 responses, old keychain reads, queued persistence, failed cleanup, request deadlines with caller cancellation, and readable network errors that leave a valid session intact.

## Database recovery drill

SQLite backup and restore tests passed with an open WAL writer, independent snapshots, session revocation, no-overwrite protection, malformed input, schema checks and foreign-key validation. The command-line seed → backup → restore → inspect flow also passed on isolated demo data. See the [recovery runbook](DATABASE_RECOVERY.md).

## Environment findings

Native file watchers were unavailable in the development sandbox. The API’s nodemon polling reload and the web’s `dev:poll` webpack fallback were launched successfully; the polling web server served HTTP 200. The production build and production preview also ran successfully.

The initial iOS 26.4 test device stalled during operating-system migration; no successful app test is claimed for that runtime. The iOS 18.6 runtime completed startup and was used for the walkthrough above.

## Checks not performed

- Installation on a real iPhone or Android phone, Android emulator behaviour, standalone-app SecureStore lifecycle and device screen-reader testing.
- Signed native binary creation or store submission.
- Deployment to a public production service, real-user acceptance testing, operational verification, production backup/restore drills, or load testing.
- Docker image execution; the installed Docker CLI had no running daemon.

The GitHub workflow repeats formatting, lint, tests and both build checks. The [first complete remote run](https://github.com/samiksha-jangid27/StayYaar/actions/runs/46310646272) passed the full pipeline on Node 22. The latest commit status is available on the repository’s Actions tab.

## Account and moderation addition

Local validation of this addition passed 60 tests with three service-dependent skips (two PostgreSQL journeys and one Redis integration). The suite includes single-use verification/reset, session revocation, invitation email binding, private reports, staff decisions, account closure/redaction, migration idempotency, job leases/retry ceilings and backup access revocation. TLS SMTP was exercised against a local test server with a disposable trusted certificate; HTTPS email used a stubbed provider. No real email was sent.

The Next production build and Expo iOS/Android/web exports passed. The audit reported zero known advisories. Browser checks used an isolated in-memory fixture API and verified cookie sign-in/out, the actual email-confirmation button and fragment removal, unavailable-email feedback, staff list rendering and mobile account controls. Website account layouts had document width equal to viewport width at 320px and 390px. Staff and React Native web account views had no horizontal overflow at 390px and no console warnings/errors during inspection. New native controls were inspected in the **React Native web preview**, not a new signed-device walkthrough.

Screens: [website account](images/account-controls.jpg), [phone website](images/account-phone.jpg), [staff console](images/staff-console.jpg), [React Native web account](images/mobile-account-preview.jpg). Live email delivery, provider accounts, physical-device behaviour and public deployment remain unverified. Remote CI results are recorded separately once its service-backed run completes.

## Interactive discovery redesign

The current homepage, search and stay-detail interface has a separate [Spatial Studio design and validation record](UI_REDESIGN.md). It documents the architectural WebGL scene, once-per-session arrival and replay, fallback plan, camera presets, URL filters, known costs, keyboard controls and 320px/390px layouts. Lifecycle tests complement visual browser checks. The native application was not redesigned in this iteration.
