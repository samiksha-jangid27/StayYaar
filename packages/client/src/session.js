// Session revisions prevent a late response from signing out a newer login.
export function createSessionController({ storage } = {}) {
  let token = null,
    version = 0,
    writes = Promise.resolve();
  const listeners = new Set();
  const emit = (reason, hadToken) =>
    listeners.forEach((listener) => listener({ reason, hadToken }));
  function persist(value) {
    if (!storage) return Promise.resolve();
    const operation = writes.catch(() => {}).then(() => storage.write(value));
    writes = operation;
    return operation;
  }
  return {
    getToken: () => token,
    getVersion: () => version,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async restore() {
      const previous = version;
      const restored = storage ? await storage.read() : null;
      if (previous === version) {
        token = restored;
        version++;
      }
    },
    async renew(value = null) {
      token = value;
      const current = ++version;
      try {
        await persist(value);
      } catch (error) {
        if (current === version) {
          token = null;
          version++;
          emit('storage-error', Boolean(value));
        }
        throw error;
      }
    },
    async expire(expectedVersion) {
      if (expectedVersion !== version) return false;
      const hadToken = Boolean(token);
      token = null;
      const expiredVersion = ++version;
      emit('expired', hadToken);
      try {
        await persist(null);
      } catch {
        if (version === expiredVersion) emit('storage-error', hadToken);
      }
      return true;
    },
  };
}
