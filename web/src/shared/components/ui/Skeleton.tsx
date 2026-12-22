/** Placeholder for a detail page's panels while the record loads. */
export function DetailSkeleton() {
  return (
    <section aria-hidden="true" className="content-grid">
      <div className="panel span-8 skeleton-stack">
        <span className="skeleton skeleton-title" />
        <span className="skeleton skeleton-field" />
        <span className="skeleton skeleton-field" />
        <span className="skeleton skeleton-field" />
      </div>
      <div className="panel span-4 skeleton-stack">
        <span className="skeleton skeleton-title" />
        <span className="skeleton" />
        <span className="skeleton skeleton-field" />
      </div>
    </section>
  );
}
