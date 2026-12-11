/** A failed report is tried again this many times in all, with a pause between the tries, before the reports group is told about the failure. */
export const MAX_REPORT_TRIES = 6;
export const RETRY_PAUSE_MS = 5 * 60 * 1000;

export type Retrying = { failures?: number; retryAt?: number };

/** True when the item has no pause to wait out any more. */
export function isDue(item: Retrying, now: number): boolean {
  return (item.retryAt ?? 0) <= now;
}

/** The item after one more failure, waiting for its next try; undefined when it has used up its tries. */
export function postponed<Item extends Retrying>(request: { item: Item; now: number }): Item | undefined {
  const { item, now } = request;
  const failures = (item.failures ?? 0) + 1;
  if (failures >= MAX_REPORT_TRIES) return undefined;
  return { ...item, failures, retryAt: now + RETRY_PAUSE_MS };
}
