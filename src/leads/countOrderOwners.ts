import type { OrderOwnerCount } from '@/types/OrderOwnerCount';

import { LIVE_ORDER_TAG, namesInTags, ORDER_TAG } from '@/leads/staffTagNames';

/**
 * For each person named by a "Заказ …" tag: how many of the orders were made by them. Each item is the tags of the chat one order is attached to;
 * an order counts once per person, so the counts never add up to more than the orders.
 */
export function countOrderOwners(orderTags: string[][]): OrderOwnerCount[] {
  const counts = new Map<string, number>();
  for (const tags of orderTags) {
    for (const name of namesInTags(tags, ORDER_TAG)) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].map(([name, orders]) => ({ name, orders }));
}

/** How many of the orders have neither a "Заказ …" tag nor the live stream tag on their chat (an unreadable chat or an order without a chat gives no tags). */
export function countUntaggedOrders(orderTags: string[][]): number {
  const isTagged = (tags: string[]): boolean => namesInTags(tags, ORDER_TAG).size > 0 || tags.some((tag) => tag.trim() === LIVE_ORDER_TAG);
  return orderTags.filter((tags) => !isTagged(tags)).length;
}
