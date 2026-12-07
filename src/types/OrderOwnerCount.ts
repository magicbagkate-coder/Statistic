/** How many orders of a shift were made by one person, by the "Заказ …" tag of the chat of each order. */
export type OrderOwnerCount = {
  /** The person's name as `normalizePersonName` writes it. */
  name: string;
  orders: number;
};
