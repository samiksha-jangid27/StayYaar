"use client";
import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  listingSchema,
  listingInput,
  STAY_TYPES,
  AMENITIES,
} from "@stayyaar/domain";
import { api } from "@/lib/api";
import AccountGate from "@/components/account-gate";
import { useStay } from "@/components/providers";
const empty = {
  title: "",
  description: "",
  city: "",
  locality: "",
  type: "Private room",
  rent: "",
  maintenance: 0,
  deposit: 0,
  oneTimeFee: 0,
  utilities: "Not provided",
  availableFrom: "",
  minStayMonths: 1,
  noticeDays: 30,
  amenities: [],
  photos: [],
  bedroomOccupants: 1,
  householdSize: 1,
  bathrooms: 1,
  householdNotes: "",
  houseRules: "",
  status: "draft",
};
function Form({ initial, id }) {
  const [error, setError] = useState(""),
    [fields, setFields] = useState([]),
    [busy, setBusy] = useState(false),
    router = useRouter(),
    { notify } = useStay();
  async function submit(e) {
    e.preventDefault();
    setError("");
    setFields([]);
    const form = new FormData(e.currentTarget),
      raw = Object.fromEntries(form);
    raw.amenities = form.getAll("amenities");
    raw.photos = raw.photos
      .split("\n")
      .map((v) => v.trim())
      .filter(Boolean);
    const parsed = listingSchema.safeParse(raw);
    if (!parsed.success) {
      setError("Please check the listing details.");
      setFields(parsed.error.issues.map((i) => i.message));
      return;
    }
    setBusy(true);
    try {
      await api.saveListing(parsed.data, id);
      notify(id ? "Stay updated." : "Your stay has been added.");
      router.push("/dashboard");
    } catch (e) {
      setError(e.message);
      setFields((e.fields || []).map((f) => f.message));
    } finally {
      setBusy(false);
    }
  }
  function input(name, label, type = "text", extra = {}) {
    return (
      <label className="field" key={name}>
        {label}
        <input
          name={name}
          type={type}
          defaultValue={initial[name]}
          {...extra}
        />
      </label>
    );
  }
  return (
    <form onSubmit={submit}>
      <section className="form-section">
        <h2>The place itself</h2>
        <div className="form-grid">
          <label className="field full">
            Listing title
            <input
              name="title"
              required
              minLength={8}
              maxLength={100}
              defaultValue={initial.title}
            />
          </label>
          {input("city", "City", "text", { required: true, maxLength: 60 })}
          {input("locality", "Neighbourhood / locality", "text", {
            required: true,
            maxLength: 100,
          })}
          <label className="field">
            Kind of stay
            <select name="type" defaultValue={initial.type}>
              {STAY_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Visibility
            <select name="status" defaultValue={initial.status}>
              <option value="draft">Draft — only you can see it</option>
              <option value="published">Published — available in search</option>
              <option value="archived">Archived — hidden from search</option>
            </select>
          </label>
          <label className="field full">
            Describe everyday life here
            <textarea
              name="description"
              required
              minLength={40}
              maxLength={4000}
              defaultValue={initial.description}
            />
          </label>
          <label className="field full">
            Photo URLs, one per line
            <textarea
              name="photos"
              required
              defaultValue={initial.photos.join("\n")}
              placeholder="https://your-photo-host.example/room.jpg"
            />
            <small>
              1–6 HTTPS URLs. Only use photos you have permission to publish. Do
              not include people or private documents.
            </small>
          </label>
        </div>
      </section>
      <section className="form-section">
        <h2>Every cost, out in the open.</h2>
        <div className="form-grid">
          {input("rent", "Base monthly rent (₹)", "number", {
            required: true,
            min: 1,
            max: 10000000,
          })}
          {input("maintenance", "Monthly maintenance (₹)", "number", {
            required: true,
            min: 0,
            max: 10000000,
          })}
          {input("deposit", "Refundable deposit (₹)", "number", {
            required: true,
            min: 0,
            max: 10000000,
          })}
          {input("oneTimeFee", "One-time fees (₹)", "number", {
            required: true,
            min: 0,
            max: 10000000,
          })}
          <label className="field full">
            Utilities
            <select name="utilities" defaultValue={initial.utilities}>
              <option>Not provided</option>
              <option>Included</option>
              <option>Metered separately</option>
            </select>
            <small>
              Do not select included unless all utilities are included in the
              stated costs.
            </small>
          </label>
        </div>
      </section>
      <section className="form-section">
        <h2>Sharing, without the guesswork.</h2>
        <p className="fine-print" style={{ marginBottom: 20 }}>
          Counts include the incoming resident. Describe the household without
          names, phone numbers, precise routines, or other residents’ private
          information. These details will be labelled owner-provided.
        </p>
        <div className="form-grid">
          {input("bedroomOccupants", "People per bedroom", "number", {
            required: true,
            min: 1,
            max: 10,
          })}
          {input("householdSize", "Total people in the home", "number", {
            required: true,
            min: 1,
            max: 30,
          })}
          {input("bathrooms", "Bathrooms", "number", {
            required: true,
            min: 1,
            max: 15,
          })}
          <label className="field full">
            Household and common spaces
            <textarea
              name="householdNotes"
              maxLength={1000}
              defaultValue={initial.householdNotes}
            />
          </label>
          <label className="field full">
            House rules
            <textarea
              name="houseRules"
              maxLength={1000}
              defaultValue={initial.houseRules}
            />
          </label>
        </div>
      </section>
      <section className="form-section">
        <h2>The practical details</h2>
        <div className="form-grid">
          {input("availableFrom", "Available from", "date", { required: true })}
          {input("minStayMonths", "Minimum stay (months)", "number", {
            required: true,
            min: 1,
            max: 36,
          })}
          {input("noticeDays", "Notice period (days)", "number", {
            required: true,
            min: 0,
            max: 180,
          })}
        </div>
        <div className="checkbox-row">
          {AMENITIES.map((a) => (
            <label key={a} className="checkbox-label">
              <input
                type="checkbox"
                name="amenities"
                value={a}
                defaultChecked={initial.amenities.includes(a)}
              />
              {a}
            </label>
          ))}
        </div>
      </section>
      {error && (
        <div className="error" role="alert">
          <p>{error}</p>
          {fields.length > 0 && (
            <ul>
              {[...new Set(fields)].map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="inline-actions">
        <button className="button" disabled={busy}>
          {busy ? "Saving your stay…" : "Save listing"}
        </button>
        <Link href="/dashboard" className="text-link">
          Cancel
        </Link>
      </div>
    </form>
  );
}
function Loader({ id }) {
  const [listing, setListing] = useState(null),
    [error, setError] = useState("");
  useEffect(() => {
    if (id)
      api
        .listing(id)
        .then((r) => setListing(listingInput(r.listing)))
        .catch((e) => setError(e.message));
  }, [id]);
  if (error)
    return (
      <p className="error" role="alert">
        {error}
      </p>
    );
  if (id && !listing) return <p>Opening this stay…</p>;
  return <Form initial={listing || empty} id={id} />;
}
export default function Editor() {
  const params = useSearchParams(),
    id = params.get("id");
  return (
    <main id="main" className="container content-page editor">
      <AccountGate owner>
        <div className="page-header">
          <Link href="/dashboard" className="text-link">
            Owner studio
          </Link>
          <h1>
            {id ? "A little" : "A new"}{" "}
            <em>{id ? "refresh." : "open door."}</em>
          </h1>
          <p>
            Clear details help people make a confident decision. Listing a
            property does not make it verified.
          </p>
        </div>
        <Loader key={id || "new"} id={id} />
      </AccountGate>
    </main>
  );
}
