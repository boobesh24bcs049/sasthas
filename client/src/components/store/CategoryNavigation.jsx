import { useEffect, useId, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { storeApi } from '../../services/store';
import { StoreIcon } from './StoreIcon';

function CategoryLinks({ onSelect }) {
  const [state, setState] = useState({ categories: null, error: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    storeApi.categories()
      .then(({ data }) => { if (current) setState({ categories: data, error: false }); })
      .catch(() => { if (current) setState({ categories: null, error: true }); });
    return () => { current = false; };
  }, [attempt]);

  const linkClass = ({ isActive }) => `flex min-h-11 items-center rounded-md px-3 py-2.5 text-sm leading-snug focus-visible:ring-inset ${isActive ? 'bg-blush/30 font-semibold text-maroon' : 'hover:bg-cream hover:text-maroon'}`;
  return <>
    <NavLink to="/shop" end onClick={onSelect} className={linkClass}>Shop all products</NavLink>
    {state.error ? <div className="px-3 py-2">
      <p role="status" className="text-sm text-charcoal/75">Categories are temporarily unavailable.</p>
      <button type="button" onClick={() => {
        setState({ categories: null, error: false });
        setAttempt((value) => value + 1);
      }} className="text-sm font-medium text-maroon underline">Try again</button>
    </div> : state.categories === null ? (
      <p role="status" className="px-3 py-2 text-sm text-charcoal/75">Loading categories…</p>
    ) : state.categories.length ? (
      <ul role="list" className="mt-1 border-t border-charcoal/10 pt-1">
        {state.categories.map((category) => <li key={category.slug}>
          <NavLink to={`/category/${category.slug}`} onClick={onSelect} className={linkClass}>
            {category.parentName && <span className="sr-only">{category.parentName} / </span>}
            {category.name}
          </NavLink>
        </li>)}
      </ul>
    ) : <p className="px-3 py-2 text-sm text-charcoal/75">No categories available yet.</p>}
  </>;
}

export function CategoryNavigation() {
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
      className={`inline-flex min-h-11 items-center gap-2.5 rounded-full px-4 text-sm font-semibold text-white hover:bg-[#551722] focus-visible:ring-offset-2 sm:px-5 ${open || pathname.startsWith('/category/') ? 'bg-[#551722]' : 'bg-maroon'}`}
    >
      <StoreIcon name="list" className="size-5" /> Categories
      <StoreIcon name="chevron" className={`ml-1 size-4 motion-safe:transition-transform ${open ? 'rotate-180' : ''}`} />
    </button>
    <div
      id={regionId}
      hidden={!open}
      className="absolute left-0 top-full z-40 mt-2 max-h-[min(22rem,50dvh)] w-[min(19rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-charcoal/10 bg-white p-2 shadow-lg"
    >{open && <CategoryLinks onSelect={() => setOpenFor(null)} />}</div>
  </div>;
}
