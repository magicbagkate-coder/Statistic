import type { OrderDetails } from '@/types/OrderDetails';

import { DIGEST_TEXTS } from '@/digest/digestTexts';
import { formatDate } from '@/report/formatReport';

const HIMAWARI_PATTERN = /himawari|химавар|хімавар|химовар|хімовар/i;
const ABROAD_PATTERN = /польш|польщ|poland|polska|кордон|заграни|за границ|міжнародн|международн/i;
const TITLE_END = ' - 0C-';

type HimawariOrder = { id: number; products: OrderDetails['products']; comment: string };

function joinComments(order: OrderDetails): string {
  return [order.managerComment, order.clientComment].filter((text) => text !== '').join(' / ');
}

/** The orders that hold a Himawari bag, each with only its Himawari products. */
export function findHimawariOrders(orders: OrderDetails[]): HimawariOrder[] {
  return orders
    .map((order) => ({ id: order.id, products: order.products.filter((product) => HIMAWARI_PATTERN.test(product.title)), comment: joinComments(order) }))
    .filter((order) => order.products.length > 0);
}

/** The name of a product without the code and the variation Sitniks adds after it. */
function shortTitle(title: string): string {
  return title.split(TITLE_END)[0].trim();
}

function describeOrder(order: HimawariOrder): string[] {
  const products = order.products.map((product) => (product.quantity > 1 ? `${shortTitle(product.title)} × ${product.quantity}` : shortTitle(product.title)));
  const lines = [`• ${order.id} — ${products.join('; ')}`];
  return order.comment ? [...lines, `   ${DIGEST_TEXTS.comment}: ${order.comment}`] : lines;
}

function describeAbroad(orders: HimawariOrder[]): string {
  const abroad = orders.filter((order) => ABROAD_PATTERN.test(order.comment));
  if (abroad.length === 0) return DIGEST_TEXTS.abroadNone;
  return abroad.map((order) => `${DIGEST_TEXTS.abroadFound}: ${order.id} — ${order.comment}`).join('\n');
}

/** The morning digest of one day: how many Himawari bags the second Instagram account sold, the orders with their comments and the mentions of Poland or abroad. */
export function buildHimawariDigest(request: { date: string; orders: OrderDetails[]; missing: string[] }): string {
  const { date, orders, missing } = request;
  const himawari = findHimawariOrders(orders);
  const count = himawari.reduce((sum, order) => sum + order.products.reduce((inner, product) => inner + product.quantity, 0), 0);
  const head = `${DIGEST_TEXTS.title} · ${formatDate(date)}`;
  const body = himawari.length === 0 ? [DIGEST_TEXTS.nothingSold] : [`${DIGEST_TEXTS.sold}: ${count} ${DIGEST_TEXTS.pieces}`, ...himawari.flatMap(describeOrder), describeAbroad(himawari)];
  const gaps = missing.length > 0 ? [`${DIGEST_TEXTS.noData}: ${missing.join(', ')}`] : [];
  return [head, '', ...body, ...(gaps.length > 0 ? ['', ...gaps] : [])].join('\n');
}
