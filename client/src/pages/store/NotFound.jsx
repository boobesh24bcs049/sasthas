import { Link } from 'react-router-dom';
export function NotFound() { return <section className="px-5 py-20 text-center"><p className="text-sm uppercase tracking-[.2em] text-walnut">404</p><h1 className="mt-2 font-serif text-5xl">This piece has moved.</h1><Link to="/shop" className="mt-6 inline-flex rounded-full bg-gold px-6 py-3">Back to the boutique</Link></section>; }
