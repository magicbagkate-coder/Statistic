import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';

import { describeError } from '@/common/describeError';
import { KYIV_ZONE, kyivYesterday } from '@/common/kyivTime';
import { retryWithPause } from '@/common/retryWithPause';
import { RETRY_PAUSE_MS } from '@/orders/retryPlan';
import { ReelLinksService } from '@/reels/ReelLinksService';

const REEL_TRIES = 3;

@Injectable()
export class ReelJobs {
  private readonly logger = new Logger(ReelJobs.name);

  constructor(private readonly reels: ReelLinksService) {}

  /** 10:00 Kyiv: the links to the Reels are put next to yesterday's orders, as soon as Sitniks gives them. The check takes a long time because of the rate limit of the comments. */
  @Cron('0 10 * * *', { timeZone: KYIV_ZONE })
  async fillYesterdayLinks(): Promise<void> {
    const date = kyivYesterday();
    try {
      const written = await retryWithPause({ task: () => this.reels.fillLinks(date), tries: REEL_TRIES, pauseMs: RETRY_PAUSE_MS });
      this.logger.log(`Reels links for ${date}: ${written} written`);
    } catch (error) {
      this.logger.error(`Reels links for ${date} failed: ${describeError(error)}`);
    }
  }
}
