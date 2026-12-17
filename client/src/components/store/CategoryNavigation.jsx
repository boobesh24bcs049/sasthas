import { useEffect, useId, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { storeApi } from '../../services/store';
import { StoreIcon } from './StoreIcon';

function CategoryLinks({ onSelect, primaryLinks, shopSection }) {
  const [state, setState] = useState({ categories: null, error: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    storeApi.categories()
      .then(({ data }) => { if (current) setState({ categories: data, error: false }); })
      .catch(() => { if (current) setState({ categories: null, error: true }); });
    return () => { current = false; };
  }, [attempt]);

  const linkClass = ({ isActive }) => `flex min-h-11 items-center rounded-md px-3 py-2.5 text-sm leading-snug [overflow-wrap:anywhere] hover:bg-blush/55 hover:text-maroon focus-visible:bg-blush/55 focus-visible:text-maroon focus-visible:ring-inset active:bg-peach/75 motion-safe:transition-colors ${isActive ? 'bg-blush/40 font-semibold text-maroon' : ''}`;
  return <>
    <div className="mb-1 border-b border-charcoal/10 pb-1 md:hidden">
      {primaryLinks.map(([to, label]) => <NavLink key={to} to={to} end onClick={onSelect}
        aria-current={to === '/shop' && shopSection ? 'page' : undefined}
        className={({ isActive }) => linkClass({ isActive: isActive || (to === '/shop' && shopSection) })}>{label}</NavLink>)}
      <p className="px-3 pt-3 text-sm font-semibold">Categories</p>
    </div>
    {state.error ? <div className="px-3 py-2">
      <p role="status" className="text-sm text-charcoal/75">Categories are temporarily unavailable.</p>
      <button type="button" onClick={() => {
        setState({ categories: null, error: false });
        setAttempt((value) => value + 1);
      }} className="text-sm font-medium text-maroon underline">Try again</button>
    </div> : state.categories === null ? (
      <p role="status" className="px-3 py-2 text-sm text-charcoal/75">Loading categories…</p>
    ) : state.categories.length ? (
      <ul role="list" aria-label="Product categories">
        {state.categories.map((category) => <li key={category.slug}>
          <NavLink to={`/category/${category.slug}`} onClick={onSelect} className={linkClass}>
            <span>{category.parentName && <span className="text-charcoal/70">{category.parentName} / </span>}{category.name}</span>
          </NavLink>
        </li>)}
      </ul>
    ) : <p className="px-3 py-2 text-sm text-charcoal/75">No categories available yet.</p>}
  </>;
}

export function CategoryNavigation({ primaryLinks, shopSection }) {
  const { key, pathname } = useLocation();
  const [openFor, setOpenFor] = useState(null);
  const open = openFor === key;
  const regionId = useId();
  const root = useRef(null);
  const trigger = useRef(null);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event) => {
      if (!root.current?.contains(event.target)) setOpenFor(null);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  useEffect(() => { setOpenFor(null); }, [key]);

  return <div
    ref={root}
    className="relative shrink-0"
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpenFor(null); }}
    onKeyDown={(event) => {
      if (event.key !== 'Escape' || !open) return;
      event.stopPropagation();
      setOpenFor(null);
      trigger.current?.focus();
    }}
  >
    <button
      ref={trigger}
      type="button"
      aria-expanded={open}
      aria-controls={regionId}
      onClick={() => setOpenFor(open ? null : key)}
      aria-label="Categories"
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border font-medium hover:bg-blush/55 hover:text-maroon focus-visible:bg-blush/55 focus-visible:text-maroon active:bg-peach/75 md:px-4 motion-safe:transition-colors ${open || pathname.startsWith('/category/') ? 'border-gold bg-blush/40 text-maroon' : 'border-transparent'}`}
    >
      <StoreIcon name="list" className="size-6" />
      <span className="hidden md:inline">Categories</span>
    </button>
    <div
      id={regionId}
      hidden={!open}
      className="absolute left-0 top-full z-40 mt-2 max-h-[min(22rem,50dvh)] w-[min(19rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-charcoal/10 bg-white p-2 shadow-lg"
    >{open && <CategoryLinks primaryLinks={primaryLinks} shopSection={shopSection} onSelect={() => setOpenFor(null)} />}</div>
  </div>;
}
