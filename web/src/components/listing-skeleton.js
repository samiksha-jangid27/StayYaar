export default function ListingSkeleton() {
  return (
    <article className="listing-card skeleton-card" aria-hidden="true">
      <div className="card-image skeleton" />
      <div className="card-content">
        <div className="skeleton skeleton-line short" />
        <div className="skeleton skeleton-line title-line" />
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-line short" />
        <div className="skeleton skeleton-line price-line" />
      </div>
    </article>
  );
}
