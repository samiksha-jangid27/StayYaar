# StayYaar

[![CI](https://github.com/samiksha-jangid27/StayYaar/actions/workflows/ci.yml/badge.svg)](https://github.com/samiksha-jangid27/StayYaar/actions/workflows/ci.yml)

**Find your stay, yaar!** A JavaScript accommodation discovery product for students, professionals, people relocating, and anyone looking for a temporary home.

StayYaar puts the practical details next to the photos: known monthly costs, deposits, extra utilities, bedroom occupancy, household size, and owner-provided house rules. A Next.js website and a native Expo application use the same Express API. Development uses SQLite; the hosted API supports persistent PostgreSQL.

![StayYaar cinematic architectural homepage](docs/images/spatial-home-desktop.jpg)

This is a **portfolio engineering project**: a visually distinctive demo with explainable full-stack behaviour. Read the [interactive redesign and validation](docs/UI_REDESIGN.md), [architecture](docs/ARCHITECTURE.md), and [engineering/deployment status](docs/PRODUCTION_STATUS.md).

The budget is **₹0**, and the local demo needs no cloud accounts or secrets. [Optional free hosting](deploy/FREE_HOSTING.md) is documented for sharing a demo. Provider setup and real deployment remain separate; Free services have quotas and cold starts.

## What you can use today

- Search published stays by city, locality, type, known monthly budget, availability, minimum stay, and amenities. Sort and paginate results; share the web search URL.
- Inspect photos, itemised costs, notice periods, same-bedroom occupancy, and the wider household.
- Create seeker accounts; invited hosts can manage listings. Save favourites across clients and compare up to three stays.
- Verify email, recover passwords and close accounts. Production publication requires staff review; private listing reports and an audited staff console support moderation. [Account and moderation setup](docs/ACCOUNTS_AND_MODERATION.md).
- Send an enquiry and track it. Owners can accept or decline a conversation; senders can cancel a pending enquiry.
- Create, edit, publish, draft, and archive properties in the owner studio on **both clients**.
- Explore the original architectural 3D space: rotate it, switch camera views, change lighting, compare private/shared concepts, pause motion, or use a matching 2D plan. A brief skippable arrival runs once per session. The scene is clearly labelled as a concept.
- Use responsive grid/list discovery, URL-based filters, keyboard photo controls, skeleton states, and reduced-motion-aware interactions.

**This is a working discovery and enquiry release, not a production housing marketplace.** No booking, payment, independent verification, verified-tenant reviews, AI matching, or real property inventory is claimed. Those require additional product and operational work. [See the release boundaries and next milestones](docs/ROADMAP.md).

## Run locally

Use Node **22.24.0** (pinned in `.nvmrc`, CI and deployment) and npm 10+. Node 22.18+ meets the feature minimum and passed the earlier baseline checks. No database service, cloud account, or secret key is required locally.

```bash
git clone https://github.com/samiksha-jangid27/StayYaar.git
cd StayYaar
npm ci
npm run db:seed
npm run dev
```

Open **http://localhost:3000**. The API runs at **http://localhost:4000/api**. The development database is `api/data/stayyaar.sqlite` and is ignored by Git. Seeding is explicit, idempotent, and disabled when `NODE_ENV=production`.

If your macOS environment cannot create native file watchers, use `npm run dev:poll`. Production preview is also available with `npm run build` followed by `npm run preview`.

### Mobile application

```bash
# Keep the API running. In another terminal:
npm run dev:mobile
```

Use the Expo CLI’s `i` / `a` options with an installed simulator or emulator, or open with a compatible Expo Go installation. This project uses **Expo SDK 58**; the client must support that SDK. A signed development build is another option; see [mobile setup](docs/DEVELOPMENT.md#mobile-on-a-physical-phone).

For a **physical phone**, copy `mobile/.env.example` to `mobile/.env` and replace `localhost` with your computer’s LAN address. Both devices must reach the API on the same network. Restart Expo after changing environment variables. Use HTTPS for any API outside a trusted local development network.

`npm run build:mobile` exports iOS and Android Hermes bundles and a web build to `mobile/dist`. **These exports are not signed `.ipa` or `.apk` binaries.** Device testing and store distribution require platform tooling and signing.

### Demo accounts

| Account | Email                 | Password            |
| ------- | --------------------- | ------------------- |
| Guest   | `guest@stayyaar.demo` | `StayYaarDemo!2026` |
| Owner   | `owner@stayyaar.demo` | `StayYaarDemo!2026` |

Six illustrative stays are seeded across Bengaluru, Delhi, Jaipur, and Pune. Photos do not represent actual available properties. Do not put personal information in demo enquiries, and never deploy the seeded database as real inventory.

Native sign-in, saved stays, session restoration, expiry recovery, offline sign-out, and location search have also been checked in **Expo Go on an iOS 18.6 simulator**. See the [native validation record](docs/VALIDATION.md#native-ios-walkthrough). Physical devices and standalone signed builds remain separate checks.

## Repository map

```text
web/                 Next.js App Router website
mobile/              Expo / React Native app for iOS and Android
api/                 Express API, SQL schema, seed and integration tests
packages/domain/     Shared Zod validation and cost calculations
packages/client/     Shared HTTP client, cookie and bearer session contracts
docs/                Architecture, API, setup, validation and roadmap
scripts/             Development and smoke-check utilities
```

Read [architecture](docs/ARCHITECTURE.md) for the tradeoffs and access model, [API reference](docs/API.md) for endpoint contracts, and [development](docs/DEVELOPMENT.md) for environments and commands.

## Validation

```bash
npm run check          # lint, automated tests, Next production build, all Expo exports
npm run format:check   # formatting
npm run smoke          # checks a running API and website
npm audit              # dependency advisory check
```

The test suite covers pricing boundaries, calendar dates, login/logout and expiry, ownership, private favourites and enquiries, state transitions, auth throttling, durable SQLite storage, and shared-client contracts. CI runs the checks on pull requests and pushes.

[Recorded validation](docs/VALIDATION.md) distinguishes executed checks from device and deployment work still needed. There are no fabricated performance, user-count, uptime, or model-accuracy claims.

## Backup and recovery

Use `npm run db:backup -- backups/snapshot.sqlite` and restore into a new file with `npm run db:restore -- backups/snapshot.sqlite api/data/recovered.sqlite`. Existing files are never overwritten, and restored sessions are revoked. Follow the [recovery runbook](docs/DATABASE_RECOVERY.md) before switching databases.

## Learning the project

Walk one feature from screen to API to SQL and back before adding another. [The project tour](docs/PROJECT_TOUR.md) explains the decisions and suggests exercises to help you discuss the implementation with confidence in interviews.

## Visual assets

The Open Door hero is an AI-generated concept image made for this project. Demo interiors are loaded from Unsplash image URLs recorded in `api/src/seed.js`; they are illustrative, not property evidence. The brand icon is SVG. Web typography uses Bricolage Grotesque, Instrument Serif, and DM Sans through Next Font. Native screens currently use platform fonts.
