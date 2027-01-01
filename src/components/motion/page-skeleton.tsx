/** Shown for a moment while a portal page loads: the rough shape of a page, softly shimmering. */
export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="space-y-4">
      <span className="sr-only">Loading…</span>
      <div className="space-y-2" aria-hidden>
        <div className="skeleton h-3 w-24" />
        <div className="skeleton h-9 w-56" />
      </div>
      <div className="skeleton h-40 rounded-2xl" aria-hidden />
      <div className="grid grid-cols-2 gap-2" aria-hidden>
        <div className="skeleton h-24 rounded-2xl" />
        <div className="skeleton h-24 rounded-2xl" />
      </div>
      <div className="skeleton h-56 rounded-2xl" aria-hidden />
    </div>
  );
}
