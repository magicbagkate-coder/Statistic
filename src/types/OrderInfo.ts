export type OrderInfo = {
  id: number;
  channel: string;
  /** The Sitniks chat the order is attached to; absent for an order made without a chat. */
  chatId?: string;
  /** When the order was made (ISO); absent when Sitniks does not say. */
  createdAt?: string;
};
