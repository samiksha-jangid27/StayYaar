import { publicListing } from './database.js';

export function searchListings(db, filters) {
  const clauses = ["status = 'published'"],
    values = [];
  const add = (sql, value) => {
    clauses.push(sql);
    values.push(value);
  };
  if (filters.city) add('city = ? COLLATE NOCASE', filters.city);
  if (filters.type) add('type = ?', filters.type);
  if (filters.maxRent) add('monthly_total <= ?', filters.maxRent);
  if (filters.q)
    add(
      "instr(lower(json_extract(details,'$.title') || ' ' || city || ' ' || json_extract(details,'$.locality')), lower(?)) > 0",
      filters.q,
    );
  if (filters.moveIn) add("json_extract(details,'$.availableFrom') <= ?", filters.moveIn);
  if (filters.months) add("json_extract(details,'$.minStayMonths') <= ?", filters.months);
  for (const amenity of filters.amenities)
    add(
      "EXISTS (SELECT 1 FROM json_each(json_extract(listings.details,'$.amenities')) WHERE value = ?)",
      amenity,
    );
  const where = clauses.join(' AND ');
  const order =
    filters.sort === 'price-asc'
      ? 'monthly_total ASC, id ASC'
      : filters.sort === 'price-desc'
        ? 'monthly_total DESC, id ASC'
        : 'created_at DESC, id ASC';
  // One snapshot keeps the count and page consistent during concurrent writes.
  db.exec('BEGIN');
  try {
    const total = db
      .prepare(`SELECT count(*) AS count FROM listings WHERE ${where}`)
      .get(...values).count;
    const listings = db
      .prepare(`SELECT * FROM listings WHERE ${where} ORDER BY ${order} LIMIT ? OFFSET ?`)
      .all(...values, filters.limit, (filters.page - 1) * filters.limit)
      .map(publicListing);
    return { listings, total, page: filters.page, pages: Math.ceil(total / filters.limit) };
  } finally {
    db.exec('COMMIT');
  }
}
