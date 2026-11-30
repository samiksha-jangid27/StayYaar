import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { createClient, createSessionController } from '@stayyaar/client';
const native = Platform.OS !== 'web';
export const session = createSessionController({
  storage: native
    ? {
        read: () => SecureStore.getItemAsync('stayyaar-session'),
        write: (value) =>
          value
            ? SecureStore.setItemAsync('stayyaar-session', value)
            : SecureStore.deleteItemAsync('stayyaar-session'),
      }
    : undefined,
});
export const api = createClient({
  baseUrl: process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api',
  sessionMode: native ? 'bearer' : 'cookie',
  getToken: session.getToken,
  getSessionVersion: session.getVersion,
  onUnauthorized: session.expire,
});
export const restoreSession = session.restore;
export const saveSession = session.renew;
