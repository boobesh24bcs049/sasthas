import { useOutletContext } from 'react-router-dom';
import { INR } from '../../config/constants';

export function FeaturedOffer({ className = '' }) {
  const offer = useOutletContext();
  if (!offer) return null;
  const saving = offer.type === 'percent' ? `${offer.value}%` : INR.format(offer.value);
  return <p className={`border-l-2 border-gold pl-3 text-sm text-charcoal ${className}`}>
    Use <strong>{offer.code}</strong> for {saving} off
    {offer.type === 'percent' && offer.maxDiscount != null && `, up to ${INR.format(offer.maxDiscount)}`}
    {offer.minOrderAmount > 0 && ` on orders of ${INR.format(offer.minOrderAmount)} or more`}.
  </p>;
}
