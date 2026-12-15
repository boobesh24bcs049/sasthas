import { useEffect, useRef } from 'react';
import { ProductCard } from './ProductCard';

const directions = ['from-bottom', 'from-left', 'from-right'];

export function RevealProductGrid({ products, className = 'grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4', renderAfter }) {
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
      className={`product-reveal ${directions[index % directions.length]}`}
      style={{ transitionDelay: `${(index % 4) * 95}ms` }}>
      <ProductCard product={product} />
      {renderAfter?.(product)}
    </div>)}
  </div>;
}
