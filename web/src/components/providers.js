'use client';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  useRef,
} from 'react';
import { useRouter } from 'next/navigation';
import { api, session } from '@/lib/api';
const Context = createContext(null);
const subscribe = (callback) => {
  window.addEventListener('stayyaar:compare', callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener('stayyaar:compare', callback);
    window.removeEventListener('storage', callback);
  };
};
const snapshot = () => {
  try {
    return localStorage.getItem('stayyaar:compare') || '[]';
  } catch {
    return '[]';
  }
};
export function Providers({ children }) {
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(true),
    [favorites, setFavorites] = useState([]),
    [notice, setNotice] = useState('');
  const router = useRouter();
  const account = useRef(null);
  const pendingFavorites = useRef(new Set());
  const rawCompare = useSyncExternalStore(subscribe, snapshot, () => '[]');
  let compare = [];
  try {
    const parsed = JSON.parse(rawCompare);
    if (Array.isArray(parsed)) compare = parsed.filter((v) => typeof v === 'string').slice(0, 3);
  } catch {}
  useEffect(
    () =>
      session.subscribe(() => {
        const wasSignedIn = Boolean(account.current);
        account.current = null;
        setUser(null);
        setFavorites([]);
        if (wasSignedIn) {
          setNotice('Your session has expired. Please sign in again.');
          router.replace(
            `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`,
          );
        }
      }),
    [router],
  );
  useEffect(() => {
    let active = true;
    const version = session.getVersion();
    api
      .me()
      .then(async ({ user }) => {
        if (active && version === session.getVersion()) {
          account.current = user;
          setUser(user);
        }
        const saved = await api.favorites();
        if (active && version === session.getVersion()) setFavorites(saved.listings);
      })
      .catch((error) => {
        if (active && error.status !== 401)
          setNotice('The server is unavailable. Please try again shortly.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  async function signedIn(user) {
    await session.renew();
    const version = session.getVersion();
    account.current = user;
    setUser(user);
    setFavorites([]);
    try {
      const result = await api.favorites();
      if (version === session.getVersion()) setFavorites(result.listings);
    } catch (error) {
      if (version === session.getVersion() && error.status !== 401)
        setNotice('You are signed in, but your saved stays could not load. Please refresh.');
    }
  }
  async function refreshAccount() {
    const version = session.getVersion();
    const { user } = await api.me();
    if (version === session.getVersion()) {
      account.current = user;
      setUser(user);
    }
    return user;
  }
  async function clearLocalSession() {
    await session.renew();
    account.current = null;
    setUser(null);
    setFavorites([]);
  }
  async function logout() {
    try {
      await api.logout();
      await session.renew();
      account.current = null;
      setUser(null);
      setFavorites([]);
      router.push('/');
    } catch (error) {
      setNotice(error.message);
    }
  }
  async function toggleFavorite(listing) {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    if (pendingFavorites.current.has(listing.id)) return;
    pendingFavorites.current.add(listing.id);
    const saved = favorites.some((l) => l.id === listing.id);
    const version = session.getVersion();
    const update = (save) =>
      setFavorites((previous) =>
        save
          ? [listing, ...previous.filter((l) => l.id !== listing.id)]
          : previous.filter((l) => l.id !== listing.id),
      );
    update(!saved);
    try {
      await api.favorite(listing.id, !saved);
      if (version === session.getVersion())
        setNotice(saved ? 'Removed from saved stays.' : 'Stay saved.');
    } catch (error) {
      if (version === session.getVersion()) {
        update(saved);
        setNotice(error.message);
      }
    } finally {
      pendingFavorites.current.delete(listing.id);
    }
  }

  function toggleCompare(id) {
    if (!compare.includes(id) && compare.length >= 3) {
      setNotice('Compare up to three stays. Remove one to add another.');
      return;
    }
    try {
      localStorage.setItem(
        'stayyaar:compare',
        JSON.stringify(compare.includes(id) ? compare.filter((v) => v !== id) : [...compare, id]),
      );
      window.dispatchEvent(new Event('stayyaar:compare'));
    } catch {
      setNotice('Your browser could not save the comparison.');
    }
  }
  return (
    <Context.Provider
      value={{
        user,
        loading,
        favorites,
        compare,
        toggleFavorite,
        toggleCompare,
        signedIn,
        refreshAccount,
        clearLocalSession,
        logout,
        notify: setNotice,
      }}
    >
      {children}
      {notice && (
        <div className="toast" role="status">
          {notice}
          <button aria-label="Dismiss message" onClick={() => setNotice('')}>
            ×
          </button>
        </div>
      )}
    </Context.Provider>
  );
}
export const useStay = () => useContext(Context);
