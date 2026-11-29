"use client";
import { useRouter } from "next/navigation";
import { MapPin, Search } from "lucide-react";
export default function SearchBar() {
  const router = useRouter();
  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    router.push(
      `/explore?${new URLSearchParams([...form.entries()].filter(([, v]) => v))}`,
    );
  }
  return (
    <form className="hero-search" onSubmit={submit}>
      <label>
        <span>
          <MapPin size={16} /> WHERE TO?
        </span>
        <input
          name="q"
          placeholder="City, neighbourhood, or landmark"
          aria-label="City, neighbourhood, or landmark"
        />
      </label>
      <label className="budget-field">
        <span>YOUR MONTHLY BUDGET</span>
        <select name="maxRent" defaultValue="">
          <option value="">A little room to explore</option>
          <option value="10000">Up to ₹10,000</option>
          <option value="15000">Up to ₹15,000</option>
          <option value="25000">Up to ₹25,000</option>
        </select>
      </label>
      <button className="button" type="submit">
        <Search size={19} /> Find my stay
      </button>
    </form>
  );
}
