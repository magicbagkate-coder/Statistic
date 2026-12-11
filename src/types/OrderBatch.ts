import type { OrderPart } from '@/types/OrderPart';
import type { ShiftNumber } from '@/types/ShiftNumber';

export type OrderBatch = {
  date: string;
  shift: ShiftNumber;
  leader: string;
  parts: OrderPart[];
  lastMessageAt: number;
  /** How many times the report of this batch failed, and when it is tried again; absent until the first failure. */
  failures?: number;
  retryAt?: number;
};
