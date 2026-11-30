export class ApiError extends Error {
  constructor(message, status, fields = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
  }
}

export function createClient({
  baseUrl = '/api',
  getToken = () => null,
  getSessionVersion = () => 0,
  onUnauthorized = () => {},
  sessionMode = 'cookie',
  fetcher = globalThis.fetch,
  timeoutMs = 15000,
} = {}) {
  async function request(path, { method = 'GET', body, signal } = {}) {
    const version = getSessionVersion();
    const token = await getToken();
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (signal?.aborted) abort();
    else signal?.addEventListener('abort', abort, { once: true });
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    try {
      const response = await fetcher(`${baseUrl}${path}`, {
        method,
        credentials: sessionMode === 'bearer' ? 'omit' : 'include',
        signal: controller.signal,
        headers: {
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          ...(sessionMode === 'bearer' ? { 'X-Session-Mode': 'bearer' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const data = await response.json().catch(() => ({}));
      if (timedOut) throw new ApiError('The connection timed out. Please try again.', 408);
      if (
        response.status === 401 &&
        !['/auth/login', '/auth/register', '/auth/logout'].includes(path)
      )
        await onUnauthorized(version);
      if (!response.ok)
        throw new ApiError(
          data.error || 'Request failed. Please try again.',
          response.status,
          data.fields,
        );
      return data;
    } catch (error) {
      if (timedOut) throw new ApiError('The connection timed out. Please try again.', 408);
      if (error instanceof TypeError || error.name === 'NetworkError')
        throw new ApiError(
          'Could not connect to StayYaar. Check your connection and try again.',
          0,
        );
      throw error;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
    }
  }
  return {
    request,
    listings: (filters = {}, signal) =>
      request(
        `/listings?${new URLSearchParams(Object.entries(filters).filter(([, v]) => v !== '' && v != null))}`,
        { signal },
      ),
    listing: (id) => request(`/listings/${encodeURIComponent(id)}`),
    me: () => request('/auth/me'),
    login: (values) => request('/auth/login', { method: 'POST', body: values }),
    register: (values) => request('/auth/register', { method: 'POST', body: values }),
    logout: () => request('/auth/logout', { method: 'POST' }),
    favorites: () => request('/favorites'),
    favorite: (id, saved) =>
      request(`/favorites/${encodeURIComponent(id)}`, { method: saved ? 'PUT' : 'DELETE' }),
    inquire: (id, values) =>
      request(`/listings/${encodeURIComponent(id)}/inquiries`, { method: 'POST', body: values }),
    inquiries: () => request('/inquiries'),
    updateInquiry: (id, status) =>
      request(`/inquiries/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status } }),
    ownerListings: () => request('/owner/listings'),
    saveListing: (values, id) =>
      request(id ? `/owner/listings/${encodeURIComponent(id)}` : '/owner/listings', {
        method: id ? 'PUT' : 'POST',
        body: values,
      }),
  };
}

export { createSessionController } from './session.js';
