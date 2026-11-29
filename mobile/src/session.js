import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { createClient } from '@stayyaar/client';
let token = null;
const native = Platform.OS !== 'web';
export const api = createClient({
  baseUrl: process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api',
  sessionMode: native ? 'bearer' : 'cookie',
  getToken: () => token,
});
export async function restoreSession() {
  if (native) token = await SecureStore.getItemAsync('stayyaar-session');
}
export async function saveSession(value) {
  token = value || null;
  if (native) {
    if (token) await SecureStore.setItemAsync('stayyaar-session', token);
    else await SecureStore.deleteItemAsync('stayyaar-session');
  }
}
