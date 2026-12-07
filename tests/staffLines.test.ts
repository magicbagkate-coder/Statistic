import { describe, expect, it } from 'vitest';

import type { Chat } from '@/types/Chat';
import type { LeadCounts } from '@/types/LeadCounts';

import { capitalizeName } from '@/common/capitalizeName';
import { normalizePersonName } from '@/common/normalizePersonName';
import { countOrderOwners, countUntaggedOrders } from '@/leads/countOrderOwners';
import { countStaffTags } from '@/leads/countStaffTags';
import { buildShiftReport } from '@/report/buildShiftReport';
import { buildStaffLines } from '@/report/buildStaffLines';
import { formatReport } from '@/report/formatReport';
import { parseChatBody } from '@/sitniks/parseChatBody';
import { parseOrderPage } from '@/sitniks/parseOrderPage';

function chat(tags: string[]): Chat {
  return { status: 'Новий', initialSource: 'instagram', lastMessageCreatedAt: '2026-12-03T10:00:00Z', tags };
}

describe('capitalizeName', () => {
  it('writes a name from the schedule in capitals the usual way', () => {
    expect(capitalizeName('НАТАША')).toBe('Наташа');
    expect(capitalizeName('Аня')).toBe('Аня');
  });
});

describe('normalizePersonName', () => {
  it('writes the same person the same way in the schedule, a caption and a tag', () => {
    expect(normalizePersonName('Аліна старшая смены')).toBe('алина');
    expect(normalizePersonName('Алина')).toBe('алина');
    expect(normalizePersonName('Оля Шульц')).toBe('оля');
  });
});

describe('countStaffTags', () => {
  const chats = [
    chat(['НБ', 'РОля', 'СЖеня']),
    chat(['РОля', 'Заказ Оля']),
    chat(['СЖеня', 'Заказ Женя']),
    chat(['Эфир заказ', 'Реклама Хімаварі', 'склад Раса', 'ММарія']),
    chat(['САлина', 'РАлина']),
    chat([]),
  ];
  const find = (name: string): unknown => countStaffTags(chats).find((entry) => entry.name === name);

  it('counts the chats a leader or a senior manager took into work, once per chat', () => {
    expect(find('оля')).toEqual({ name: 'оля', taken: 2 });
    expect(find('женя')).toEqual({ name: 'женя', taken: 2 });
    expect(find('алина')).toEqual({ name: 'алина', taken: 1 });
  });

  it('counts the manager tag of a senior manager who carries it ("МВиолетта")', () => {
    expect(countStaffTags([chat(['МВиолетта']), chat(['СВиолетта', 'МВиолетта'])])).toEqual([{ name: 'виолетта', taken: 2 }]);
  });

  it('counts both tags of Наташа, "РНаташа" and "Наталія Попович", once per chat', () => {
    const chats = [chat(['РНаташа']), chat(['Наталія Попович']), chat(['РНаташа', 'Наталія Попович'])];
    expect(countStaffTags(chats)).toEqual([{ name: 'наташа', taken: 3 }]);
  });

  it('does not take the "Заказ …" and live stream tags for taking into work', () => {
    expect(countStaffTags([chat(['Эфир заказ', 'Заказ Алина'])])).toEqual([]);
  });
});

describe('countOrderOwners', () => {
  it('counts the orders of each person by the "Заказ …" tag of the chat of the order, never more than the orders', () => {
    const orderTags = [['НБ', 'Заказ Наташа'], ['Заказ Женя', 'РОля'], ['Заказ Женя'], ['Эфир заказ'], [], ['Заказ Наташа', 'Заказ Наташа']];
    expect(countOrderOwners(orderTags)).toEqual([
      { name: 'наташа', orders: 2 },
      { name: 'женя', orders: 2 },
    ]);
  });
});

describe('countUntaggedOrders', () => {
  it('counts the orders with no "Заказ …" tag, leaving out the live stream orders and counting unreadable chats', () => {
    const orderTags = [['Заказ Наташа'], ['НБ', 'РОля'], ['Эфир заказ'], [], ['Заказ Женя', 'Эфир заказ']];
    expect(countUntaggedOrders(orderTags)).toBe(2);
  });
});

describe('Sitniks answers', () => {
  it('keeps the chat of an order', () => {
    const items = [{ id: 9813671, chatId: '6a1d70cca96a9df8bd158fc8', salesChannel: { title: 'Instagram 1 аккаунт' } }, { id: 5 }];
    expect(parseOrderPage(Object.fromEntries([['data', items]]))).toEqual([
      { id: 9813671, channel: 'Instagram 1 аккаунт', chatId: '6a1d70cca96a9df8bd158fc8' },
      { id: 5, channel: '', chatId: undefined },
    ]);
  });

  it('reads one chat, wrapped in "data" or not', () => {
    expect(parseChatBody(Object.fromEntries([['data', { id: 'a', tags: ['НБ'] }]])).tags).toEqual(['НБ']);
    expect(parseChatBody({ id: 'a', tags: ['ФБ'] }).tags).toEqual(['ФБ']);
    expect(() => parseChatBody({ statusCode: 404 })).toThrow();
  });
});

const LEADS: LeadCounts = {
  leads: 100,
  target: 40,
  facebook: 0,
  newBot: 0,
  bySource: [],
  staff: [
    { name: 'алина', taken: 34 },
    { name: 'женя', taken: 17 },
  ],
  seniors: ['Женя', 'Аліна', 'Эля'],
};

const OWNERS = [
  { name: 'алина', orders: 7 },
  { name: 'женя', orders: 2 },
];

describe('buildStaffLines', () => {
  it('shows the leader from the caption and the senior managers of the shift, the leader only once', () => {
    expect(buildStaffLines({ leader: 'Алина', leads: LEADS, owners: OWNERS })).toEqual([
      { role: 'leader', name: 'Алина', taken: 34, orders: 7 },
      { role: 'senior', name: 'Женя', taken: 17, orders: 2 },
      { role: 'senior', name: 'Эля', taken: 0, orders: 0 },
    ]);
  });

  it('shows no lines for a snapshot taken before the tags were counted', () => {
    expect(buildStaffLines({ leader: 'Алина', leads: { ...LEADS, staff: undefined }, owners: OWNERS })).toEqual([]);
  });

  it('shows only the senior managers when the caption names no leader', () => {
    expect(buildStaffLines({ leader: '', leads: LEADS, owners: OWNERS }).map((line) => line.name)).toEqual(['Женя', 'Аліна', 'Эля']);
  });
});

describe('formatReport with the staff lines', () => {
  const batch = { date: '2026-12-03', shift: 1 as const, leader: 'Алина', parts: [{ messageId: 1, orderIds: [1] }], lastMessageAt: 0 };
  const report = buildShiftReport({ batch, leads: LEADS, orders: [{ id: 1, channel: 'Вайбер' }], owners: OWNERS });

  it('puts them at the bottom, after the sources', () => {
    const lines = formatReport(report).split('\n');
    expect(lines.slice(-4)).toEqual(['', 'Руководитель Алина: в работе 34 · заказов 7', 'Старший Женя: в работе 17 · заказов 2', 'Старший Эля: в работе 0 · заказов 0']);
  });

  it('ends with the orders without a tag when there are some, and says nothing about them when there are none', () => {
    const withUntagged = buildShiftReport({ batch, leads: LEADS, orders: [{ id: 1, channel: 'Вайбер' }], owners: OWNERS, untaggedOrders: 1 });
    expect(formatReport(withUntagged).split('\n').at(-1)).toBe('Заказов без тега «Заказ …»: 1');
    const noneUntagged = buildShiftReport({ batch, leads: LEADS, orders: [{ id: 1, channel: 'Вайбер' }], owners: OWNERS, untaggedOrders: 0 });
    expect(formatReport(noneUntagged)).not.toContain('без тега');
  });
});
