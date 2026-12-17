import { lazy, Suspense, useCallback, useState } from 'react';
import { mediaUrl } from '../../config/constants';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useWebGLSupport } from '../../hooks/useWebGLSupport';
import { CanvasBoundary } from '../../three/CanvasBoundary';
import { CatalogImage } from './CatalogMedia';
import { ShopDialog } from './ShopDialog';

const Viewer = lazy(() => import('../../three/ProductViewer3D'));

function Preview({ url, name, image }) {
  const reduced = useReducedMotion();
  const supported = useWebGLSupport(!reduced);
  const [failed, setFailed] = useState(false);
  const markFailed = useCallback(() => setFailed(true), []);
  const unavailable = reduced || !supported;

  if (unavailable || failed) return <>
    {image && <div className="h-[min(45dvh,26rem)] overflow-hidden rounded-xl bg-white">
      <CatalogImage image={image} alt={name} contain sizes="(max-width: 639px) 100vw, 460px" />
    </div>}
    <p role="status" className="mt-3">
      {reduced ? '3D view is off while reduced motion is enabled.'
        : unavailable ? '3D view is unavailable on this device.' : 'The 3D model could not be displayed.'}
    </p>
    {failed && !unavailable && <button type="button" className="mt-2 min-h-11 rounded-full border border-charcoal/20 bg-white px-4" onClick={() => setFailed(false)}>Try again</button>}
  </>;

  return <CanvasBoundary onUnavailable={markFailed}>
    <Suspense fallback={<p role="status" className="py-8">Loading 3D viewer…</p>}>
      <Viewer url={mediaUrl(url)} onUnavailable={markFailed} />
    </Suspense>
  </CanvasBoundary>;
}

export function ProductModelPreview({ url, name, image }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="mt-3 min-h-11 rounded-full border border-charcoal/20 bg-white px-5 font-medium text-charcoal hover:bg-mint/50">View in 3D</button>
    {open && <ShopDialog title={`${name} in 3D`} onClose={() => setOpen(false)}>
      <Preview url={url} name={name} image={image} />
    </ShopDialog>}
  </>;
}
