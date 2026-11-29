"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
const Context = createContext(null);
const subscribe = (callback) => {
  window.addEventListener("stayyaar:compare", callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener("stayyaar:compare", callback);
    window.removeEventListener("storage", callback);
  };
};
const snapshot = () => {
  try {
    return localStorage.getItem("stayyaar:compare") || "[]";
  } catch {
    return "[]";
  }
};
export function Providers({ children }) {
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(true),
    [favorites, setFavorites] = useState([]),
    [notice, setNotice] = useState("");
  const router = useRouter();
  const rawCompare = useSyncExternalStore(subscribe, snapshot, () => "[]");
  let compare = [];
  try {
    const parsed = JSON.parse(rawCompare);
    if (Array.isArray(parsed))
      compare = parsed.filter((v) => typeof v === "string").slice(0, 3);
  } catch {}
  useEffect(() => {
    let active = true;
    api
      .me()
      .then(async ({ user }) => {
        const saved = await api.favorites();
        if (active) {
          setUser(user);
          setFavorites(saved.listings);
        }
      })
      .catch((error) => {
        if (active && error.status !== 401)
          setNotice("The server is unavailable. Please try again shortly.");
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
    const timer = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  async function signedIn(user) {
    setUser(user);
    const result = await api.favorites();
    setFavorites(result.listings);
  }
  async function logout() {
    try {
      await api.logout();
      setUser(null);
      setFavorites([]);
      router.push("/");
    } catch (error) {
      setNotice(error.message);
    }
  }
  async function toggleFavorite(listing) {
    if (!user) {
      router.push(
        `/login?next=${encodeURIComponent(window.location.pathname)}`,
      );
      return;
    }
    const saved = favorites.some((l) => l.id === listing.id);
    try {
      await api.favorite(listing.id, !saved);
      setFavorites((previous) =>
        saved
          ? previous.filter((l) => l.id !== listing.id)
          : [listing, ...previous],
      );
      setNotice(
        saved
          ? "Removed from your saved stays."
          : "Stay saved. Find it in your shortlist.",
      );
    } catch (error) {
      setNotice(error.message);
    }
  }
  function toggleCompare(id) {
    if (!compare.includes(id) && compare.length >= 3) {
      setNotice("Compare up to three stays. Remove one to add another.");
      return;
    }
    try {
      localStorage.setItem(
        "stayyaar:compare",
        JSON.stringify(
          compare.includes(id)
            ? compare.filter((v) => v !== id)
            : [...compare, id],
        ),
      );
      window.dispatchEvent(new Event("stayyaar:compare"));
    } catch {
      setNotice("Your browser could not save the comparison.");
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
        logout,
        notify: setNotice,
      }}
    >
      {children}
      {notice && (
        <div className="toast" role="status">
          {notice}
          <button aria-label="Dismiss message" onClick={() => setNotice("")}>
            ×
          </button>
        </div>
      )}
    </Context.Provider>
  );
}
export const useStay = () => useContext(Context);
