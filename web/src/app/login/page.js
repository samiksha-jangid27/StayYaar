'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useStay } from '@/components/providers';
export default function Login() {
  const [mode, setMode] = useState('login'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [role, setRole] = useState('seeker');
  const { signedIn } = useStay(),
    router = useRouter();
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const { user } = await (mode === 'login' ? api.login(data) : api.register(data));
      await signedIn(user);
      const next = new URLSearchParams(window.location.search).get('next');
      router.push(
        next && next.startsWith('/') && !next.startsWith('//')
          ? next
          : user.role === 'owner'
            ? '/dashboard'
            : '/saved',
      );
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  function demo(role) {
    setMode('login');
    setEmail(`${role}@stayyaar.demo`);
    setPassword('StayYaarDemo!2026');
    setError('');
  }
  return (
    <main id="main" className="container">
      <div className="auth-layout">
        <section className="auth-story">
          <p className="eyebrow">A NEW CHAPTER STARTS HERE</p>
          <h1>
            Come on in.
            <br />
            <em>There’s room for you.</em>
          </h1>
          <p>
            Keep your favourites close, meet the practical details, and start a conversation about
            your next home.
          </p>
        </section>
        <section className="auth-card">
          <div className="tab-buttons" role="tablist" aria-label="Account access">
            <button
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Sign in
            </button>
            <button
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError('');
              }}
            >
              Create account
            </button>
          </div>
          <h2>{mode === 'login' ? 'Good to see you.' : 'Make yourself at home.'}</h2>
          <p className="muted">
            {mode === 'login' ? 'Your shortlist is waiting.' : 'A few details, and you’re in.'}
          </p>
          <form className="form-stack" onSubmit={submit}>
            {mode === 'register' && (
              <label className="field">
                Your name
                <input name="name" autoComplete="name" required minLength={2} maxLength={80} />
              </label>
            )}
            <label className="field">
              Email
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="field">
              Password
              <input
                name="password"
                type="password"
                required
                minLength={mode === 'register' ? 12 : 1}
                maxLength={128}
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {mode === 'register' && (
                <small>At least 12 characters. A memorable passphrase works well.</small>
              )}
            </label>
            {mode === 'register' && (
              <label className="field">
                I’m here to
                <select name="role" value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="seeker">Find a stay</option>
                  <option value="owner">List my property</option>
                </select>
              </label>
            )}
            {mode === 'register' && role === 'owner' && (
              <label className="field">
                Host invitation code
                <input
                  name="invitationToken"
                  pattern="[a-f0-9]{64}"
                  maxLength={64}
                  autoComplete="off"
                />
                <small>
                  Host accounts need an invitation for the live pilot. You can also open the
                  invitation email link.
                </small>
              </label>
            )}
            {mode === 'login' && (
              <Link href="/forgot-password" className="text-link">
                Forgot your password?
              </Link>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="button" disabled={busy}>
              {busy ? 'Opening the door…' : mode === 'login' ? 'Sign in' : 'Create my account'}
            </button>
            <p className="fine-print">
              We store your account details and saved stays. Your name and email are shared with an
              owner only when you send them an enquiry. Manage verification and account closure in
              My account. Read our{' '}
              <Link className="text-link" href="/privacy">
                data use information
              </Link>
              .
            </p>
          </form>
          <div className="demo-box">
            <strong>Just exploring the project?</strong>
            <p>
              Demo accounts share public sample data. Do not enter personal information in a demo
              enquiry.
            </p>
            <button type="button" onClick={() => demo('guest')}>
              Fill guest demo
            </button>
            <button type="button" onClick={() => demo('owner')}>
              Fill owner demo
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
