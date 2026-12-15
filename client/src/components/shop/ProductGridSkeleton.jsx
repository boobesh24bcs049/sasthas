export function ProductGridSkeleton() {
  return <div role="status" aria-label="Loading products" className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
    {Array.from({ length: 4 }, (_, index) => <div key={index} className="space-y-3">
      <div className="skeleton-shimmer aspect-[.78] rounded-t-[3rem] rounded-b-2xl bg-gradient-to-b from-peach to-sky" />
      <div className="skeleton-shimmer h-4 w-4/5 rounded-full bg-peach/50" />
      <div className="skeleton-shimmer h-4 w-2/5 rounded-full bg-peach/50" />
    </div>)}
  </div>;
}
