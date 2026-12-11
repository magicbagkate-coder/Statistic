export type LiveOrders = {
  date: string;
  count: number;
  messageId: number;
  lastMessageAt: number;
  /** The order numbers the message listed under the count; absent when it listed none. */
  orderIds?: number[];
  /** How many times the day report of this message failed, and when it is tried again; absent until the first failure. */
  failures?: number;
  retryAt?: number;
};
