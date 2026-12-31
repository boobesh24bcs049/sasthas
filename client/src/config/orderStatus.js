export const ORDER_STATUS_LABELS = {
  placed: 'Placed',
  confirmed: 'Confirmed',
  packed: 'Packed',
  shipped: 'Shipped',
  out_for_delivery: 'Out for delivery',
  delivery_failed: 'Delivery failed',
  delivered: 'Delivered',
  return_requested: 'Return requested',
  returned: 'Returned',
  cancelled: 'Cancelled',
};

export const orderStatusLabel = (status) => ORDER_STATUS_LABELS[status] ?? status?.replaceAll('_', ' ') ?? 'Pending';
