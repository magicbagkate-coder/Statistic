import { afterEach, describe, expect, it, vi } from 'vitest';

import { retryWithPause } from '@/common/retryWithPause';

afterEach(() => vi.useRealTimers());

describe('retryWithPause', () => {
  it('runs the task again after a failure and returns the first result that comes', async () => {
    vi.useFakeTimers();
    const task = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue('saved');
    const result = retryWithPause({ task, tries: 3, pauseMs: 1000 });
    await vi.runAllTimersAsync();
    expect(await result).toBe('saved');
    expect(task).toHaveBeenCalledTimes(2);
  });

  it('throws the last error when every try fails', async () => {
    vi.useFakeTimers();
    const task = vi.fn().mockRejectedValue(new Error('still down'));
    const caught = expect(retryWithPause({ task, tries: 3, pauseMs: 1000 })).rejects.toThrow('still down');
    await vi.runAllTimersAsync();
    await caught;
    expect(task).toHaveBeenCalledTimes(3);
  });
});
