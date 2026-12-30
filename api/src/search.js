import { publicListing } from './database.js';

function searchQuery(filters, dialect = 'sqlite') {
  const clauses = ["status = 'published'"],
    values = [];
  const add = (sql, value) => {
    clauses.push(sql);
    values.push(value);
  };
  if (filters.city) add('lower(city) = lower(?)', filters.city);
  if (filters.type) add('type = ?', filters.type);
  if (filters.maxRent) add('monthly_total <= ?', filters.maxRent);
  if (filters.q)
    add(
      dialect === 'postgres'
        ? "strpos(lower((details->>'title') || ' ' || city || ' ' || (details->>'locality')), lower(?)) > 0"
        : "instr(lower(json_extract(details,'$.title') || ' ' || city || ' ' || json_extract(details,'$.locality')), lower(?)) > 0",
      filters.q,
    );
  if (filters.moveIn)
    add(
      dialect === 'postgres'
        ? "details->>'availableFrom' <= ?"
        : "json_extract(details,'$.availableFrom') <= ?",
      filters.moveIn,
    );
  if (filters.months)
    add(
      dialect === 'postgres'
        ? "(details->>'minStayMonths')::integer <= ?"
        : "json_extract(details,'$.minStayMonths') <= ?",
      filters.months,
    );
  for (const amenity of filters.amenities)
    add(
      dialect === 'postgres'
        ? "EXISTS (SELECT 1 FROM jsonb_array_elements_text(listings.details->'amenities') AS amenity(value) WHERE value = ?)"
        : "EXISTS (SELECT 1 FROM json_each(json_extract(listings.details,'$.amenities')) WHERE value = ?)",
      amenity,
    );
  const where = clauses.join(' AND ');
  const order =
    filters.sort === 'price-asc'
      ? 'monthly_total ASC, id ASC'
      : filters.sort === 'price-desc'
        ? 'monthly_total DESC, id ASC'
        : 'created_at DESC, id ASC';
  return { where, order, values };
}

export function searchListings(db, filters) {
  const { where, order, values } = searchQuery(filters);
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

export async function searchListingsAsync(db, filters) {
  const { where, order, values } = searchQuery(filters, db.dialect);
  return db.transaction(
    async () => {
      const total = Number(
        (await db.prepare(`SELECT count(*) AS count FROM listings WHERE ${where}`).get(...values))
          .count,
      );
      const rows = await db
        .prepare(`SELECT * FROM listings WHERE ${where} ORDER BY ${order} LIMIT ? OFFSET ?`)
        .all(...values, filters.limit, (filters.page - 1) * filters.limit);
      return {
        listings: rows.map(publicListing),
        total,
        page: filters.page,
        pages: Math.ceil(total / filters.limit),
      };
    },
    { readOnly: true },
  );
}
