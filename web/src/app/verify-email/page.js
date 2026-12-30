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
export default function VerifyEmail() {
  const { token, ready } = useActionToken(),
    { user, refreshAccount } = useStay(),
    [done, setDone] = useState(false);
  return (
    <AccountShell
      title={
        <>
          One small <em>confirmation.</em>
        </>
      }
      description="Confirm access to the inbox that received this link. Verification links expire after 24 hours."
    >
      <section className="account-panel">
        {done ? (
          <div className="success" role="status">
            Email verified.{' '}
            <Link className="text-link" href="/account">
              Open My account
            </Link>
            .
          </div>
        ) : !ready ? (
          <div className="skeleton" aria-label="Reading secure link" />
        ) : !token ? (
          <InvalidActionLink />
        ) : (
          <ActionForm
            label="Confirm email"
            run={async () => {
              await api.verifyEmail(token);
              setDone(true);
              forgetActionToken();
              if (user) await refreshAccount();
            }}
          >
            <p>
              Press confirm to verify the email address. Opening this page alone does not change
              your account.
            </p>
          </ActionForm>
        )}
      </section>
    </AccountShell>
  );
}
