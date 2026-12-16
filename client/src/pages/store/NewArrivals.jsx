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

  return <section className="pb-12">
    <header className="flex flex-wrap items-end justify-between gap-3 border-b border-charcoal/10 bg-[#f4eee4] px-4 pb-3 pt-1 sm:px-8 lg:px-12">
      <div>
        <nav aria-label="Breadcrumb" className="flex min-h-11 items-center gap-2 text-sm text-charcoal/75">
          <Link to="/" className="inline-flex min-h-11 items-center underline underline-offset-4">Home</Link>
          <span aria-hidden="true">›</span>
          <span aria-current="page">New arrivals</span>
        </nav>
        <h1 className="font-serif text-2xl leading-tight sm:text-3xl">New arrivals</h1>
      </div>
      <Link className="inline-flex min-h-11 items-center gap-2 font-medium text-maroon underline-offset-4 hover:underline" to="/shop">Shop all <StoreIcon name="arrow" className="size-4" /></Link>
    </header>
    <div className="px-4 pt-5 sm:px-8 lg:px-12">
      {state.loading && <PageState variant="skeleton" />}
      {state.error && <PageState type="error" message={state.error} retry={() => { setState({ loading: true }); refresh(); }} />}
      {state.products?.length === 0 && <PageState type="empty" message="No new arrivals yet." />}
      {state.products?.length > 0 && <RevealProductGrid products={state.products} />}
    </div>
  </section>;
}
