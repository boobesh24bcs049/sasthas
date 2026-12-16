export function ProductGridSkeleton() {
  return <div role="status" aria-label="Loading products" className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
    {Array.from({ length: 4 }, (_, index) => <div key={index} className="space-y-3">
      <div className="skeleton-shimmer aspect-[4/5] rounded-xl bg-[#f0e9de]" />
      <div className="skeleton-shimmer h-4 w-4/5 rounded-full bg-peach/50" />
      <div className="skeleton-shimmer h-4 w-2/5 rounded-full bg-peach/50" />
      <div className="skeleton-shimmer h-11 rounded-lg bg-white" />
    </div>)}
  </div>;
}
