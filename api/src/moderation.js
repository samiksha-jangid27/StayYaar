import { publicListing } from './database.js';

export const moderationColumns = 'l.*, m.state AS review_state, m.reason AS review_reason';
export const moderationJoin = 'LEFT JOIN listing_moderation m ON m.listing_id=l.id';
export const ownerListing = (row) =>
  row
    ? {
        ...publicListing(row),
        review: row.review_state
          ? { state: row.review_state, reason: row.review_reason || '' }
          : null,
      }
    : null;
export async function updateReview(db, id, requestedStatus, required) {
  if (required && requestedStatus === 'published')
    await db
      .prepare(
        "INSERT INTO listing_moderation (listing_id,state,requested_at) VALUES (?,'pending',?) ON CONFLICT(listing_id) DO UPDATE SET state='pending',reason='',requested_at=excluded.requested_at,reviewed_at=NULL,reviewed_by=NULL",
      )
      .run(id, Date.now());
  else
    await db
      .prepare(
        "UPDATE listing_moderation SET state='withdrawn',reason='',reviewed_at=NULL,reviewed_by=NULL WHERE listing_id=?",
      )
      .run(id);
}
