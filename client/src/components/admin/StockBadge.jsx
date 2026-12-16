export function StockBadge({ stock, threshold = 5 }) {
  const label = stock === 0 ? 'Out of stock' : stock <= threshold ? 'Low' : 'OK';
  const style = stock === 0 ? 'bg-maroon text-white' : stock <= threshold ? 'bg-peach text-charcoal' : 'bg-mint text-charcoal';
  return <span className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-sm ${style}`}>{label}</span>;
}
