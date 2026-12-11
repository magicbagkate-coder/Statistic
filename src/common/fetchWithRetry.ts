import { waitMillis } from '@/common/waitMillis';

export const FETCH_ATTEMPTS = 4;
export const FETCH_PAUSE_MS = 3000;
export const FETCH_TIMEOUT_MS = 30_000;

type Attempt = { url: string; init: RequestInit; number: number };

async function tryFetch(attempt: Attempt): Promise<Response> {
  try {
    return await fetch(attempt.url, { ...attempt.init, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  } catch (error) {
    if (attempt.number >= FETCH_ATTEMPTS) throw error;
    await waitMillis(FETCH_PAUSE_MS * attempt.number);
    return tryFetch({ ...attempt, number: attempt.number + 1 });
  }
}

/**
 * A request that survives a short break of the network: it waits at most 30 seconds for an answer and, when the connection fails or times out,
 * tries again a few times with growing pauses. An answer of any status is returned as it is.
 */
export function fetchWithRetry(request: { url: string; init?: RequestInit }): Promise<Response> {
  return tryFetch({ url: request.url, init: request.init ?? {}, number: 1 });
}
