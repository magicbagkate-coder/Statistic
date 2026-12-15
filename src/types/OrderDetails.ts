/** What a morning digest needs to know about an order: its products and the comments of the manager and the client. */
export type OrderDetails = {
  id: number;
  managerComment: string;
  clientComment: string;
  products: { title: string; quantity: number }[];
};
