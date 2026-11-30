import { createClient, createSessionController } from '@stayyaar/client';
export const session = createSessionController();
export const api = createClient({
  getSessionVersion: session.getVersion,
  onUnauthorized: session.expire,
});
