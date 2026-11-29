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
  sessionMode = 'cookie',
  fetcher = globalThis.fetch,
} = {}) {
  async function request(path, { method = 'GET', body, signal } = {}) {
    const token = await getToken();
    const controller = signal ? null : new AbortController();
    const timer = controller ? setTimeout(() => controller.abort(), 15000) : null;
    try {
      const response = await fetcher(`${baseUrl}${path}`, {
        method,
        credentials: 'include',
        signal: signal || controller.signal,
        headers: {
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          ...(sessionMode === 'bearer' ? { 'X-Session-Mode': 'bearer' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new ApiError(
          data.error || 'Request failed. Please try again.',
          response.status,
          data.fields,
        );
      return data;
    } finally {
      if (timer) clearTimeout(timer);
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
