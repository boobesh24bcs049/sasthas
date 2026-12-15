import { Spinner } from './Spinner';
import { ProductGridSkeleton } from '../shop/ProductGridSkeleton';

export function PageState({ type = 'loading', variant = 'spinner', label, message, retry }) {
  if (type === 'loading') {
    return variant === 'skeleton' ? <ProductGridSkeleton /> : <Spinner fullPage label={label} retry={retry} />;
  }
  if (type === 'error') {
    return <div role="alert" className="grid min-h-[40dvh] place-items-center text-center">
      <div>
        <p className="font-serif text-2xl">Something went wrong</p>
        <p className="mt-2 text-charcoal/75">{message}</p>
        {retry && <button onClick={retry} className="mt-4 min-h-11 rounded-full bg-gold px-5 font-medium">Try again</button>}
      </div>
    </div>;
  }
  return <div className="rounded-3xl border border-charcoal/10 bg-white p-8 text-center text-charcoal/75">{message || 'Nothing to show.'}{retry && <button onClick={retry} className="ml-3 rounded-full bg-gold px-4 py-2 text-sm">Try again</button>}</div>;
}
