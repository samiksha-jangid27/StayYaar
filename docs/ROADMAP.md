# Release boundaries and next milestones

## Implemented discovery release

Two JavaScript clients share persisted accounts, stays, favourites, and enquiries. Owners can manage listings from either client. All properties are labelled according to their source, without invented verification or review claims.

## Verified since the initial release

Native sign-in, saved stays, SecureStore restoration after restart, expiry recovery, offline local sign-out, and location search have been exercised in Expo Go on iOS 18.6. Shared-client regression coverage includes session races and network failures. Hardware, Android and standalone binaries still need their own checks.

## Before a public pilot

- Test real iOS/Android installations, SecureStore lifecycle, keyboard and screen-reader flows, network loss, and session expiry.
- Deploy staging with HTTPS and persistent storage; test backup/restore and collect real monitoring data.
- Configure and acceptance-test the implemented email verification/recovery, account closure and listing-report/review flows with actual providers. Define who handles reports and cleanup failures.
- Define property and owner verification operationally before introducing any verified badge.
- Add image upload, size/type validation and content moderation rather than relying on external photo URLs.
- Complete legal/privacy notices and an actual owner/tenant data-handling process.

## Build after observing usage

- Geocoding and distance-based search with an accessible map/list alternative.
- Query-plan and capacity tests using a representative inventory. Database-side filtering and hosted PostgreSQL are implemented; PostGIS remains a possible later choice for geographic search.
- Consent-based household preferences and matching. Display only information residents have explicitly chosen to share.
- A verified tenancy/review model with abuse handling; do not seed fake ratings.
- Saved searches and opt-in notifications through a configured provider.

## AI later, with a measurable purpose

Start with natural-language search that turns a request such as “private room in Pune under ₹12,000 with a kitchen” into the same validated filters the normal search uses. Keep a visible filter summary, make it editable, and evaluate extraction against a fixed test set. No fabricated property facts or automatic eligibility decisions.

A later comparison assistant can summarise only listing fields with source references and explicitly state missing data. Measure factual accuracy, latency, cost, and user benefit before presenting it as a feature.

No hiring outcome follows automatically from a repository. The useful interview evidence is the ability to run the app, explain tradeoffs, demonstrate access boundaries, discuss measured limitations, and improve the system from feedback.
