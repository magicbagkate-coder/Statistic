import { describe, expect, it } from 'vitest';

import type { Chat } from '@/types/Chat';
import type { LeadCounts } from '@/types/LeadCounts';

import { capitalizeName } from '@/common/capitalizeName';
import { normalizePersonName } from '@/common/normalizePersonName';
import { countStaffTags } from '@/leads/countStaffTags';
import { buildShiftReport } from '@/report/buildShiftReport';
import { buildStaffLines } from '@/report/buildStaffLines';
import { formatReport } from '@/report/formatReport';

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
    chat(['СЖеня', 'Заказ Женя', 'Заказ Женя']),
    chat(['Эфир заказ', 'Реклама Хімаварі', 'склад Раса', 'ММарія']),
    chat(['САлина', 'РАлина']),
    chat([]),
  ];
  const find = (name: string): unknown => countStaffTags(chats).find((entry) => entry.name === name);

  it('counts the chats a leader or a senior manager took into work, once per chat', () => {
    expect(find('оля')).toEqual({ name: 'оля', taken: 2, orders: 1 });
    expect(find('женя')).toEqual({ name: 'женя', taken: 2, orders: 1 });
    expect(find('алина')).toEqual({ name: 'алина', taken: 1, orders: 0 });
  });

  it('counts the manager tag of a senior manager who carries it ("МВиолетта")', () => {
    expect(countStaffTags([chat(['МВиолетта']), chat(['СВиолетта', 'МВиолетта'])])).toEqual([{ name: 'виолетта', taken: 2, orders: 0 }]);
  });

  it('counts both tags of Наташа, "РНаташа" and "Наталія Попович", once per chat', () => {
    const chats = [chat(['РНаташа']), chat(['Наталія Попович']), chat(['РНаташа', 'Наталія Попович'])];
    expect(countStaffTags(chats)).toEqual([{ name: 'наташа', taken: 3, orders: 0 }]);
  });

  it('gives the live stream orders to nobody', () => {
    expect(countStaffTags([chat(['Эфир заказ'])])).toEqual([]);
  });
});

const LEADS: LeadCounts = {
  leads: 100,
  target: 40,
  facebook: 0,
  newBot: 0,
  bySource: [],
  staff: [
    { name: 'алина', taken: 34, orders: 7 },
    { name: 'женя', taken: 17, orders: 2 },
  ],
  seniors: ['Женя', 'Аліна', 'Эля'],
};

describe('buildStaffLines', () => {
  it('shows the leader from the caption and the senior managers of the shift, the leader only once', () => {
    expect(buildStaffLines({ leader: 'Алина', leads: LEADS })).toEqual([
      { role: 'leader', name: 'Алина', taken: 34, orders: 7 },
      { role: 'senior', name: 'Женя', taken: 17, orders: 2 },
      { role: 'senior', name: 'Эля', taken: 0, orders: 0 },
    ]);
  });

  it('shows no lines for a snapshot taken before the tags were counted', () => {
    expect(buildStaffLines({ leader: 'Алина', leads: { ...LEADS, staff: undefined } })).toEqual([]);
  });

  it('shows only the senior managers when the caption names no leader', () => {
    expect(buildStaffLines({ leader: '', leads: LEADS }).map((line) => line.name)).toEqual(['Женя', 'Аліна', 'Эля']);
  });
});

describe('formatReport with the staff lines', () => {
  const batch = { date: '2026-12-03', shift: 1 as const, leader: 'Алина', parts: [{ messageId: 1, orderIds: [1] }], lastMessageAt: 0 };
  const report = buildShiftReport({ batch, leads: LEADS, orders: [{ id: 1, channel: 'Вайбер' }] });

  it('puts them at the bottom, after the sources', () => {
    const lines = formatReport(report).split('\n');
    expect(lines.slice(-4)).toEqual(['', 'Руководитель Алина: в работе 34 · заказов 7', 'Старший Женя: в работе 17 · заказов 2', 'Старший Эля: в работе 0 · заказов 0']);
  });
});
