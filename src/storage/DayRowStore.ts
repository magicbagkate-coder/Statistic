import { Injectable } from '@nestjs/common';

import type { LiveOrders } from '@/types/LiveOrders';
import type { WrittenCounts } from '@/types/WrittenCounts';

import { StateStore } from '@/storage/StateStore';

/** Knows what the service manager has written for a day so far. */
@Injectable()
export class DayRowStore {
  constructor(private readonly stateStore: StateStore) {}

  /** The exchange and TikTok orders written for the day so far, quiet or not: a day report sent at the deadline must not miss them. */
  async writtenCounts(date: string): Promise<WrittenCounts> {
    const state = await this.stateStore.load();
    const sumOf = (items: LiveOrders[]): number => items.filter((item) => item.date === date).reduce((sum, item) => sum + item.count, 0);
    return { exchanges: sumOf(state.exchanges), tiktok: sumOf(state.tiktok) };
  }
}
