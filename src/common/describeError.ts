/** The message of an error with the reason under it, when there is one: a failed request says only "fetch failed" and keeps the real reason in its cause. */
export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const reason = error.cause instanceof Error ? error.cause.message : '';
  return reason ? `${error.message}: ${reason}` : error.message;
}
