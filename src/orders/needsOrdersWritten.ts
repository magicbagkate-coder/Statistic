import type { LiveOrders } from '@/types/LiveOrders';

import { isDue } from '@/orders/retryPlan';

/** True when the message lists orders that are not on the orders tab yet and no pause after a failed try is left. */
export function needsOrdersWritten(entry: LiveOrders, now: number): boolean {
  const hasOrders = (entry.orderIds ?? []).length > 0;
  return hasOrders && !entry.ordersWritten && isDue(entry, now);
}
