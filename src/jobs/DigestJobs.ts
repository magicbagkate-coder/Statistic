import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';

import { AppConfigService } from '@/config/AppConfigService';
import { describeError } from '@/common/describeError';
import { KYIV_ZONE, kyivYesterday } from '@/common/kyivTime';
import { retryWithPause } from '@/common/retryWithPause';
import { DIGEST_TEXTS } from '@/digest/digestTexts';
import { HimawariDigestService } from '@/digest/HimawariDigestService';
import { RETRY_PAUSE_MS } from '@/orders/retryPlan';
import { formatDate } from '@/report/formatReport';
import { TelegramService } from '@/telegram/TelegramService';

const DIGEST_TRIES = 3;

@Injectable()
export class DigestJobs {
  private readonly logger = new Logger(DigestJobs.name);

  constructor(
    private readonly digest: HimawariDigestService,
    private readonly telegram: TelegramService,
    private readonly appConfig: AppConfigService,
  ) {}

  /** 09:00 Kyiv: the digest of yesterday's Himawari sales goes to the person who reads it; a failure is tried again and then told to the reports group. */
  @Cron('0 9 * * *', { timeZone: KYIV_ZONE })
  async sendHimawariDigest(): Promise<void> {
    const date = kyivYesterday();
    try {
      await retryWithPause({ task: () => this.send(date), tries: DIGEST_TRIES, pauseMs: RETRY_PAUSE_MS });
      this.logger.log(`Himawari digest sent for ${date}`);
    } catch (error) {
      this.logger.error(`Himawari digest failed for ${date}: ${describeError(error)}`);
      await this.telegram.sendToReportChat(`${DIGEST_TEXTS.failure} · ${formatDate(date)}\n${DIGEST_TEXTS.reason}: ${describeError(error)}`);
    }
  }

  private async send(date: string): Promise<void> {
    const text = await this.digest.buildDigest(date);
    await this.telegram.sendToUser({ userId: this.appConfig.config.digestUserId, text });
  }
}
