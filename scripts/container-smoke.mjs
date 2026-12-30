// Runs only against disposable Compose services in CI. Never seed a real deployment.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const api = 'http://api:4000/api';
const web = 'http://web:3000';
const send = (url, options = {}) => fetch(url, { ...options, signal: AbortSignal.timeout(10000) });
assert.equal((await send(`${api}/health`)).status, 200);
const page = await send(web);
assert.equal(page.status, 200);
assert.match(await page.text(), /Find your/);
assert.equal((await send(`${web}/api/health`)).status, 200);

const filter = `q=${randomUUID()}`;
assert.equal((await send(`${api}/listings?${filter}`)).headers.get('x-cache'), 'MISS');
assert.equal((await send(`${api}/listings?${filter}`)).headers.get('x-cache'), 'HIT');
const account = await send(`${web}/api/auth/register`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: 'https://stayyaar.test' },
  body: JSON.stringify({
    name: 'Disposable CI Seeker',
    email: `ci-${randomUUID()}@example.com`,
    password: randomUUID(),
    role: 'seeker',
  }),
});
assert.equal(account.status, 201);
const cookie = account.headers.get('set-cookie');
assert.match(cookie, /HttpOnly/i);
assert.match(cookie, /Secure/i);
assert.match(cookie, /SameSite=Lax/i);
const headers = { Cookie: cookie.split(';')[0] };
assert.equal((await send(`${web}/api/auth/me`, { headers })).status, 200);
assert.equal((await send(`${api}/owner/listings`, { headers })).status, 403);
assert.equal((await send('http://api:4000/internal/metrics')).status, 404);
console.log('Container smoke passed: website, API proxy, Redis cache, secure sessions and RBAC.');
