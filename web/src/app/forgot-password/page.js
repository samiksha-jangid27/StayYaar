'use client';
import Link from 'next/link';
import { api } from '@/lib/api';
import { AccountShell, ActionForm } from '@/components/account-ui';
export default function ForgotPassword() {
  return (
    <AccountShell
      title={
        <>
          A fresh <em>start.</em>
        </>
      }
      description="We’ll email a reset link if an account matches. It expires in 30 minutes."
    >
      <section className="account-panel">
        <ActionForm
          label="Request reset email"
          once
          run={({ email }) => api.requestPasswordReset(email)}
          success="If an account matches, a reset email has been requested. Check your inbox and spam folder."
        >
          <label className="field">
            Account email
            <input name="email" type="email" autoComplete="email" maxLength={254} required />
          </label>
        </ActionForm>
        <Link href="/login" className="text-link">
          Back to sign in
        </Link>
      </section>
    </AccountShell>
  );
}
