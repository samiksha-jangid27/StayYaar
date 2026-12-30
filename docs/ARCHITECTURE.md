# Architecture and decisions

## System

```mermaid
flowchart LR
    W[Next.js website] -->|Same-origin /api proxy; HttpOnly cookie| A[Express REST API]
    M[Expo native app] -->|HTTPS; bearer session| A
    A --> DB[(PostgreSQL hosted / SQLite local)]
    A --> R[Redis cache and shared rate limits]
    D[Shared domain validation and pricing] -.-> W
    D -.-> M
    D -.-> A
    C[Shared HTTP client] -.-> W
    C -.-> M
```

The backend owns authentication, authorization, validation, query results, and persistence. Neither client accesses the database. Client validation improves feedback; server validation remains authoritative.

### Why these choices?

| Decision                  | Reason                                                                                                                     | Tradeoff / revisit trigger                                                                      |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| JavaScript npm workspaces | Matches the learning preference, one install, shared contracts without publishing packages                                 | Runtime validation and integration tests are particularly important without static types        |
| Next.js App Router        | Reuses the existing repository, server-rendered shell and metadata, clear URL-based discovery                              | Interactive inventory loads client-side; listing metadata and SEO can improve later             |
| Expo / React Native       | Native views and platform storage with shared business rules                                                               | Native SDK compatibility, signing and device QA remain separate responsibilities                |
| Express REST service      | Both clients have the same independently testable backend                                                                  | More deployment setup than embedding everything in Next routes                                  |
| SQLite with WAL           | Real durable relational storage, constraints and transactions without local service setup                                  | One writable persistent host; not an ephemeral serverless filesystem or a multi-region database |
| Hosted PostgreSQL         | Durable storage on Free providers whose API filesystems are ephemeral; sessions and transactions work across API instances | Pool limits, network deadlines, provider quotas and schema migrations must be managed           |
| Opaque sessions           | Explicit revocation and no long-lived stateless token claim                                                                | One indexed database read per authenticated request                                             |
| HTTPS photo URLs          | A working owner workflow without object-storage credentials                                                                | No upload, transformation, image moderation, or guarantees about external availability          |

## Data model

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : authenticates
    USERS ||--o{ LISTINGS : owns
    USERS ||--o{ FAVORITES : saves
    LISTINGS ||--o{ FAVORITES : appears_in
    USERS ||--o{ INQUIRIES : sends
    LISTINGS ||--o{ INQUIRIES : receives
```

`api/src/schema.sql` creates the initial schema idempotently. Core searchable fields are relational and indexed; secondary property details are validated JSON. Foreign keys, composite favourite keys, and a partial unique index on pending enquiries enforce invariants independently of the UI.

`PRAGMA user_version=1` identifies the initial schema. A versioned migration runner must be introduced before changing a deployed schema; the current bootstrap is not a general migration framework.

`api/src/postgres.sql` supplies the hosted schema, with JSONB details and the same relational constraints. Startup schema creation is protected by a transaction-level advisory lock. Queries bind user values; read-only search transactions use repeatable-read snapshots. Enquiry creation serialises retries per user inside PostgreSQL, and resolution updates require the current status to remain pending. Independent API instances share persisted sessions without sticky routing.

The HTTP layer awaits storage. The local SQLite adapter serialises operations around awaited transactions so unrelated requests cannot observe uncommitted changes. The import command copies a validated snapshot into an empty PostgreSQL destination in one transaction and omits sessions/idempotency records. Keep the source snapshot until verification is complete.

## Costs

All figures are integer INR amounts per month. `known monthly total = rent + maintenance`. `known move-in amount = first known month + deposit + one-time fees`. Unknown or metered utilities are never represented as a zero charge. The UI labels the sum as **known**, rather than promising a final all-inclusive bill. Blank or null monetary fields are rejected; zero must be supplied explicitly.

Bedroom occupancy includes the incoming resident; household size includes everyone in the home. Neither count identifies residents or implies compatible lifestyles. Free-text household notes are owner-provided and must not contain private resident data.

## Authentication and authorization

- New passwords use Argon2id (64 MiB, three iterations, one lane). Legacy scrypt hashes remain verifiable and are upgraded on successful login.
- Session tokens use 32 random bytes; only SHA-256 token hashes are stored. Sessions expire after seven days and logout revokes the current token.
- Browser sessions are HttpOnly, SameSite=Lax cookies scoped to `/api`, Secure in production. The Next rewrite keeps browser API traffic on the web origin.
- Native sessions use bearer headers; the token persists in Expo SecureStore. The Expo web preview uses browser cookies instead of storing a bearer token in local storage.
- Mutation requests reject foreign `Origin` headers. CORS permits only configured web origins. Native requests can omit Origin; authorization is still mandatory.
- Rate limits cover all API traffic and separately bound authentication attempts. Production uses a shared Redis store; local development can use the in-memory store. A SQLite deployment remains limited to one API writer. Limiter-store failures reject requests; only the public-search cache has a SQL fallback circuit breaker.
- Every owner write includes ownership checks. Unrelated users cannot inspect another person’s enquiries or favourites. The owner receives the sender’s name/email only after an explicit enquiry.
- Owner is a self-selected account role, **not an identity-verification result**. No endpoint grants verified status.

The implementation does not yet include email verification, password reset, account deletion, a moderation console, a content-report workflow, or automated PII detection in owner free text. These are launch prerequisites, not hidden capabilities.

## Client session recovery

The shared client captures a session revision when each request begins. A protected 401 invalidates that revision, clears private client state, and prompts sign-in. Login failures do not invalidate an existing session. A response from an older revision cannot erase a newer login. Native SecureStore writes are ordered so a queued expiry cleanup cannot overwrite a fresh token.

Native sign-out clears local credentials even if the API is unreachable, while explicitly stating that server revocation is unconfirmed. Browser sign-out waits for the server because JavaScript cannot remove an HttpOnly cookie. Connectivity failures preserve an otherwise valid sign-in; caller cancellation and request deadlines remain distinct.

## Enquiry transitions

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> accepted: listing owner
    pending --> declined: listing owner
    pending --> cancelled: sender
```

Resolved enquiries cannot be changed. A sender can start another enquiry after resolution. One pending enquiry per listing/sender pair prevents duplicate requests. Acceptance means willingness to talk; it does not create a booking or tenancy.

## Query and deployment limits

SQL applies published status, city, room type, known price, text, amenities, availability and stay length before counting and paginating. This is explicit and suitable for the demo inventory; it is **not a claim of search scalability**. Before growing inventory, add query-plan checks and benchmark representative data; substring search is not a scalable full-text index. Consider PostgreSQL/PostGIS when measured needs justify them.

Deploy the API as one long-running Node process with a persistent disk and backups. Deploy Next as a Node service or compatible host with a reachable API origin. Multiple Next instances can share the API; multiple writable SQLite replicas cannot simply be added. Use HTTPS, an explicit origin allowlist, external monitoring, tested backups and a restore drill before a public launch.

## Reference documentation

- [Next.js App Router](https://nextjs.org/docs/app)
- [Expo monorepos](https://docs.expo.dev/guides/monorepos/)
- [Expo SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/)
- [Node SQLite](https://nodejs.org/api/sqlite.html)

## Account security and durable work

Application migrations run transactionally under a startup lock. Separate account-security and staff-membership tables keep public seeker/host roles from granting moderation access. Account-level advisory locks in PostgreSQL (serial transactions in SQLite) order closure, password changes, sensitive writes and moderation decisions. Login rechecks the verified password hash under that lock before issuing a session.

Email verification/reset actions store hashed, expiring tokens; a private queued email temporarily stores the raw token needed for delivery. Browser fragments keep tokens out of request URLs. The queue lives in the same durable database, uses leases and PostgreSQL `SKIP LOCKED`, and acknowledges only the current lease. Retries are bounded; email transport errors retain codes without response bodies. Idle Free deployments discover work at startup/on requests, so sleeping hosts can delay processing.

Account closure hides listings and revokes access in the request transaction, then redacts content in bounded background batches. Private reports, review decisions and staff audit history support operator workflows. They do not replace identity/ownership verification, a safety process or legal review. See [the operating guide](ACCOUNTS_AND_MODERATION.md) for email setup, staff bootstrap, retry handling and the version-2 rollback boundary.
