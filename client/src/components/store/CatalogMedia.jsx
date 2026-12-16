import { useState } from 'react';
import { imageUrl, INR } from '../../config/constants';

const colorKey = (color) => color?.trim().toLowerCase() || '';

export function productImagesForColor(product, selectedColor, defaultColor) {
  const key = colorKey(selectedColor);
  return (product.images || []).filter((image) => image.url && (
    (colorKey(image.color) || colorKey(defaultColor)) === key
  ));
}

function cloudinarySize(url, width) {
  return url.replace(
    /(res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?:(?:f_auto,q_auto|q_auto,f_auto)\/)?(?=v\d+\/)/,
    `$1f_auto,q_auto,w_${width}/`,
  );
}

function SizedImage({ url, alt, sizes, priority, contain }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <ImageUnavailable />;

  const original = imageUrl(url);
  const src = cloudinarySize(original, 640);
  const srcSet = src === original ? undefined : [240, 400, 640, 960].map((width) => (
    `${cloudinarySize(url, width)} ${width}w`
  )).join(', ');

  return <img
    src={src}
    srcSet={srcSet}
    sizes={srcSet ? sizes : undefined}
    alt={alt}
    loading={priority ? 'eager' : 'lazy'}
    fetchPriority={priority ? 'high' : undefined}
    decoding="async"
    onError={() => setFailed(true)}
    className={`h-full w-full ${contain ? 'object-contain' : 'object-cover'}`}
  />;
}

function ImageUnavailable() {
  return <span className="grid h-full w-full place-items-center bg-[#f0e9de] px-3 text-center text-sm text-charcoal/70">
    Photo unavailable
  </span>;
}

export function CatalogImage({ image, alt = '', sizes = '240px', priority = false, contain = false }) {
  return image?.url
    ? <SizedImage key={image.url} url={image.url} alt={image.alt || alt} sizes={sizes} priority={priority} contain={contain} />
    : <ImageUnavailable />;
}

export function isOnSale(product) {
  return product.salePrice != null && product.salePrice < product.price;
}

export function ProductPrice({ product, className = '' }) {
  const sale = isOnSale(product);
  return <span className={`flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums ${className}`}>
    <span className={sale ? 'font-semibold text-maroon' : 'font-semibold'}>
      {sale && <span className="sr-only">Sale price </span>}
      {INR.format(sale ? product.salePrice : product.price)}
    </span>
    {sale && <s className="text-[0.82em] text-charcoal/70">
      <span className="sr-only">Regular price </span>{INR.format(product.price)}
    </s>}
  </span>;
}
