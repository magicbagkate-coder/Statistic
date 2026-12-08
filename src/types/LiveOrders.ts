export type LiveOrders = {
  date: string;
  count: number;
  messageId: number;
  lastMessageAt: number;
  /** The order numbers the message listed under the count; absent when it listed none. */
  orderIds?: number[];
};
