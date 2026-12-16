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

  const linkClass = ({ isActive }) => `flex min-h-11 items-center rounded-md px-3 py-2.5 text-sm leading-snug [overflow-wrap:anywhere] focus-visible:ring-inset ${isActive ? 'bg-blush/30 font-semibold text-maroon' : 'hover:bg-cream hover:text-maroon'}`;
  return <>
    <div className="md:hidden">
      <NavLink to="/" end onClick={onSelect} className={linkClass}>Home</NavLink>
    </div>
    <NavLink to="/shop" end onClick={onSelect} className={linkClass}>Shop all products</NavLink>
    <div className="md:hidden">
      <NavLink to="/new-arrivals" onClick={onSelect} className={linkClass}>New arrivals</NavLink>
      <NavLink to="/contact" onClick={onSelect} className={linkClass}>Contact</NavLink>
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
      <ul role="list" className="mt-1 border-t border-charcoal/10 pt-1">
        {state.categories.map((category) => <li key={category.slug}>
          <NavLink to={`/category/${category.slug}`} onClick={onSelect} className={linkClass}>
            <span>{category.parentName && <span className="text-charcoal/70">{category.parentName} / </span>}{category.name}</span>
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
      aria-label="Categories"
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border font-semibold hover:bg-mint md:bg-mint/65 md:px-4 ${open || pathname.startsWith('/category/') ? 'border-gold bg-mint/65 text-maroon' : 'border-transparent md:border-gold/50'}`}
    >
      <StoreIcon name="list" className="size-6 md:size-5" />
      <span className="hidden md:inline">Categories</span>
      <StoreIcon name="chevron" className={`hidden size-4 motion-safe:transition-transform md:block ${open ? 'rotate-180' : ''}`} />
    </button>
    <div
      id={regionId}
      hidden={!open}
      className="absolute left-0 top-full z-40 mt-2 max-h-[min(22rem,50dvh)] w-[min(19rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-charcoal/10 bg-white p-2 shadow-lg"
    >{open && <CategoryLinks onSelect={() => setOpenFor(null)} />}</div>
  </div>;
}
