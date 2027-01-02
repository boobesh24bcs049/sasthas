import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StatCard } from '../../components/admin/StatCard';
import { StockBadge } from '../../components/admin/StockBadge';
import { RestockDialog } from '../../components/admin/RestockDialog';
import { PageState } from '../../components/common/PageState';
import { INR } from '../../config/constants';
import { orderStatusLabel } from '../../config/orderStatus';
import { admin } from '../../services/admin';
import { useAuth } from '../../store/auth';

export function Dashboard() {
  const [state, setState] = useState({ loading: true });
  const [restocking, setRestocking] = useState(null);
  const user = useAuth((state) => state.user);
  const load = () => {
    setState({ loading: true });
    admin.stats().then((result) => setState({ data: result.data })).catch((error) => setState({ error: error.message }));
  };
  useEffect(load, []);
  if (state.loading) return <PageState />;
  if (state.error) return <PageState type="error" message={state.error} retry={load} />;

  const { data } = state;
  const total = data.salesTrend.reduce((sum, item) => sum + item.revenue, 0);
  const peak = Math.max(...data.salesTrend.map((item) => item.revenue), 0);
  const maximum = Math.max(peak, 1);
  const shortDate = (value) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(value));
  return <>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 sm:mb-7">
      <h1 className="min-w-0 font-serif text-3xl sm:text-4xl">Good day, {user?.name || 'Admin'}</h1>
      <Link to="/admin/products/new" className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-gold px-5 font-medium">Add product</Link>
    </div>
    <section aria-label="Store overview" className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
      <StatCard label="Paid revenue" value={INR.format(data.revenue)} caption="All time" className="col-span-2 sm:col-span-1" />
      <StatCard label="Orders" value={data.orderCount} caption="All time" tone="sky" />
      <StatCard label="Pending orders" value={data.pendingOrders} caption="Awaiting payment or dispatch" tone="peach" />
    </section>
    <section className="mt-6 grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
      <article className="rounded-3xl border border-charcoal/10 bg-white p-5">
        <h2 className="font-serif text-2xl">30-day sales</h2>
        {total === 0 ? <p className="mt-4 rounded-xl bg-cream p-4 text-charcoal">No paid sales in the last 30 days.</p> : <>
          <div role="img" aria-label="Daily paid revenue over the last 30 days" className="mt-7 flex h-44 items-end gap-1">{data.salesTrend.map((item) => <div key={item.date} aria-label={`${item.date}: ${INR.format(item.revenue)}`} title={`${item.date}: ${INR.format(item.revenue)}`} className={item.revenue > 0 ? 'flex-1 rounded-t bg-gold/80' : 'flex-1 bg-charcoal/20'} style={{ height: item.revenue > 0 ? `${Math.max(6, (item.revenue / maximum) * 100)}%` : '2px' }} />)}</div>
          <div className="mt-2 flex justify-between text-xs text-charcoal/75 font-sans tabular-nums"><span>{shortDate(data.salesTrend[0]?.date)}</span><span>Peak {INR.format(peak)}</span><span>{shortDate(data.salesTrend.at(-1)?.date)}</span></div>
          <details className="mt-4"><summary className="min-h-11 cursor-pointer py-2 text-sm underline">View daily sales values</summary><ul className="mt-2 grid max-h-64 grid-cols-2 gap-x-4 gap-y-2 overflow-y-auto text-sm sm:grid-cols-3">{data.salesTrend.map((item) => <li key={item.date} className="flex justify-between gap-2"><time dateTime={item.date}>{shortDate(item.date)}</time><span className="font-sans tabular-nums">{INR.format(item.revenue)}</span></li>)}</ul></details>
        </>}
      </article>
      <article className="rounded-3xl border border-charcoal/10 bg-white p-5">
        <h2 className="font-serif text-2xl">Low stock</h2>
        {data.lowStock.length ? <ul className="mt-4 space-y-3">{data.lowStock.map((item) => <li key={`${item.id}-${item.variant.id}`} className="flex flex-wrap items-center justify-between gap-3 text-sm"><div><Link to={`/admin/products/${item.id}/edit`} className="font-medium underline">{item.name} · {item.variant.size}</Link><p className="font-sans tabular-nums text-charcoal/70">{item.variant.stock} left</p></div><span className="flex items-center gap-2"><StockBadge stock={item.variant.stock} threshold={data.lowStockThreshold} /><button onClick={() => setRestocking({ id: item.id, name: item.name, variants: [item.variant] })} className="min-h-11 rounded-full border border-charcoal/20 px-3">Restock</button></span></li>)}</ul> : <p className="mt-4 text-charcoal/70">All variants are well stocked.</p>}
      </article>
    </section>
    <section className="mt-6 rounded-3xl border border-charcoal/10 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-2xl">Recent orders</h2>
        <Link to="/admin/orders" className="inline-flex min-h-11 items-center underline">All orders</Link>
      </div>
      {data.recentOrders.length ? <ul className="divide-y divide-charcoal/10">
        {data.recentOrders.map((order) => <li key={order.id}>
          <Link to={`/admin/orders/${order.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div><p className="font-medium underline">{order.orderNumber}</p>
              <p className="text-sm">{order.user?.name || 'Customer'} · {shortDate(order.createdAt)}</p>
            </div>
            <div className="text-right"><p>{INR.format(order.total)}</p>
              <p className="text-sm">{orderStatusLabel(order.status)}</p>
            </div>
          </Link>
        </li>)}
      </ul> : <p className="mt-2">No orders yet.</p>}
    </section>
    {restocking && <RestockDialog product={restocking} initialVariantId={restocking.variants[0].id} onCancel={() => setRestocking(null)} onSaved={() => { setRestocking(null); load(); }} />}
  </>;
}
