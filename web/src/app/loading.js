export default function Loading() {
  return (
    <main id="main" className="container content-page" aria-busy="true" aria-label="Loading page">
      <div className="page-header">
        <div className="skeleton skeleton-title" />
      </div>
      <div className="listing-grid">
        {[1, 2, 3].map((i) => (
          <div key={i} className="skeleton" />
        ))}
      </div>
    </main>
  );
}
