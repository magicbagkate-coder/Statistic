import { waitMillis } from '@/common/waitMillis';

/** Runs the task, and when it fails runs it again after a pause, up to the given number of tries in all; the error of the last try is thrown. */
export async function retryWithPause<Result>(request: { task: () => Promise<Result>; tries: number; pauseMs: number }): Promise<Result> {
  try {
    return await request.task();
  } catch (error) {
    if (request.tries <= 1) throw error;
    await waitMillis(request.pauseMs);
    return retryWithPause({ ...request, tries: request.tries - 1 });
  }
}
