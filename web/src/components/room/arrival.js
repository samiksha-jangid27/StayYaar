'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight } from 'lucide-react';
const subscribeHydration = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;
const key = 'stayyaar-arrival-v2';
// Each replay is a fresh component/store. Browser storage only remembers the
// automatic first visit, so another mounted scene cannot suppress this replay.
function createArrivalStore(replay) {
  let closed = false;
  const listeners = new Set();
  return {
    subscribe(callback) {
      listeners.add(callback);
      const media = window.matchMedia('(prefers-reduced-motion: reduce)');
      media.addEventListener('change', callback);
      return () => {
        listeners.delete(callback);
        media.removeEventListener('change', callback);
      };
    },
    snapshot() {
      if (closed || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
      if (replay) return true;
      try {
        return !sessionStorage.getItem(key);
      } catch {
        return true;
      }
    },
    close() {
      if (document.activeElement?.closest('.arrival')) {
        document.querySelector('[data-replay-intro]')?.focus({ preventScroll: true });
      }
      closed = true;
      try {
        sessionStorage.setItem(key, 'seen');
      } catch {
        /* A blocked store must not block discovery. */
      }
      for (const callback of listeners) callback();
    },
  };
}
export default function Arrival({ ready, replay = false }) {
  const [store] = useState(() => createArrivalStore(replay));
  const hydrated = useSyncExternalStore(subscribeHydration, clientSnapshot, serverSnapshot);
  const open = useSyncExternalStore(store.subscribe, store.snapshot, serverSnapshot);
  useEffect(() => {
    if (!open) return;
    const active = document.activeElement;
    if (active === document.body || active?.hasAttribute('data-replay-intro')) {
      document.querySelector('.arrival button')?.focus({ preventScroll: true });
    }
    const deadline = setTimeout(store.close, 2800);
    const escape = (event) => {
      if (event.key === 'Escape') store.close();
    };
    window.addEventListener('keydown', escape);
    return () => {
      clearTimeout(deadline);
      window.removeEventListener('keydown', escape);
    };
  }, [open, store]);
  useEffect(() => {
    if (!open || !ready) return;
    const timer = setTimeout(store.close, 1400);
    return () => clearTimeout(timer);
  }, [open, ready, store]);
  if (!hydrated) return null;
  return createPortal(
    <div
      className={`arrival ${open ? '' : 'arrival-closed'}`}
      role="region"
      aria-label="Welcome to StayYaar"
      aria-hidden={!open}
    >
      <div className="arrival-top">
        <span>STAYYAAR / A PLACE TO BEGIN</span>
        <button type="button" onClick={store.close} disabled={!open}>
          Skip intro <ArrowUpRight size={16} />
        </button>
      </div>
      <div className="arrival-center">
        <div className="arrival-door" aria-hidden="true">
          <i />
          <span />
        </div>
        <p>
          Make yourself
          <br />
          <em>at home.</em>
        </p>
      </div>
      <div className="arrival-bottom">
        <span>{ready ? 'YOUR SPACE IS READY' : 'SETTING THE SCENE'}</span>
        <span>FIND YOUR STAY, YAAR.</span>
      </div>
    </div>,
    document.body,
  );
}
