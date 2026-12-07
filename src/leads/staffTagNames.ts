import { normalizePersonName } from '@/common/normalizePersonName';

/** "Р…" is a leader, "С…" a senior manager and "М…" a manager who took the chat into work: "РОля", "СЖеня", "МВиолетта" (a senior manager may carry either of them). */
export const TAKEN_TAG = /^[РСМ](\p{L}.*)$/u;
/** "Заказ Алина": the order was made by that person. "Эфир заказ" does not start with the word and belongs to nobody. */
export const ORDER_TAG = /^Заказ\s+(.+)$/iu;

/** A live stream order: made by nobody of the shift, and not missing a tag either. */
export const LIVE_ORDER_TAG = 'Эфир заказ';

/** The people the tags name by the pattern, each once, as `normalizePersonName` writes them. */
export function namesInTags(tags: string[], pattern: RegExp): Set<string> {
  const names = new Set<string>();
  for (const tag of tags) {
    const name = pattern.exec(tag.trim())?.[1];
    if (name) names.add(normalizePersonName(name));
  }
  return names;
}
