'use client';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useStay } from './providers';
import { ActionForm } from './account-ui';
export default function ReportStay({ id, ownerId }) {
  const { user } = useStay();
  if (user?.id === ownerId) return null;
  return (
    <details className="report-stay">
      <summary>Something doesn’t look right? Report this stay</summary>
      <p className="fine-print">
        Reports go privately to staff. For an immediate safety emergency, contact local emergency
        services.
      </p>
      {!user ? (
        <Link className="text-link" href={`/login?next=/stays/${encodeURIComponent(id)}`}>
          Sign in to report
        </Link>
      ) : !user.emailVerified && user.requiresEmailVerification ? (
        <Link className="text-link" href="/account">
          Verify your email to send a report
        </Link>
      ) : (
        <ActionForm
          once
          label="Send private report"
          success="Report received. Staff can review it; it has not been published or shared with the owner."
          run={(values) => api.reportListing(id, values)}
        >
          <label className="field">
            What is wrong?
            <select name="category">
              <option value="fake-listing">Possible fake listing</option>
              <option value="incorrect-price">Incorrect price or fees</option>
              <option value="misleading-photos">Misleading photos</option>
              <option value="safety">Safety concern</option>
              <option value="other">Something else</option>
            </select>
          </label>
          <label className="field">
            Tell us what you noticed
            <textarea name="message" minLength={20} maxLength={1500} required />
            <small>At least 20 characters. Avoid sharing sensitive personal information.</small>
          </label>
        </ActionForm>
      )}
    </details>
  );
}
