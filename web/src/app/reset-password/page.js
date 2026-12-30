'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useStay } from '@/components/providers';
import {
  AccountShell,
  ActionForm,
  useActionToken,
  forgetActionToken,
  InvalidActionLink,
} from '@/components/account-ui';
export default function ResetPassword() {
  const { token, ready } = useActionToken(),
    { clearLocalSession } = useStay(),
    [done, setDone] = useState(false);
  return (
    <AccountShell
      title={
        <>
          Make it <em>yours again.</em>
        </>
      }
      description="Choose a new passphrase. Existing sessions for this account will be signed out."
    >
      <section className="account-panel">
        {done ? (
          <div className="success" role="status">
            Password changed.{' '}
            <Link className="text-link" href="/login">
              Sign in with your new password
            </Link>
            .
          </div>
        ) : !ready ? (
          <div className="skeleton" aria-label="Reading secure link" />
        ) : !token ? (
          <InvalidActionLink />
        ) : (
          <ActionForm
            label="Change password"
            run={async ({ password, confirm }) => {
              if (password !== confirm) throw new Error('The passwords do not match.');
              const result = await api.resetPassword(token, password);
              if (result.signedOut) await clearLocalSession();
              setDone(true);
              forgetActionToken();
            }}
          >
            <label className="field">
              New password
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
              />
              <small>At least 12 characters. Use a unique passphrase.</small>
            </label>
            <label className="field">
              Confirm new password
              <input
                name="confirm"
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
              />
            </label>
          </ActionForm>
        )}
      </section>
    </AccountShell>
  );
}
