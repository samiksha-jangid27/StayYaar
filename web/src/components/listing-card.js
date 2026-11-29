"use client";
import Link from "next/link";
import { Heart, MapPin, Plus, Check } from "lucide-react";
import { money, monthlyTotal } from "@stayyaar/domain";
import { useStay } from "./providers";
export default function ListingCard({ listing }) {
  const { favorites, compare, toggleFavorite, toggleCompare } = useStay();
  const saved = favorites.some((l) => l.id === listing.id),
    comparing = compare.includes(listing.id);
  return (
    <article className="listing-card">
      <div className="card-image">
        <Link href={`/stays/${listing.id}`} tabIndex={-1} aria-hidden="true">
          <img
            src={listing.photos[0]}
            alt=""
            loading="lazy"
            onError={(e) => {
              e.currentTarget.src = "/images/open-door.jpg";
            }}
          />
        </Link>
        <span className="type-tag">{listing.type}</span>
        <button
          className={`save-button ${saved ? "is-saved" : ""}`}
          aria-label={`${saved ? "Unsave" : "Save"} ${listing.title}`}
          aria-pressed={saved}
          onClick={() => toggleFavorite(listing)}
        >
          <Heart size={20} fill={saved ? "currentColor" : "none"} />
        </button>
      </div>
      <div className="card-content">
        <p className="location">
          <MapPin size={14} />
          {listing.locality}, {listing.city}
        </p>
        <h3>
          <Link href={`/stays/${listing.id}`}>{listing.title}</Link>
        </h3>
        <p className="card-sharing">
          {listing.bedroomOccupants === 1
            ? "Private bedroom"
            : `${listing.bedroomOccupants} per bedroom`}{" "}
          · {listing.householdSize} in the home
        </p>
        <div className="amenity-line">
          {listing.amenities.slice(0, 3).join(" · ")}
        </div>
        <div className="card-bottom">
          <div>
            <strong>{money(monthlyTotal(listing))}</strong>
            <span> / month</span>
            <small>
              Known recurring cost · utilities{" "}
              {listing.utilities === "Included"
                ? "included"
                : "extra or unconfirmed"}
            </small>
          </div>
          <button
            className="compare-button"
            onClick={() => toggleCompare(listing.id)}
            aria-label={`${comparing ? "Remove" : "Add"} ${listing.title} ${comparing ? "from" : "to"} comparison`}
            aria-pressed={comparing}
          >
            {comparing ? <Check size={17} /> : <Plus size={17} />}
          </button>
        </div>
        <p className="sample-label">
          {listing.isDemo
            ? "Illustrative listing · sample photo"
            : "Owner-listed · not independently verified"}
        </p>
      </div>
    </article>
  );
}
