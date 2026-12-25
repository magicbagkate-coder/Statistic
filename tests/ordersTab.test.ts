import { describe, expect, it, vi } from 'vitest';

import type { OrdersSheetsClient } from '@/sheets/OrdersSheetsClient';

import { batchOrderIds } from '@/orders/batchOrderIds';
import { parseLiveOrders } from '@/orders/parseLiveOrders';
import { buildListedOrders } from '@/report/buildListedOrders';
import { OrdersTabWriter } from '@/sheets/OrdersTabWriter';

const BATCH = { date: '2026-12-07', shift: 1 as const, leader: 'Оля', parts: [{ messageId: 1, orderIds: [9817285, 9817454, 9999999] }], lastMessageAt: 0 };
const ORDERS = [
  { id: 9817454, channel: 'Instagram 1 аккаунт' },
  { id: 9817285, channel: 'Інстаграм 2 аккаунт' },
];

describe('buildListedOrders', () => {
  it('lists the orders in the order of the list, each with its source, and names the ones Sitniks does not know', () => {
    expect(buildListedOrders({ orderIds: batchOrderIds(BATCH), orders: ORDERS })).toEqual([
      { id: 9817285, source: 'Інстаграм 2 аккаунт' },
      { id: 9817454, source: 'Инста 1' },
      { id: 9999999, source: 'Не найдены в Sitniks' },
    ]);
  });

  it('puts the given SMM next to every order, as the live stream orders do', () => {
    const listed = buildListedOrders({ orderIds: [9817454], orders: ORDERS, smm: 'Прямой эфир' });
    expect(listed).toEqual([{ id: 9817454, source: 'Инста 1', smm: 'Прямой эфир' }]);
  });
});

describe('parseLiveOrders with order numbers', () => {
  it('keeps the numbers written under the live stream count and leaves out the ones under the exchange count', () => {
    const text = '07.12\nАлина\n\nПрямой эфир - 3 заказа\n\n9705777\n9831392\n9834214';
    expect(parseLiveOrders(text, '2026')).toEqual({ count: 3, date: '2026-12-07', orderIds: [9705777, 9831392, 9834214] });
    const mixed = '07.12\nПрямой эфир - 1 заказ\n9705777\nОбмен - 1 заказ\n9663948';
    expect(parseLiveOrders(mixed, '2026')?.orderIds).toEqual([9705777]);
  });
});

type Written = { range: string; values: (string | number)[][] };
type Tab = { writer: OrdersTabWriter; written: Written[]; calls: string[]; ensured: number[] };

/** A fake table: `rows` are the rows already on the tab (date and order number), `created` says the tab is new. */
function build(rows: (string | number)[][], created = false): Tab {
  const written: Written[] = [];
  const calls: string[] = [];
  const ensured: number[] = [];
  const client = {
    ensureRows: vi.fn((request: { lastRow: number }) => Promise.resolve(ensured.push(request.lastRow))),
    findOrAddSheet: vi.fn(() => Promise.resolve({ title: 'заказы', sheetId: 5, created })),
    writeValues: vi.fn((request: Written) => Promise.resolve(written.push(request))),
    batchUpdate: vi.fn((requests: unknown[]) => Promise.resolve(calls.push(`format ${requests.length}`))),
    readValues: vi.fn(() => Promise.resolve(rows)),
  } as unknown as OrdersSheetsClient;
  return { writer: new OrdersTabWriter(client), written, calls, ensured };
}

const REPORT = { date: '2026-12-07', listedOrders: [{ id: 1, source: 'Инста 1' }, { id: 2, source: 'ФБ 2' }] };

describe('OrdersTabWriter', () => {
  it('writes one row per order below the rows there: the date, the number, the source and empty SMM and Reels link cells', async () => {
    const { writer, written } = build([[46363, 9]]);
    await writer.writeOrders(REPORT);
    expect(written).toEqual([{ range: "'заказы'!A3", values: [[46363, 1, 'Инста 1', '', ''], [46363, 2, 'ФБ 2', '', '']] }]);
  });

  it('makes sure the tab has a row for every order before writing, the empty separator row included', async () => {
    const same = build([[46363, 9]]);
    await same.writer.writeOrders(REPORT);
    expect(same.ensured).toEqual([4]);
    const next = build([[46363, 9]]);
    await next.writer.writeOrders({ ...REPORT, date: '2026-12-08' });
    expect(next.ensured).toEqual([5]);
  });

  it('writes the SMM that comes with an order, "Прямой эфир" for the live stream orders', async () => {
    const { writer, written } = build([]);
    await writer.writeOrders({ date: '2026-12-07', listedOrders: [{ id: 5, source: 'Инста 1', smm: 'Прямой эфир' }] });
    expect(written[0].values).toEqual([[46363, 5, 'Инста 1', 'Прямой эфир', '']]);
  });

  it('leaves an empty row between one date and the next, and none inside a date', async () => {
    const next = build([[46363, 9]]);
    await next.writer.writeOrders({ ...REPORT, date: '2026-12-08' });
    expect(next.written[0]).toMatchObject({ range: "'заказы'!A3" });
    expect(next.written[0].values).toHaveLength(3);
    expect(next.written[0].values[0]).toEqual(['', '', '', '', '']);
    const same = build([[46363, 9]]);
    await same.writer.writeOrders(REPORT);
    expect(same.written[0].values).toHaveLength(2);
  });

  it('does not format the empty separator row', async () => {
    const next = build([[46363, 9]]);
    await next.writer.writeOrders({ ...REPORT, date: '2026-12-08' });
    const [request] = (next.writer as unknown as { client: { batchUpdate: { mock: { calls: { startRowIndex: number }[][][] } } } }).client.batchUpdate.mock.calls[0][0] as unknown as {
      repeatCell: { range: { startRowIndex: number; endRowIndex: number } };
    }[];
    expect(request.repeatCell.range).toMatchObject({ startRowIndex: 3, endRowIndex: 5 });
  });

  it('skips the orders already on the tab, so a report sent again does not double them', async () => {
    const part = build([[46363, 1]]);
    await part.writer.writeOrders(REPORT);
    expect(part.written[0].values).toEqual([[46363, 2, 'ФБ 2', '', '']]);
    const all = build([[46363, 1], [46363, 2]]);
    await all.writer.writeOrders(REPORT);
    expect(all.written).toEqual([]);
  });

  it('writes the header and the tab format only when the tab was just created, and formats the new rows every time', async () => {
    const fresh = build([], true);
    await fresh.writer.writeOrders(REPORT);
    expect(fresh.written[0].range).toBe("'заказы'!A1");
    expect(fresh.calls).toEqual(['format 7', 'format 3']);
    const old = build([]);
    await old.writer.writeOrders(REPORT);
    expect(old.calls).toEqual(['format 3']);
  });

  it('does nothing for a report without a list of orders', async () => {
    const { writer, written, calls } = build([]);
    await writer.writeOrders({ date: '2026-12-07' });
    expect(written).toEqual([]);
    expect(calls).toEqual([]);
  });
});
