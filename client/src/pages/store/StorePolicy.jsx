import { Link, useLocation } from 'react-router-dom';
import { policyLinks } from '../../config/storePolicies';

const policies = {
  '/shipping': [
    ['Delivery details', 'For orders that will be shipped, enter a delivery address and six-digit PIN code. The order summary shows the shipping charge before you pay.'],
    ['Tracking', 'Open the order in My orders to see its dispatch status and any tracking information supplied by the store.'],
    ['Demo orders', 'Orders placed using demo checkout have no delivery and no shipping charge is collected.'],
  ],
  '/returns': [
    ['Cancellation', 'You can request cancellation from My orders while the order is placed or confirmed. If payment was captured, the order page shows the refund status once a refund is requested.'],
    ['Returns', 'After delivery, open the order to see whether you can request a return and when the request window closes. You can follow the decision in the order history.'],
    ['Refunds', 'When a gateway refund is initiated, its progress appears on the order page. Demo orders have no payment to refund.'],
  ],
  '/privacy': [
    ['Account and delivery information', 'Sasthas uses the name and phone number on your account for sign-in and order management. Saved addresses can be edited or removed in your account. Orders retain the address supplied at checkout.'],
    ['Shopping and payment', 'The site uses cookies for sign-in and browser storage for a guest bag. Online payments are handled through Razorpay. The order page shows payment status.'],
  ],
  '/terms': [
    ['Prices and orders', 'Prices are shown in Indian rupees. The checkout summary shows the applicable discount, shipping, and total before payment. An unpaid order is shown as awaiting payment.'],
    ['Demo checkout', 'The demo lets you try placing an order without a charge or delivery. Demo order numbers begin with DEMO-.'],
  ],
};

export function StorePolicy() {
  const { pathname } = useLocation();
  const path = pathname.replace(/\/+$/, '');
  const title = policyLinks.find(([url]) => url === path)?.[1];
  return <article className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
    <h1 className="font-serif text-4xl sm:text-5xl">{title}</h1>
    <div className="mt-6 space-y-6 rounded-2xl border border-charcoal/10 bg-white p-5 sm:p-8">
      {policies[path]?.map(([heading, description]) => <section key={heading}>
        <h2 className="font-serif text-2xl">{heading}</h2>
        <p className="mt-2 leading-relaxed text-charcoal">{description}</p>
      </section>)}
      <Link to="/contact" className="inline-flex min-h-11 items-center font-medium text-maroon underline underline-offset-4">Customer care</Link>
    </div>
  </article>;
}
