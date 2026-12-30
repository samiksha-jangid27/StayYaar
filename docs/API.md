# REST API

Base URL: `http://localhost:4000/api` in development. JSON bodies and JSON responses. Web requests use the Next proxy at `/api`.

## Session transport

Web clients receive an HttpOnly cookie on login/register. Native clients send `X-Session-Mode: bearer` on login/register to receive `{user, token}`, save the token in SecureStore, then use `Authorization: Bearer <token>`. Never put tokens in URLs.

| Method | Path                      | Access            | Behaviour                                                                             |
| ------ | ------------------------- | ----------------- | ------------------------------------------------------------------------------------- |
| GET    | `/health`                 | Public            | Database-backed readiness check                                                       |
| POST   | `/auth/register`          | Public, throttled | `{name,email,password,role}`; role is `seeker` or `owner`; password 12–128 characters |
| POST   | `/auth/login`             | Public, throttled | `{email,password}`; starts a seven-day session                                        |
| GET    | `/auth/me`                | Account           | Current public account fields                                                         |
| POST   | `/auth/logout`            | Any               | Revokes current session and clears browser cookie                                     |
| GET    | `/listings`               | Public            | Published stays, total, page and page count                                           |
| GET    | `/listings/:id`           | Public / owner    | Published detail; draft/archived detail only for its owner                            |
| GET    | `/favorites`              | Account           | Current user’s saved published stays                                                  |
| PUT    | `/favorites/:id`          | Account           | Idempotently save a published stay                                                    |
| DELETE | `/favorites/:id`          | Account           | Idempotently remove a saved stay                                                      |
| POST   | `/listings/:id/inquiries` | Account           | `{message,moveIn}`; 20–2000 chars; valid present/future date after availability       |
| GET    | `/inquiries`              | Account           | Sent and own-property received enquiries only                                         |
| PATCH  | `/inquiries/:id`          | Participant       | `{status}`; owner: accepted/declined; sender: cancelled; pending only                 |
| GET    | `/owner/listings`         | Owner             | All of this owner’s stays, including drafts and archived                              |
| POST   | `/owner/listings`         | Owner             | Validated complete listing; returns 201                                               |
| PUT    | `/owner/listings/:id`     | Owning owner      | Complete replacement of editable listing fields                                       |

## Search

```text
GET /listings?city=Bengaluru&maxRent=15000&type=Private%20room&amenities=Wi-Fi,Kitchen&sort=price-asc&page=1&limit=12
```

Optional filters: `q`, `city`, `type`, `maxRent` (known recurring cost), `moveIn` (`YYYY-MM-DD`), `months` (intended stay length), `amenities` (comma-separated). Sort: `recommended` (recently added, retained name), `newest`, `price-asc`, `price-desc`. Page starts at 1, limit defaults to 12 and is capped at 50. Invalid filters are rejected with 422; they are not silently ignored.

Response: `{listings, total, page, pages}`. `pages` is zero for no results. Date and stay-length filters compare against availability and minimum stay, not a booking calendar. Location search is textual; there is no geocoding or distance calculation yet.

## Enquiry idempotency

`POST /listings/:id/inquiries` accepts an optional `Idempotency-Key` header containing 16–128 letters, digits, underscores or hyphens. Reusing a key with the same validated payload returns the original 201 result for up to 24 hours. Reusing it with different content returns 409. Keys are scoped to the authenticated account, and the enquiry/result record commit together. PostgreSQL serialises concurrent retries across API instances. A unique pending-enquiry constraint also applies when no key is supplied. This endpoint does not process payments.

## Listing fields

The authoritative schema lives in `packages/domain/src/index.js`. Both clients send only these fields:

```json
{
  "title": "A sunny room in a shared home",
  "description": "A furnished private bedroom with a shared kitchen and living area.",
  "city": "Bengaluru",
  "locality": "Indiranagar",
  "type": "Private room",
  "rent": 12000,
  "maintenance": 1000,
  "deposit": 24000,
  "oneTimeFee": 0,
  "utilities": "Metered separately",
  "availableFrom": "2026-12-01",
  "minStayMonths": 3,
  "noticeDays": 30,
  "amenities": ["Wi-Fi", "Kitchen"],
  "photos": ["https://your-photo-host.example/room.jpg"],
  "bedroomOccupants": 1,
  "householdSize": 3,
  "bathrooms": 2,
  "householdNotes": "Three residents share the kitchen, living room and two bathrooms.",
  "houseRules": "Please confirm quiet hours and cleaning responsibilities during a visit.",
  "status": "draft"
}
```

Read-only response fields include `id`, `ownerId`, timestamps, `isDemo`, `verification`, and `householdSource`. Client-provided verification or owner IDs are rejected. No owner contact details, password hashes, or resident identities are exposed by public listing endpoints.

## Errors

```json
{
  "error": "Please check the date",
  "fields": [{ "path": "moveIn", "message": "Enter a valid date" }]
}
```

Usual statuses: 401 unauthenticated, 403 forbidden, 404 missing/inaccessible, 409 duplicate or resolved state, 413 oversized JSON, 422 validation, 429 rate limited, 500 generic internal error. Auth and general rate-limit middleware may return a plain-text 429; the shared client handles non-JSON errors with a generic fallback. Internal exception details are not returned to clients.

## Account access and private moderation

Production defaults require verified inboxes, host invitations and staff approval. Local/demo defaults allow the earlier discovery workflow. Tests explicitly enable production policies without contacting real email providers.

| Method | Route                              | Access / effect                                                                             |
| ------ | ---------------------------------- | ------------------------------------------------------------------------------------------- |
| POST   | `/auth/password-reset/request`     | `{email}`; generic 202 for known/unknown accounts, 503 if delivery unconfigured             |
| POST   | `/auth/password-reset/confirm`     | `{token,password}`; one-use token, changes hash and revokes account sessions                |
| POST   | `/auth/email-verification/request` | Signed in; requests a verification email with resend cooldown                               |
| POST   | `/auth/email-verification/confirm` | `{token}`; one-use inbox confirmation                                                       |
| PATCH  | `/account`                         | Signed in; strict `{name}` only                                                             |
| POST   | `/account/owner-invitation`        | Signed in; `{token}` upgrades the email-bound invitee to host                               |
| POST   | `/account/close`                   | Signed in; `{password}` disables and anonymises account, archives inventory, queues cleanup |
| POST   | `/listings/:id/reports`            | Signed in and verified in production; `{category,message}` creates a private report         |
| GET    | `/admin/overview`                  | Verified staff; review/report/job counts                                                    |
| GET    | `/admin/listings`                  | Verified staff; `state=pending                                                              | published              | archived                                          | rejected`, `page`, `limit` |
| POST   | `/admin/listings/:id/decision`     | Verified staff; `{action:approve                                                            | reject                 | archive,reason}`; reject/archive require a reason |
| GET    | `/admin/reports`                   | Verified staff; `state=open                                                                 | reviewed               | dismissed`, `page`, `limit`                       |
| PATCH  | `/admin/reports/:id`               | Verified staff; `{state:reviewed                                                            | dismissed,resolution}` |
| POST   | `/admin/owner-invitations`         | Verified staff; `{email}` queues a three-day host invitation                                |
| GET    | `/admin/jobs`                      | Verified staff; paginated metadata without token payloads                                   |
| POST   | `/admin/jobs/:id/retry`            | Verified staff; retries only failed account-erasure jobs                                    |
| GET    | `/admin/audit`                     | Verified staff; paginated decision history                                                  |

All routes retain the `/api` prefix. Staff lists default to 20 items, maximum 50. User DTOs include `emailVerified`, `isAdmin` and `requiresEmailVerification`; client display is advisory and the API remains authoritative. Signup cannot supply staff privileges. Owner-only listing responses include private `review` state/reason; public discovery never includes review notes, reporter identity or owner email.

On the live platform, `status=published` in an owner save is a publication **request**: storage remains draft/pending until staff approval. Editing and requesting publication again requires another review. The approval is not property verification and does not change the public “Not verified” label.
