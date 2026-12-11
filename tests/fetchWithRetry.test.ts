import { afterEach, describe, expect, it, vi } from 'vitest';

import { describeError } from '@/common/describeError';
import { fetchWithRetry } from '@/common/fetchWithRetry';

const ANSWER = new Response('ok', { status: 200 });

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function runWithPauses(promise: Promise<Response>): Promise<Response> {
  await vi.runAllTimersAsync();
  return promise;
}

describe('fetchWithRetry', () => {
  it('tries again after a broken connection and returns the answer that follows', async () => {
    vi.useFakeTimers();
    const mock = vi.fn().mockRejectedValueOnce(new TypeError('fetch failed')).mockRejectedValueOnce(new TypeError('fetch failed')).mockResolvedValue(ANSWER);
    vi.stubGlobal('fetch', mock);
    const response = await runWithPauses(fetchWithRetry({ url: 'https://example.test' }));
    expect(response).toBe(ANSWER);
    expect(mock).toHaveBeenCalledTimes(3);
  });

  it('gives up with the last error after four failed attempts', async () => {
    vi.useFakeTimers();
    const mock = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
    vi.stubGlobal('fetch', mock);
    const result = fetchWithRetry({ url: 'https://example.test' });
    const caught = expect(result).rejects.toThrow('fetch failed');
    await vi.runAllTimersAsync();
    await caught;
    expect(mock).toHaveBeenCalledTimes(4);
  });

  it('returns an answer with an error status as it is, without asking again', async () => {
    const mock = vi.fn().mockResolvedValue(new Response('no', { status: 429 }));
    vi.stubGlobal('fetch', mock);
    const response = await fetchWithRetry({ url: 'https://example.test' });
    expect(response.status).toBe(429);
    expect(mock).toHaveBeenCalledTimes(1);
  });
});

describe('describeError', () => {
  it('adds the reason kept in the cause of a failed request', () => {
    const error = new TypeError('fetch failed', { cause: new Error('connect ETIMEDOUT 1.2.3.4:443') });
    expect(describeError(error)).toBe('fetch failed: connect ETIMEDOUT 1.2.3.4:443');
    expect(describeError(new Error('plain'))).toBe('plain');
    expect(describeError('text')).toBe('text');
  });
});
