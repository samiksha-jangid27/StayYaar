'use client';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useStay } from '@/components/providers';
import AccountGate from '@/components/account-gate';
import { AccountShell, ActionForm } from '@/components/account-ui';
function Settings() {
  const { user, refreshAccount, clearLocalSession, logout } = useStay();
  return (
    <div className="account-grid">
      <section className="account-panel">
        <span className="pill">{user.role === 'owner' ? 'Host' : 'Finding a stay'}</span>
        <h2>Your details.</h2>
        <p className="muted">{user.email}</p>
        <ActionForm
          key={user.id}
          run={async ({ name }) => {
            await api.updateAccount(name);
            await refreshAccount();
          }}
        >
          <label className="field">
            Your name
            <input
              name="name"
              defaultValue={user.name}
              minLength={2}
              maxLength={80}
              autoComplete="name"
              required
            />
          </label>
        </ActionForm>
        <div className="inline-actions">
          <Link href="/inquiries" className="text-link">
            Your enquiries
          </Link>
          {user.role === 'owner' && (
            <Link href="/dashboard" className="text-link">
              Owner studio
            </Link>
          )}
          {user.isAdmin && (
            <Link href="/admin" className="text-link">
              Staff review console
            </Link>
          )}
          <button className="button small outline" onClick={logout}>
            Sign out
          </button>
        </div>
      </section>
      <section className="account-panel">
        <p className="eyebrow">INBOX CHECK</p>
        <h2>{user.emailVerified ? 'Email confirmed.' : 'Let’s confirm it’s you.'}</h2>
        <p>
          Email verification confirms inbox access. It does not verify a person’s identity or a
          property.
        </p>
        {!user.emailVerified && (
          <ActionForm
            once
            label="Email me a verification link"
            run={() => api.requestVerification()}
            success="Verification email requested. Check your inbox and spam folder; delivery may take a little time."
          >
            <p className="fine-print">
              Needed before sending enquiries or requesting publication on the live platform.
            </p>
          </ActionForm>
        )}
        <ActionForm
          label="Refresh verification status"
          run={async () => {
            const current = await refreshAccount();
            return current.emailVerified
              ? 'Your email is verified.'
              : 'Still awaiting confirmation. Open the link in your email, then refresh here.';
          }}
        />
        <Link href="/forgot-password" className="text-link">
          Change a forgotten password
        </Link>
      </section>
      {user.role !== 'owner' && (
        <section className="account-panel">
          <h2>Have a host invitation?</h2>
          <p>Open the email link, or paste its 64-character invitation code here.</p>
          <ActionForm
            label="Accept invitation"
            run={async ({ token }) => {
              await api.acceptOwnerInvitation(token);
              await refreshAccount();
            }}
          >
            <label className="field">
              Invitation code
              <input
                name="token"
                pattern="[a-f0-9]{64}"
                maxLength={64}
                autoComplete="off"
                required
              />
            </label>
          </ActionForm>
        </section>
      )}
      <section className="account-panel account-danger">
        <p className="eyebrow">ACCOUNT CLOSURE</p>
        <h2>Ready to leave?</h2>
        <p>
          Closing immediately signs out your sessions, removes your saved stays and hides your
          listings. A background job removes your remaining listing content and messages. Backup
          copies follow the operator’s retention schedule.
        </p>
        <ActionForm
          danger
          label="Close my account"
          run={async ({ password, confirm }) => {
            if (confirm !== 'yes') throw new Error('Confirm account closure first.');
            await api.closeAccount(password);
            await clearLocalSession();
          }}
        >
          <label className="field">
            Current password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              maxLength={128}
              required
            />
          </label>
          <label className="check-label">
            <input name="confirm" type="checkbox" value="yes" required /> I understand that this
            closes my account.
          </label>
        </ActionForm>
      </section>
    </div>
  );
}
export default function Account() {
  return (
    <AccountShell
      title={
        <>
          Your space, <em>your say.</em>
        </>
      }
      description="Manage your details, inbox verification and account access."
    >
      <AccountGate>
        <Settings />
      </AccountGate>
      <p className="fine-print account-footnote">
        <Link className="text-link" href="/privacy">
          How StayYaar uses your data
        </Link>
      </p>
    </AccountShell>
  );
}
