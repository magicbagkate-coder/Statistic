import type { ListedOrder } from '@/types/ListedOrder';
import type { OrderInfo } from '@/types/OrderInfo';

import { findChannelLabel } from '@/orders/findChannelLabel';
import { REPORT_TEXTS } from '@/report/reportTexts';

/**
 * The listed order numbers in the order they were written, each with its source; an order Sitniks does not know gets the "not found" text.
 * `smm` is put next to every order (the live stream orders say so right away).
 */
export function buildListedOrders(request: { orderIds: number[]; orders: OrderInfo[]; smm?: string }): ListedOrder[] {
  const { orderIds, orders, smm } = request;
  const sources = new Map(orders.map((order) => [order.id, findChannelLabel(order.channel)]));
  return orderIds.map((id) => ({ id, source: sources.get(id) ?? REPORT_TEXTS.missingOrders, smm }));
}
