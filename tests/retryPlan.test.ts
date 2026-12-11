import { describe, expect, it, vi } from 'vitest';

import type { MessageLogStore } from '@/storage/MessageLogStore';
import type { StateStore } from '@/storage/StateStore';
import type { TelegramService } from '@/telegram/TelegramService';
import type { AgentState } from '@/types/AgentState';
import type { OrderBatch } from '@/types/OrderBatch';

import { OrderIntakeService } from '@/orders/OrderIntakeService';
import { isDue, MAX_REPORT_TRIES, postponed, RETRY_PAUSE_MS } from '@/orders/retryPlan';
import { QUIET_PERIOD_MS, splitReadyBatches } from '@/orders/splitReadyBatches';

const BATCH: OrderBatch = { date: '2026-12-11', shift: 1, leader: 'Алина', parts: [{ messageId: 1, orderIds: [9910685], unnumbered: [] }], lastMessageAt: 1000 };
const NOW = 5_000_000;

describe('retryPlan', () => {
  it('counts the failures and sets the time of the next try', () => {
    expect(postponed({ item: BATCH, now: NOW })).toMatchObject({ failures: 1, retryAt: NOW + RETRY_PAUSE_MS });
    expect(postponed({ item: { ...BATCH, failures: 2 }, now: NOW })?.failures).toBe(3);
  });

  it('gives up after the last try', () => {
    expect(postponed({ item: { ...BATCH, failures: MAX_REPORT_TRIES - 1 }, now: NOW })).toBeUndefined();
  });

  it('is due until a pause is set and after it passes', () => {
    expect(isDue(BATCH, NOW)).toBe(true);
    expect(isDue({ ...BATCH, retryAt: NOW + 1 }, NOW)).toBe(false);
    expect(isDue({ ...BATCH, retryAt: NOW }, NOW)).toBe(true);
  });

  it('keeps a batch with a pause out of the ready ones until the pause is over', () => {
    const waiting = { ...BATCH, failures: 1, retryAt: NOW + RETRY_PAUSE_MS };
    expect(splitReadyBatches([waiting], NOW).ready).toEqual([]);
    expect(splitReadyBatches([waiting], NOW + RETRY_PAUSE_MS).ready).toEqual([waiting]);
    expect(NOW - BATCH.lastMessageAt).toBeGreaterThan(QUIET_PERIOD_MS);
  });
});

function buildIntake(state: AgentState): { intake: OrderIntakeService; saved: AgentState[] } {
  const saved: AgentState[] = [];
  const stateStore = { load: vi.fn(() => Promise.resolve(state)), save: vi.fn((next: AgentState) => Promise.resolve(saved.push(next))) } as unknown as StateStore;
  const intake = new OrderIntakeService({} as TelegramService, stateStore, {} as MessageLogStore);
  return { intake, saved };
}

const STATE: AgentState = { offset: 0, batches: [BATCH], liveOrders: [], exchanges: [], tiktok: [], reminders: [] };

describe('OrderIntakeService.postponeBatch', () => {
  it('keeps the failed batch in the state with its pause', async () => {
    const { intake, saved } = buildIntake(STATE);
    expect(await intake.postponeBatch({ batch: BATCH, now: NOW })).toBe(true);
    expect(saved[0].batches).toEqual([{ ...BATCH, failures: 1, retryAt: NOW + RETRY_PAUSE_MS }]);
  });

  it('says the tries are used up and leaves the state alone', async () => {
    const { intake, saved } = buildIntake(STATE);
    expect(await intake.postponeBatch({ batch: { ...BATCH, failures: MAX_REPORT_TRIES - 1 }, now: NOW })).toBe(false);
    expect(saved).toEqual([]);
  });
});
