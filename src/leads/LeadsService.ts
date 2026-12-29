import { Injectable } from '@nestjs/common';

import type { Chat } from '@/types/Chat';
import type { LeadCounts } from '@/types/LeadCounts';
import type { ServiceCounts } from '@/types/ServiceCounts';
import type { SourceCount } from '@/types/SourceCount';

import { findSourceLabel } from '@/leads/leadSources';
import {
  AWAITING_PAYMENT_STATUS,
  FACEBOOK_STATUS,
  IGNORED_MANAGER_NAMES,
  LEAD_STATUSES,
  LIVE_STREAM_STATUS,
  NEW_BOT_STATUS,
  RETURNS_STATUS,
  SERVICE_MANAGER_NAME,
  SERVICE_REQUEST_STATUS,
  TARGET_STATUSES,
  TIKTOK_STATUS,
} from '@/leads/leadStatuses';

@Injectable()
export class LeadsService {
  /** Counts leads among chats of the given managers plus chats without a manager; without a manager list every chat counts. */
  countLeads(chats: Chat[], managerNames?: string[]): LeadCounts {
    const shiftChats = chats.filter((chat) => this.isShiftChat(chat, managerNames));
    const leads = shiftChats.filter((chat) => LEAD_STATUSES.has(chat.status));
    const target = leads.filter((chat) => TARGET_STATUSES.has(chat.status));
    const awaiting = leads.filter((chat) => chat.status === AWAITING_PAYMENT_STATUS);
    return {
      leads: leads.length,
      target: target.length,
      facebook: leads.filter((chat) => chat.status === FACEBOOK_STATUS).length,
      newBot: leads.filter((chat) => chat.status === NEW_BOT_STATUS).length,
      awaitingPayment: awaiting.length,
      awaitingChats: awaiting.map((chat) => ({ id: chat.id ?? '', manager: chat.assignedManagerName ?? undefined })),
      bySource: this.groupBySource(leads, target),
    };
  }

  /** The managers who actually have chats in the list, except the service manager and the accounts that never work a shift. */
  findResponders(chats: Chat[]): string[] {
    const names = chats.flatMap((chat) => (chat.assignedManagerName ? [chat.assignedManagerName] : []));
    return [...new Set(names)].filter((name) => name !== SERVICE_MANAGER_NAME && !IGNORED_MANAGER_NAMES.includes(name));
  }

  /** Counts the separate whole-day statuses: those of the service manager and the TikTok status of any manager. */
  countServiceLeads(chats: Chat[]): ServiceCounts {
    const own = chats.filter((chat) => chat.assignedManagerName === SERVICE_MANAGER_NAME);
    const countStatus = (status: string): number => own.filter((chat) => chat.status === status).length;
    return {
      liveStream: countStatus(LIVE_STREAM_STATUS),
      returns: countStatus(RETURNS_STATUS),
      serviceRequests: countStatus(SERVICE_REQUEST_STATUS),
      tiktok: chats.filter((chat) => chat.status === TIKTOK_STATUS).length,
    };
  }

  private isShiftChat(chat: Chat, managerNames?: string[]): boolean {
    if (!managerNames) return true;
    if (!chat.assignedManagerName) return true;
    return managerNames.includes(chat.assignedManagerName);
  }

  private groupBySource(leads: Chat[], target: Chat[]): SourceCount[] {
    const targetCounts = this.countBySource(target);
    return [...this.countBySource(leads)]
      .map(([source, count]) => ({ source, leads: count, target: targetCounts.get(source) ?? 0 }))
      .sort((first, second) => second.leads - first.leads);
  }

  private countBySource(chats: Chat[]): Map<string, number> {
    const counts = new Map<string, number>();
    for (const chat of chats) {
      const source = findSourceLabel(chat);
      counts.set(source, (counts.get(source) ?? 0) + 1);
    }
    return counts;
  }
}
