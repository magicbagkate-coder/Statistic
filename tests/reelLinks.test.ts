import { describe, expect, it, vi } from 'vitest';

import type { OrdersSheetsClient } from '@/sheets/OrdersSheetsClient';
import type { SitniksService } from '@/sitniks/SitniksService';
import type { ChatComment } from '@/types/ChatComment';

import { pickReelLink } from '@/reels/pickReelLink';
import { ReelLinksService } from '@/reels/ReelLinksService';
import { parseChatComments } from '@/sitniks/parseChatComments';

const REEL = 'https://www.instagram.com/reel/AAA/';
const POST = 'https://www.instagram.com/p/BBB/';
const ORDER_TIME = '2026-12-15T10:00:00.000Z';

describe('parseChatComments', () => {
  it('reads the time and the post link of each comment, and an empty post gives an empty link', () => {
    const body = { 'data': [{ createdAt: '2026-12-15T09:00:00.000Z', post: { link: REEL } }, { createdAt: '2026-12-15T08:00:00.000Z', post: {} }] };
    expect(parseChatComments(body)).toEqual([
      { createdAt: '2026-12-15T09:00:00.000Z', postLink: REEL },
      { createdAt: '2026-12-15T08:00:00.000Z', postLink: '' },
    ]);
  });

  it('refuses an answer of an unexpected shape', () => {
    expect(() => parseChatComments({ error: 'x' })).toThrow('unexpected shape');
  });
});

describe('pickReelLink', () => {
  const comment = (createdAt: string, postLink: string): ChatComment => ({ createdAt, postLink });

  it('takes the Reels of the last comment before the order', () => {
    const comments = [comment('2026-12-15T09:00:00.000Z', REEL), comment('2026-12-14T09:00:00.000Z', POST)];
    expect(pickReelLink({ comments, orderCreatedAt: ORDER_TIME })).toBe(REEL);
  });

  it('ignores a comment written after the order', () => {
    const comments = [comment('2026-12-15T11:00:00.000Z', REEL)];
    expect(pickReelLink({ comments, orderCreatedAt: ORDER_TIME })).toBeUndefined();
  });

  it('gives nothing when the last comment has no post or its post is not a Reels', () => {
    expect(pickReelLink({ comments: [comment('2026-12-15T09:00:00.000Z', '')], orderCreatedAt: ORDER_TIME })).toBeUndefined();
    expect(pickReelLink({ comments: [comment('2026-12-15T09:00:00.000Z', POST)], orderCreatedAt: ORDER_TIME })).toBeUndefined();
    expect(pickReelLink({ comments: [], orderCreatedAt: ORDER_TIME })).toBeUndefined();
  });
});

type Written = { range: string; values: (string | number)[][] };

const DAY = 46371;

/** Rows of the tab: date, order number, source, SMM, link. */
function build(rows: (string | number)[][]): { service: ReelLinksService; written: Written[]; checked: string[] } {
  const written: Written[] = [];
  const client = {
    readValues: vi.fn(() => Promise.resolve(rows)),
    writeValues: vi.fn((request: Written) => Promise.resolve(written.push(request))),
  } as unknown as OrdersSheetsClient;
  const checked: string[] = [];
  const fetchComments = (chatId: string): Promise<ChatComment[]> => {
    checked.push(chatId);
    return chatId === 'broken' ? Promise.reject(new Error('boom')) : Promise.resolve([{ createdAt: '2026-12-15T09:00:00.000Z', postLink: REEL }]);
  };
  const sitniks = {
    fetchOrders: vi.fn((ids: number[]) => Promise.resolve(ids.map((id) => ({ id, channel: '', chatId: id === 2 ? 'broken' : `chat${id}`, createdAt: ORDER_TIME })))),
    fetchChatComments: fetchComments,
  } as unknown as SitniksService;
  return { service: new ReelLinksService(client, sitniks), written, checked };
}

describe('ReelLinksService', () => {
  it('writes the Reels link into the empty cell of an order of the day', async () => {
    const { service, written } = build([[DAY, 1, 'Инста 1', '', '']]);
    expect(await service.fillLinks('2026-12-15')).toBe(1);
    expect(written).toEqual([{ range: "'заказы'!E2", values: [[REEL]] }]);
  });

  it('leaves alone the orders of other days, the empty rows and the cells that are already filled', async () => {
    const rows = [[DAY - 1, 5, 'Инста 1', '', ''], ['', '', '', '', ''], [DAY, 6, 'Инста 1', '', 'https://own.link/'], [DAY, 7, 'Инста 1', '', '']];
    const { service, written, checked } = build(rows);
    expect(await service.fillLinks('2026-12-15')).toBe(1);
    expect(checked).toEqual(['chat7']);
    expect(written.map((item) => item.range)).toEqual(["'заказы'!E5"]);
  });

  it('goes on with the next orders when one order cannot be checked', async () => {
    const { service, written } = build([[DAY, 1, 'a', '', ''], [DAY, 2, 'b', '', ''], [DAY, 3, 'c', '', '']]);
    expect(await service.fillLinks('2026-12-15')).toBe(2);
    expect(written.map((item) => item.range)).toEqual(["'заказы'!E2", "'заказы'!E4"]);
  });
});
