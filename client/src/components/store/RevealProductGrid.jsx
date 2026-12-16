import { useEffect, useRef } from 'react';
import { ProductCard } from './ProductCard';

export function RevealProductGrid({ products, color, inStock, onMoveToBag, moving, className = 'grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4' }) {
  const grid = useRef(null);

  useEffect(() => {
    const cards = grid.current?.querySelectorAll('.product-reveal');
    if (!cards?.length) return undefined;

    if (!('IntersectionObserver' in window)) {
      cards.forEach((card) => card.classList.add('is-visible'));
      return undefined;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -40px 0px', threshold: 0.08 });

    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [products]);

  return <div ref={grid} className={`product-grid-enter ${className}`}>
    {products.map((product, index) => <div key={product.id || product._id}
      className="product-reveal min-w-0"
      style={{ transitionDelay: `${(index % 4) * 95}ms` }}>
      <ProductCard product={product} color={color} inStock={inStock} onMoveToBag={onMoveToBag} moving={moving} />
    </div>)}
  </div>;
}
