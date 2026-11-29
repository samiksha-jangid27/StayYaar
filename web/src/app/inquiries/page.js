"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useStay } from "@/components/providers";
import AccountGate from "@/components/account-gate";
function Inbox() {
  const { user, notify } = useStay(),
    [inquiries, setInquiries] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState("");
  useEffect(() => {
    if (user)
      api
        .inquiries()
        .then((r) => setInquiries(r.inquiries))
        .catch((e) => setError(e.message));
  }, [user]);
  async function update(id, status) {
    setBusy(id);
    try {
      await api.updateInquiry(id, status);
      setInquiries((previous) =>
        previous.map((i) => (i.id === id ? { ...i, status } : i)),
      );
      notify("Enquiry updated.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }
  return (
    <>
      <div className="page-header">
        <p className="eyebrow">GOOD HOMES START WITH A CONVERSATION</p>
        <h1>
          Your <em>enquiries.</em>
        </h1>
        <p>
          An accepted enquiry means the owner is open to talking. It is not a
          reservation, tenancy, or payment confirmation.
        </p>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {inquiries ? (
        inquiries.length ? (
          inquiries.map((i) => (
            <article className="inquiry-card" key={i.id}>
              <span className={`status ${i.status}`}>{i.status}</span>
              <h3 style={{ marginTop: 15 }}>
                <Link href={`/stays/${i.listingId}`}>{i.title}</Link>
              </h3>
              <p className="fine-print">
                {i.direction === "received"
                  ? `From ${i.senderName}`
                  : "Sent to owner"}{" "}
                · Preferred move-in: {i.moveIn}
              </p>
              <blockquote>{i.message}</blockquote>
              {i.direction === "received" && (
                <p className="fine-print">
                  Reply directly:{" "}
                  <a className="text-link" href={`mailto:${i.senderEmail}`}>
                    {i.senderEmail}
                  </a>
                </p>
              )}
              {i.status === "pending" && (
                <div className="inline-actions">
                  {i.direction === "received" ? (
                    <>
                      <button
                        className="button small"
                        disabled={busy === i.id}
                        onClick={() => update(i.id, "accepted")}
                      >
                        Accept conversation
                      </button>
                      <button
                        className="button small outline"
                        disabled={busy === i.id}
                        onClick={() => update(i.id, "declined")}
                      >
                        Decline
                      </button>
                    </>
                  ) : (
                    <button
                      className="button small outline"
                      disabled={busy === i.id}
                      onClick={() => update(i.id, "cancelled")}
                    >
                      Cancel enquiry
                    </button>
                  )}
                </div>
              )}
            </article>
          ))
        ) : (
          <div className="empty-state">
            <h2>No conversations just yet.</h2>
            <p>Your enquiries will appear here.</p>
            <Link href="/explore" className="button">
              Find a stay
            </Link>
          </div>
        )
      ) : (
        <p>Opening your conversations…</p>
      )}
    </>
  );
}
export default function Inquiries() {
  return (
    <main id="main" className="container content-page">
      <AccountGate>
        <Inbox />
      </AccountGate>
    </main>
  );
}
