import type { AwaitingChat } from '@/types/AwaitingChat';
import type { ShiftNumber } from '@/types/ShiftNumber';

import { AWAITING_TEXTS } from '@/awaiting/awaitingTexts';
import { formatDate } from '@/report/formatReport';

/** The chat ids by their managers, the manager with the most chats first. */
function groupByManager(chats: AwaitingChat[]): [string, string[]][] {
  const groups = new Map<string, string[]>();
  for (const chat of chats) {
    const manager = chat.manager ?? AWAITING_TEXTS.noManager;
    groups.set(manager, [...(groups.get(manager) ?? []), chat.id]);
  }
  return [...groups].sort((first, second) => second[1].length - first[1].length);
}

/** The message for the head of sales after a shift: the ids of the chats that got the payment details but have not paid, under their managers. */
export function buildAwaitingList(request: { date: string; shift: ShiftNumber; chats: AwaitingChat[] }): string {
  const { date, shift, chats } = request;
  const head = [AWAITING_TEXTS.title, `${AWAITING_TEXTS.shift} ${shift} · ${formatDate(date)} · ${AWAITING_TEXTS.chats}: ${chats.length}`];
  const groups = groupByManager(chats).flatMap(([manager, ids]) => ['', `${manager}: ${ids.length}`, ...ids]);
  const body = chats.length === 0 ? ['', AWAITING_TEXTS.empty] : groups;
  return [...head, ...body].join('\n');
}
