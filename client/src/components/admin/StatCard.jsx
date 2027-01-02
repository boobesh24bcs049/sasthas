const tones = { mint: 'bg-mint/60', sky: 'bg-sky/60', peach: 'bg-peach/60' };
export function StatCard({ label, value, caption, tone = 'mint', className = '' }) {
  return <article className={`min-w-0 rounded-3xl border border-charcoal/10 p-4 sm:p-5 ${tones[tone] || tones.mint} ${className}`}>
    <p className="text-sm font-medium text-charcoal/75">{label}</p>
    <p className="mt-1 font-sans text-2xl font-semibold tabular-nums sm:text-3xl">{value}</p>
    {caption && <p className="mt-1 text-sm text-charcoal/75">{caption}</p>}
  </article>;
}
