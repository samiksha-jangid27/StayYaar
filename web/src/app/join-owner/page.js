'use client';
import { useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useStay } from '@/components/providers';
import {
  AccountShell,
  ActionForm,
  useActionToken,
  forgetActionToken,
  InvalidActionLink,
} from '@/components/account-ui';
export default function JoinOwner() {
  const { token, ready } = useActionToken(),
    { user, loading, signedIn, refreshAccount } = useStay(),
    [mode, setMode] = useState('existing'),
    [done, setDone] = useState(false);
  return (
    <AccountShell
      title={
        <>
          Open your <em>door.</em>
        </>
      }
      description="Host invitations are valid for three days and belong to the email address they were sent to."
    >
      <section className="account-panel">
        {done || user?.role === 'owner' ? (
          <div className="success">
            Your host account is ready.{' '}
            <Link className="text-link" href="/dashboard">
              Open owner studio
            </Link>
            .
          </div>
        ) : !ready || loading ? (
          <div className="skeleton" aria-label="Opening invitation" />
        ) : !token ? (
          <InvalidActionLink />
        ) : user ? (
          <ActionForm
            label="Accept host invitation"
            run={async () => {
              await api.acceptOwnerInvitation(token);
              await refreshAccount();
              setDone(true);
              forgetActionToken();
            }}
          >
            <p>
              Accept as <strong>{user.email}</strong>. If this is a different inbox, sign out in My
              account and reopen this invitation.
            </p>
          </ActionForm>
        ) : (
          <>
            <div className="tab-buttons">
              <button
                type="button"
                aria-pressed={mode === 'existing'}
                onClick={() => setMode('existing')}
              >
                I have an account
              </button>
              <button type="button" aria-pressed={mode === 'new'} onClick={() => setMode('new')}>
                Create host account
              </button>
            </div>
            <ActionForm
              key={mode}
              label={mode === 'new' ? 'Create host account' : 'Sign in and accept'}
              run={async (values) => {
                const result =
                  mode === 'new'
                    ? await api.register({ ...values, role: 'owner', invitationToken: token })
                    : await api.login(values);
                await signedIn(result.user);
                if (mode === 'existing' && result.user.role !== 'owner') {
                  await api.acceptOwnerInvitation(token);
                  await refreshAccount();
                }
                setDone(true);
                forgetActionToken();
              }}
            >
              {mode === 'new' && (
                <label className="field">
                  Your name
                  <input name="name" minLength={2} maxLength={80} autoComplete="name" required />
                </label>
              )}
              <label className="field">
                Invited email
                <input name="email" type="email" autoComplete="email" maxLength={254} required />
              </label>
              <label className="field">
                Password
                <input
                  name="password"
                  type="password"
                  autoComplete={mode === 'new' ? 'new-password' : 'current-password'}
                  minLength={mode === 'new' ? 12 : 1}
                  maxLength={128}
                  required
                />
              </label>
            </ActionForm>
          </>
        )}
      </section>
    </AccountShell>
  );
}
