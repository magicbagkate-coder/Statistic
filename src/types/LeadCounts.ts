import type { AwaitingChat } from '@/types/AwaitingChat';
import type { SourceCount } from '@/types/SourceCount';
import type { StaffTagCount } from '@/types/StaffTagCount';

export type LeadCounts = {
  leads: number;
  target: number;
  facebook: number;
  newBot: number;
  /** Leads in the "waiting for payment or data" status; absent in snapshots taken before it was counted. */
  awaitingPayment?: number;
  /** The chats behind that number; absent in snapshots taken before they were kept. */
  awaitingChats?: AwaitingChat[];
  bySource: SourceCount[];
  /** Set when the schedule did not match the managers tab and the shift was counted by the managers who actually had chats. */
  problems?: string[];
  /** The chats of the shift by the tags of the leader and the senior managers; absent in snapshots taken before the tags were counted. */
  staff?: StaffTagCount[];
  /** The senior managers the schedule puts on the shift, by their first names; empty when the schedule could not be read. */
  seniors?: string[];
};
