import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageState } from '../../components/common/PageState';
import { RevealProductGrid } from '../../components/store/RevealProductGrid';
import { storeApi } from '../../services/store';
import { useStoreRefresh } from '../../hooks/useStoreRefresh';
import { StoreIcon } from '../../components/store/StoreIcon';

export function NewArrivals() {
  const [attempt, refresh] = useStoreRefresh();
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    let current = true;
    storeApi.products('?sort=newest&limit=8')
      .then(({ data }) => { if (current) setState({ products: data }); })
      .catch((error) => { if (current) setState({ error: error.message }); });
    return () => { current = false; };
  }, [attempt]);

  return <section className="px-5 pb-12 pt-8 sm:px-8 lg:px-12">
    <header className="mb-7 flex flex-wrap items-end justify-between gap-3 border-b border-charcoal/10 pb-5">
      <div>
        <Link to="/" className="text-sm text-charcoal/70 underline underline-offset-4">Home</Link>
        <h1 className="mt-2 font-serif text-4xl tracking-tight sm:text-5xl">New arrivals</h1>
      </div>
      <Link className="inline-flex min-h-11 items-center gap-2 font-medium text-maroon underline-offset-4 hover:underline" to="/shop">Shop all <StoreIcon name="arrow" className="size-4" /></Link>
    </header>
    {state.loading && <PageState />}
    {state.error && <PageState type="error" message={state.error} retry={refresh} />}
    {state.products?.length === 0 && <PageState type="empty" message="No new arrivals yet." />}
    {state.products?.length > 0 && <RevealProductGrid products={state.products} className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4" />}
  </section>;
}
