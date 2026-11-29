# Learn StayYaar one flow at a time

## Start with a search

Read `web/src/app/explore/search.js`, then `packages/client/src/index.js`, then `GET /api/listings` in `api/src/app.js`. Change one filter, observe the request URL, and explain which predicates execute in SQL versus JavaScript. Use a new test to demonstrate the boundary before improving it.

## Follow a saved stay across clients

The web provider and native app use the same favourites endpoints. The browser supplies an HttpOnly cookie; the native client restores a bearer token from SecureStore. Both resolve to the same user in the API. Explain why a composite primary key makes repeated saves idempotent.

## Explain a cost honestly

Trace `monthlyTotal` and `moveInTotal` from the domain package into both detail screens. Use an example with metered utilities. Explain why “known recurring cost” is different from a final bill, and why an empty amount must not be converted to zero.

## Walk an owner edit

Submit a draft, publish it, and archive it. Read the schema and ownership checks. Demonstrate that changing a listing ID in the request cannot edit someone else’s property. Explain which database constraint, server rule, and UI feedback each protect.

## Walk an enquiry

Send a message as guest, inspect it as owner, accept it, and try cancelling it after acceptance. Explain the state machine, who can see the sender’s contact details, and why acceptance is not a booking.

## Exercises that add evidence

1. Move amenity and availability predicates into SQLite and compare query plans on a generated benchmark dataset. Publish the methodology, not an invented speedup.
2. Add account recovery only after choosing an email provider, token lifetime, and abuse controls; test expired and reused tokens.
3. Add a versioned migration with an upgrade test on a copy of the current database.
4. Install the app on a real phone and record reproducible bugs and fixes.
5. Add one accessibility improvement after a screen-reader walkthrough.

Describe your actual contribution and understanding in interviews. Reading, running, debugging and making your own measured improvements matters more than memorising the README.
