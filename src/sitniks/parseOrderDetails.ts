import type { OrderDetails } from '@/types/OrderDetails';

type RawProduct = { title?: string | null; quantity?: number | null };
type RawOrder = { id: number; managerComment?: string | null; clientComment?: string | null; products?: RawProduct[] | null };

function parseProducts(products: RawProduct[] | null | undefined): OrderDetails['products'] {
  return (products ?? []).map((product) => ({ title: product.title ?? '', quantity: product.quantity ?? 1 }));
}

/** Keeps only the products and the comments of the orders of a Sitniks page (the rest of an order holds personal and payment data). */
export function parseOrderDetails(body: unknown): OrderDetails[] {
  const items = typeof body === 'object' && body !== null ? Reflect.get(body, 'data') : undefined;
  if (!Array.isArray(items)) throw new Error('Sitniks order response has an unexpected shape');
  return (items as RawOrder[]).map((item) => ({
    id: item.id,
    managerComment: item.managerComment?.trim() ?? '',
    clientComment: item.clientComment?.trim() ?? '',
    products: parseProducts(item.products),
  }));
}
