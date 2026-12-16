import { Link } from 'react-router-dom';

export function NotFound({ admin = false }) {
  return <section className="px-5 py-20 text-center">
    <p className="text-sm uppercase tracking-[.2em] text-walnut">404</p>
    <h1 className="mt-2 font-serif text-4xl sm:text-5xl">Page not found</h1>
    <Link to={admin ? '/admin' : '/shop'} className="mt-6 inline-flex rounded-full bg-gold px-6 py-3 font-medium">
      {admin ? 'Back to dashboard' : 'Back to the boutique'}
    </Link>
  </section>;
}
