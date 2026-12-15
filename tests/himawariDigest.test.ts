import { describe, expect, it } from 'vitest';

import type { OrderDetails } from '@/types/OrderDetails';

import { buildHimawariDigest, findHimawariOrders } from '@/digest/buildHimawariDigest';
import { parseOrderDetails } from '@/sitniks/parseOrderDetails';

const HIMAWARI_TITLE = "HIMAWARI рюкзак-сумка об'ємн карм попереду чорний текстиль 9001-01 BLACK - 0C-00028882 Варіація - HIMAWARI рюкзак-сумка 9001-01 BLACK";
const BALINA_TITLE = 'BALINA клатч довгий чорний пітон шкіра Y2491-E BLACK - 0C-00038921 Варіація - BALINA клатч';

function order(id: number, title: string, extras: { comment?: string; quantity?: number } = {}): OrderDetails {
  const { comment = '', quantity = 1 } = extras;
  return { id, managerComment: comment, clientComment: '', products: [{ title, quantity }] };
}

describe('parseOrderDetails', () => {
  it('keeps the products and the comments only', () => {
    const page = { 'data': [{ id: 5, managerComment: ' инста ', clientComment: null, products: [{ title: 'A', quantity: 2, price: 100 }], client: { phone: '+380' } }] };
    expect(parseOrderDetails(page)).toEqual([{ id: 5, managerComment: 'инста', clientComment: '', products: [{ title: 'A', quantity: 2 }] }]);
  });
});

describe('findHimawariOrders', () => {
  it('finds the orders with a Himawari bag by any spelling of the name', () => {
    const found = findHimawariOrders([order(1, HIMAWARI_TITLE), order(2, BALINA_TITLE), order(3, 'Химовари рюкзак')]);
    expect(found.map((item) => item.id)).toEqual([1, 3]);
  });
});

describe('buildHimawariDigest', () => {
  it('counts the bags, lists each order with its comment and says nothing was found about Poland', () => {
    const text = buildHimawariDigest({ date: '2026-12-14', orders: [order(9980066, HIMAWARI_TITLE, { comment: 'инста др 01.11' }), order(9973023, BALINA_TITLE)], missing: [] });
    expect(text).toBe(
      [
        'Химовари · Инстаграм 2 · 14.12.2026',
        '',
        'Продано: 1 шт.',
        "• 9980066 — HIMAWARI рюкзак-сумка об'ємн карм попереду чорний текстиль 9001-01 BLACK",
        '   Комментарий: инста др 01.11',
        'Польша / за кордон: в комментариях упоминаний нет.',
      ].join('\n'),
    );
  });

  it('points out the orders whose comment mentions Poland or abroad', () => {
    const text = buildHimawariDigest({ date: '2026-12-14', orders: [order(1, HIMAWARI_TITLE, { comment: 'Польша, отправка Новой почтой за кордон', quantity: 2 })], missing: [] });
    expect(text).toContain('Продано: 2 шт.');
    expect(text).toContain('⚠ Польша / за кордон: 1 — Польша, отправка Новой почтой за кордон');
  });

  it('says so when nothing was sold, and names the reports that are missing', () => {
    const text = buildHimawariDigest({ date: '2026-12-14', orders: [order(2, BALINA_TITLE)], missing: ['смена 2'] });
    expect(text).toBe('Химовари · Инстаграм 2 · 14.12.2026\n\nХимовари за этот день не продавали.\n\nНет данных: смена 2');
  });
});
