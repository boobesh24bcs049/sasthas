import { orderStatusLabel } from '../../config/orderStatus';
import { PurchasePanel, PurchaseUpdates } from './PurchaseLayout';
import { StoreIcon } from './StoreIcon';

const icons = {
  placed: 'bag', confirmed: 'check', packed: 'package', shipped: 'truck',
  out_for_delivery: 'pin', delivered: 'home', delivery_failed: 'alert', cancelled: 'alert',
};
const time = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

export function DeliveryTimeline({ order }) {
  const entries = order.statusHistory || [];
  const milestones = entries.filter(({ status }) => Object.hasOwn(icons, status));
  const steps = milestones.filter(({ status }, index) => milestones[index - 1]?.status !== status);
  const { status, shipment } = order;
  if (Object.hasOwn(icons, status) && steps.at(-1)?.status !== status) {
    const recordedAt = {
      placed: order.createdAt,
      shipped: shipment?.shippedAt,
      out_for_delivery: shipment?.outForDeliveryAt,
      delivery_failed: shipment?.deliveryFailedAt,
      delivered: shipment?.deliveredAt,
    }[status];
    steps.push({ status, at: recordedAt });
  }
  if (!steps.length && !entries.length) return null;

  return <PurchasePanel title="Delivery status">
    {!!steps.length && <ol aria-label="Delivery milestones" className="mt-5">
      {steps.map((step, index) => {
        const current = step.status === status && index === steps.length - 1;
        const problem = icons[step.status] === 'alert';
        return <li key={step.id || step._id || index} aria-current={current ? 'step' : undefined}
          className="relative grid min-h-10 grid-cols-[2.5rem_minmax(0,1fr)] items-start gap-x-3 pb-4 last:pb-0 sm:gap-x-4">
          {index < steps.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-5 top-5 w-px bg-gold/70" />}
          <span className={`relative grid size-10 place-items-center rounded-full border border-gold/50 ${problem ? 'bg-blush text-maroon' : current ? 'bg-charcoal text-white' : 'bg-mint/60 text-charcoal'}`}>
            <StoreIcon name={icons[step.status]} />
          </span>
          <div className="min-w-0 pt-0.5">
            <p className="font-medium">{orderStatusLabel(step.status)}</p>
            {step.at && <time dateTime={step.at} className="block break-words text-sm text-charcoal/75">{time.format(new Date(step.at))} IST</time>}
            {problem && step.note && <p className="mt-0.5 break-words text-sm text-maroon">{step.note}</p>}
          </div>
        </li>;
      })}
    </ol>}
    {!!entries.length && <details className="group mt-5 border-t border-gold/35 pt-3">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-3 font-medium hover:bg-mint/30 focus-visible:outline-gold [&::-webkit-details-marker]:hidden">
        <span>View all updates</span><StoreIcon name="chevron" className="size-4 rotate-90 group-open:-rotate-90" />
      </summary>
      <div className="px-3"><PurchaseUpdates entries={entries} /></div>
    </details>}
  </PurchasePanel>;
}
