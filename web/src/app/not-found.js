import Link from "next/link";
export default function NotFound() {
  return (
    <main id="main" className="container content-page">
      <div className="page-header">
        <p className="eyebrow">A LITTLE DETOUR</p>
        <h1>
          This door <em>isn’t here.</em>
        </h1>
        <p>The page may have moved. There are other places to explore.</p>
      </div>
      <Link className="button" href="/explore">
        Find a stay
      </Link>
    </main>
  );
}
