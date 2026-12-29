import { describe, expect, it, vi } from 'vitest';

import type { AppConfigService } from '@/config/AppConfigService';
import type { DaySnapshotService } from '@/snapshots/DaySnapshotService';
import type { ShiftSnapshotService } from '@/snapshots/ShiftSnapshotService';
import type { TelegramService } from '@/telegram/TelegramService';
import type { Chat } from '@/types/Chat';
import type { LeadCounts } from '@/types/LeadCounts';

import { buildAwaitingList } from '@/awaiting/buildAwaitingList';
import { ShiftNotices } from '@/jobs/ShiftNotices';
import { SnapshotJobs } from '@/jobs/SnapshotJobs';
import { LeadsService } from '@/leads/LeadsService';
import { mergeSecondShift } from '@/leads/mergeSecondShift';

const AWAITING = 'Очікуємо оплату або дані';

function chat(id: string, status: string, manager?: string): Chat {
  return { id, status, initialSource: 'instagram', assignedManagerName: manager, lastMessageCreatedAt: '2026-12-28T10:00:00.000Z' };
}

const CHATS = [chat('a1', AWAITING, 'Оля'), chat('b1', AWAITING, 'Ира'), chat('b2', AWAITING, 'Ира'), chat('c1', AWAITING), chat('d1', 'Новий', 'Оля'), chat('e1', AWAITING, 'Чужая')];

describe('the chats behind the awaiting payment number', () => {
  it('are the ones counted in it, with their managers, and follow the second shift managers', () => {
    const direct = new LeadsService().countLeads(CHATS, ['Оля', 'Ира']);
    const merged = mergeSecondShift({ direct, bothShifts: new LeadsService().countLeads(CHATS) });
    expect(merged.awaitingChats?.map((item) => item.id)).toEqual(['a1', 'b1', 'b2', 'c1']);
    expect(merged.awaitingChats).toHaveLength(merged.awaitingPayment ?? 0);
  });
});

describe('buildAwaitingList', () => {
  it('puts the ids under their managers, the longest list first', () => {
    const { awaitingChats = [] } = new LeadsService().countLeads(CHATS, ['Оля', 'Ира']);
    expect(buildAwaitingList({ date: '2026-12-28', shift: 2, chats: awaitingChats })).toBe(
      'Реквизиты отправлены, но не оплачены\nСмена 2 · 28.12.2026 · чатов: 4\n\nИра: 2\nb1\nb2\n\nОля: 1\na1\n\nБез менеджера: 1\nc1',
    );
  });

  it('says so when every client has paid', () => {
    expect(buildAwaitingList({ date: '2026-12-28', shift: 1, chats: [] })).toContain('Таких чатов нет.');
  });
});

type Fakes = { jobs: SnapshotJobs; events: string[]; toUser: { userId: number; text: string }[] };

function build(collectShift: () => Promise<LeadCounts>): Fakes {
  const events: string[] = [];
  const toUser: { userId: number; text: string }[] = [];
  const telegram = {
    sendToUser: vi.fn((request: { userId: number; text: string }) => {
      events.push('list');
      return Promise.resolve(toUser.push(request));
    }),
    sendToReportChat: vi.fn((text: string) => Promise.resolve(events.push(text.split('\n')[0]))),
  } as unknown as TelegramService;
  const notices = new ShiftNotices(telegram, { config: { salesHeadUserId: 77 } } as unknown as AppConfigService);
  const shifts = { collectShift: vi.fn(collectShift) } as unknown as ShiftSnapshotService;
  const days = { collectDay: vi.fn(() => Promise.resolve(events.push('day'))) } as unknown as DaySnapshotService;
  return { jobs: new SnapshotJobs(shifts, days, notices), events, toUser };
}

describe('the list of unpaid chats after a shift', () => {
  it('goes to the head of sales after each shift, after the day count for the second one', async () => {
    const fakes = build(() => Promise.resolve(new LeadsService().countLeads(CHATS)));
    await fakes.jobs.snapshotFirstShift();
    await fakes.jobs.snapshotSecondShift();
    expect(fakes.events).toEqual(['list', 'day', 'list']);
    expect(fakes.toUser[0]).toMatchObject({ userId: 77 });
    expect(fakes.toUser[0].text).toContain('Смена 1');
    expect(fakes.toUser[1].text).toContain('Смена 2');
  });

  it('is not sent when the shift could not be counted; the reports group is told instead', async () => {
    vi.useFakeTimers();
    const fakes = build(() => Promise.reject(new Error('Sitniks down')));
    const run = fakes.jobs.snapshotFirstShift();
    await vi.runAllTimersAsync();
    await run;
    vi.useRealTimers();
    expect(fakes.toUser).toEqual([]);
    expect(fakes.events[0]).toContain('Не удалось зафиксировать лиды за смену 1');
  });
});
