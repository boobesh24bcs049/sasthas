import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageState } from '../../components/common/PageState';
import { RevealProductGrid } from '../../components/store/RevealProductGrid';
import { storeApi } from '../../services/store';

export function NewArrivals() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    let current = true;
    setState({ loading: true });
    storeApi.products('?sort=newest&limit=8')
      .then(({ data }) => { if (current) setState({ products: data }); })
      .catch((error) => { if (current) setState({ error: error.message }); });
    return () => { current = false; };
  }, [attempt]);

  return <section className="px-5 py-6 md:px-12">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-serif text-3xl sm:text-4xl">New arrivals</h1>
      <Link className="inline-flex min-h-11 items-center underline underline-offset-4" to="/shop">Shop all</Link>
    </div>
    {state.loading && <PageState />}
    {state.error && <PageState type="error" message={state.error} retry={() => setAttempt(value => value + 1)} />}
    {state.products?.length === 0 && <PageState type="empty" message="No new arrivals yet." />}
    {state.products?.length > 0 && <RevealProductGrid products={state.products} className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4" />}
  </section>;
}
