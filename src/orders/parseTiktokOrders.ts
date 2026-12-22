import type { ParsedLive } from '@/types/ParsedLive';

import { readDate } from '@/orders/readDate';
import { readOrderIds } from '@/orders/readOrderIds';

/** The count is a short number written right after the word, so order numbers and the "(Тикток)" source of an unnumbered order are not counts. */
const TIKTOK_COUNT = /(?:тик\s*-?\s*ток|tik\s*-?\s*tok)[^\d\n]{0,15}(?<!\d)(\d{1,3})(?!\d)/i;
/** The words that start the live stream and exchange counts a message may carry after the TikTok count. */
const OTHER_COUNTS = /обмен|прям[а-яё]*\s+эфир/i;

/** The text from the TikTok count to the start of the next count, if there is one: the order numbers written under the TikTok count. */
function tiktokSection(text: string, start: number): string {
  const rest = text.slice(start);
  const end = rest.search(OTHER_COUNTS);
  return end < 0 ? rest : rest.slice(0, end);
}

/**
 * Reads the number of TikTok status orders of the day from a message like "15.10, Алина, Тикток - 2 заказа";
 * the line may stand under the live stream count in the same message. The order numbers written under the count are kept (they go to the orders tab).
 */
export function parseTiktokOrders(text: string, fallbackYear: string): ParsedLive | undefined {
  const count = TIKTOK_COUNT.exec(text);
  if (!count) return undefined;
  const orderIds = readOrderIds(tiktokSection(text, count.index));
  return { count: Number(count[1]), date: readDate(text, fallbackYear), ...(orderIds.length > 0 ? { orderIds } : undefined) };
}
