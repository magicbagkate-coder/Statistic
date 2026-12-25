export type LiveOrders = {
  date: string;
  count: number;
  messageId: number;
  lastMessageAt: number;
  /** The order numbers the message listed under the count; absent when it listed none. */
  orderIds?: number[];
  /** The listed orders are already on the orders tab (set for TikTok orders, so they are not looked up again at every poll); an edited message starts again. */
  ordersWritten?: boolean;
  /** How many times the day report of this message (for a TikTok message: the write to the orders tab) failed, and when it is tried again; absent until the first failure. */
  failures?: number;
  retryAt?: number;
};
