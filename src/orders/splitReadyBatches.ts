import type { OrderBatch } from '@/types/OrderBatch';

import { batchHasOrders } from '@/orders/batchHasOrders';
import { isDue } from '@/orders/retryPlan';

/** A batch is complete after five minutes without new messages in the orders group. */
export const QUIET_PERIOD_MS = 5 * 60 * 1000;

export function splitReadyBatches(batches: OrderBatch[], now: number): { ready: OrderBatch[]; waiting: OrderBatch[] } {
  const isReady = (batch: OrderBatch): boolean => batchHasOrders(batch) && now - batch.lastMessageAt >= QUIET_PERIOD_MS && isDue(batch, now);
  return { ready: batches.filter(isReady), waiting: batches.filter((batch) => !isReady(batch)) };
}
