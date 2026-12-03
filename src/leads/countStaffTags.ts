import type { Chat } from '@/types/Chat';
import type { StaffTagCount } from '@/types/StaffTagCount';

import { normalizePersonName } from '@/common/normalizePersonName';
import { STAFF_TAG_ALIASES } from '@/leads/leadStatuses';

/** "Р…" is a leader, "С…" a senior manager and "М…" a manager who took the chat into work: "РОля", "СЖеня", "МВиолетта" (a senior manager may carry either of them). */
const TAKEN_TAG = /^[РСМ](\p{L}.*)$/u;
/** "Заказ Алина": the chat was made into an order by that person. "Эфир заказ" does not start with the word and belongs to nobody. */
const ORDER_TAG = /^Заказ\s+(.+)$/iu;

function namesIn(tags: string[], pattern: RegExp): Set<string> {
  const names = new Set<string>();
  for (const tag of tags) {
    const name = pattern.exec(tag.trim())?.[1];
    if (name) names.add(normalizePersonName(name));
  }
  return names;
}

function aliasNames(tags: string[]): string[] {
  return STAFF_TAG_ALIASES.filter((alias) => tags.some((tag) => tag.trim() === alias.tag)).map((alias) => alias.name);
}

/** For each person named in the tags of the chats: in how many chats they took the chat into work and in how many they made an order. A chat counts once per person. */
export function countStaffTags(chats: Chat[]): StaffTagCount[] {
  const counts = new Map<string, StaffTagCount>();
  const add = (request: { name: string; field: 'taken' | 'orders' }): void => {
    const { name, field } = request;
    const entry = counts.get(name) ?? { name, taken: 0, orders: 0 };
    counts.set(name, { ...entry, [field]: entry[field] + 1 });
  };
  for (const chat of chats) {
    const tags = chat.tags ?? [];
    for (const name of new Set([...namesIn(tags, TAKEN_TAG), ...aliasNames(tags)])) add({ name, field: 'taken' });
    for (const name of namesIn(tags, ORDER_TAG)) add({ name, field: 'orders' });
  }
  return [...counts.values()];
}
