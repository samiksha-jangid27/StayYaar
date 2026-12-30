import { createHash } from 'node:crypto';

export function createSearchCache(redis, { timeout = 200, cooldown = 10000 } = {}) {
  let retryAfter = 0;
  async function attempt(operation) {
    if (!redis || Date.now() < retryAfter) return null;
    let timer;
    try {
      return await Promise.race([
        operation(),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Cache deadline')), timeout);
        }),
      ]);
    } catch {
      retryAfter = Date.now() + cooldown;
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
  return {
    async read(filters, revision) {
      const key = `stayyaar:search:${revision}:${createHash('sha256').update(JSON.stringify(filters)).digest('hex')}`;
      const value = await attempt(() => redis.get(key));
      if (!value) return null;
      try {
        return JSON.parse(value);
      } catch {
        return null;
      }
    },
    async write(filters, revision, value) {
      const key = `stayyaar:search:${revision}:${createHash('sha256').update(JSON.stringify(filters)).digest('hex')}`;
      await attempt(() => redis.set(key, JSON.stringify(value), { EX: 30 }));
    },
  };
}
