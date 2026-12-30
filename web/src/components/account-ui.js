'use client';
import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';

// A fragment stays in the browser: it is not included in HTTP URLs or access logs.
const subscribe = (callback) => {
  window.addEventListener('hashchange', callback);
  window.addEventListener('popstate', callback);
  return () => {
    window.removeEventListener('hashchange', callback);
    window.removeEventListener('popstate', callback);
  };
};
export function useActionToken() {
  const hash = useSyncExternalStore(
    subscribe,
    () => `ready:${window.location.hash}`,
    () => '',
  );
  const value = new URLSearchParams(hash.slice(6).replace(/^#/, '')).get('token') || '';
  return { ready: Boolean(hash), token: /^[a-f0-9]{64}$/.test(value) ? value : '' };
}
export function forgetActionToken() {
  window.history.replaceState(window.history.state, '', window.location.pathname);
  window.dispatchEvent(new Event('hashchange'));
}
export function AccountShell({ eyebrow = 'YOUR OWN LITTLE CORNER', title, description, children }) {
  return (
    <main id="main" className="container content-page account-page">
      <div className="page-header">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </main>
  );
}
export function ActionForm({
  children,
  run,
  label = 'Save changes',
  success = 'Changes saved.',
  once = false,
  danger = false,
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [done, setDone] = useState(false),
    [message, setMessage] = useState('');
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    setDone(false);
    try {
      const result = await run(values);
      setMessage(typeof result === 'string' ? result : success);
      setDone(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="form-stack" onSubmit={submit} aria-busy={busy}>
      {!(once && done) && (
        <>
          {children}
          <button className={`button${danger ? ' danger-button' : ''}`} disabled={busy}>
            {busy ? 'Please wait…' : label}
          </button>
        </>
      )}
      <div aria-live="polite">
        {done && (
          <p className="success" role="status">
            {message}
          </p>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
export function InvalidActionLink() {
  return (
    <div className="empty-state">
      <h2>This link needs another look.</h2>
      <p>Open the complete link from your email. If it has expired, request a new one.</p>
      <div className="inline-actions">
        <Link className="text-link" href="/account">
          My account
        </Link>
        <Link className="text-link" href="/forgot-password">
          Request password reset
        </Link>
      </div>
    </div>
  );
}
