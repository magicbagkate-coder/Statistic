/** A line holding just an order number, with the short number in brackets that may follow the internal one ("8808297 (19689)"). */
export const ORDER_PATTERN = /^\s*(\d{6,})(?:\s*\(\s*\d+\s*\))?\s*$/;

/** The order numbers of a text, one per line, in the order they were written. */
export function readOrderIds(text: string): number[] {
  return text
    .split('\n')
    .map((line) => ORDER_PATTERN.exec(line))
    .filter((match) => match !== null)
    .map((match) => Number(match[1]));
}
