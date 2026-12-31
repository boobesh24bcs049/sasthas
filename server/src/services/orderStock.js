import mongoose from 'mongoose';
import { CUSTOMER_CANCELLABLE_ORDER_STATUSES } from '../config/constants.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';

// The status predicate and stock updates commit together. If two people cancel
// at once, the retried transaction no longer finds an eligible order.
async function transition(filter, entry, restoreFrom) {
  return mongoose.connection.transaction(async (session) => {
    const order = await Order.findOne(filter).session(session);
    if (!order) return null;
    if (restoreFrom.includes(order.status) && ['paid', 'demo', 'refunded'].includes(order.paymentStatus)) {
      for (const item of order.items) {
        const product = await Product.findById(item.product).select('variants').session(session);
        const variant = product?.variants.id(item.variantId);
        if (!variant) continue;
        const increment = { 'variants.$.stock': item.qty };
        // Discontinued sizes retain their stock but do not count as available.
        if (variant.isActive) increment.totalStock = item.qty;
        await Product.updateOne({ _id: item.product, 'variants._id': item.variantId },
          { $inc: increment }, { session });
      }
    }
    order.status = entry.status;
    order.statusHistory.push(entry);
    return order.save({ session });
  });
}

export function cancelOrder(filter, updatedBy, note, allowed = CUSTOMER_CANCELLABLE_ORDER_STATUSES) {
  if (filter.status && !allowed.includes(filter.status)) return null;
  return transition(
    { ...filter, status: filter.status || mongoose.trusted({ $in: allowed }) },
    { status: 'cancelled', updatedBy, note },
    allowed,
  );
}

export function resolveReturn(id, updatedBy, { decision, note, restockItems }) {
  const approved = decision === 'approve';
  return transition(
    { _id: id, status: 'return_requested' },
    { status: approved ? 'returned' : 'delivered', updatedBy, note },
    approved && restockItems ? ['return_requested'] : [],
  );
}
