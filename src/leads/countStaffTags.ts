import type { Chat } from '@/types/Chat';
import type { StaffTagCount } from '@/types/StaffTagCount';

import { STAFF_TAG_ALIASES } from '@/leads/leadStatuses';
import { namesInTags, TAKEN_TAG } from '@/leads/staffTagNames';

function aliasNames(tags: string[]): string[] {
  return STAFF_TAG_ALIASES.filter((alias) => tags.some((tag) => tag.trim() === alias.tag)).map((alias) => alias.name);
}

/** For each person named in the tags of the chats: in how many chats they took the chat into work. A chat counts once per person. */
export function countStaffTags(chats: Chat[]): StaffTagCount[] {
  const counts = new Map<string, number>();
  for (const chat of chats) {
    const tags = chat.tags ?? [];
    for (const name of new Set([...namesInTags(tags, TAKEN_TAG), ...aliasNames(tags)])) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].map(([name, taken]) => ({ name, taken }));
}
