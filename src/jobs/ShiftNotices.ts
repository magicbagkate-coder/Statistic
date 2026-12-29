import { Injectable, Logger } from '@nestjs/common';

import type { LeadCounts } from '@/types/LeadCounts';
import type { ShiftNumber } from '@/types/ShiftNumber';

import { AWAITING_TEXTS } from '@/awaiting/awaitingTexts';
import { buildAwaitingList } from '@/awaiting/buildAwaitingList';
import { AppConfigService } from '@/config/AppConfigService';
import { describeError } from '@/common/describeError';
import { retryWithPause } from '@/common/retryWithPause';
import { RETRY_PAUSE_MS } from '@/orders/retryPlan';
import { formatDate } from '@/report/formatReport';
import { REPORT_TEXTS } from '@/report/reportTexts';
import { TelegramService } from '@/telegram/TelegramService';

const LIST_TRIES = 3;

/** The messages around a lead snapshot: the unpaid chats for the head of sales and the warnings for the reports group. */
@Injectable()
export class ShiftNotices {
  private readonly logger = new Logger(ShiftNotices.name);

  constructor(
    private readonly telegram: TelegramService,
    private readonly appConfig: AppConfigService,
  ) {}

  /** The ids of the chats that got the payment details but have not paid go to the head of sales; a failure is tried again and then told to the reports group. */
  async sendAwaitingList(request: { date: string; shift: ShiftNumber; counts?: LeadCounts }): Promise<void> {
    const { date, shift, counts } = request;
    if (!counts) return;
    const text = buildAwaitingList({ date, shift, chats: counts.awaitingChats ?? [] });
    try {
      await retryWithPause({ task: () => this.telegram.sendToUser({ userId: this.appConfig.config.salesHeadUserId, text }), tries: LIST_TRIES, pauseMs: RETRY_PAUSE_MS });
      this.logger.log(`List of unpaid chats sent for ${date}, shift ${shift}`);
    } catch (error) {
      this.logger.error(`List of unpaid chats failed for ${date}, shift ${shift}: ${describeError(error)}`);
      await this.tellFailure({ title: `${AWAITING_TEXTS.failure} ${shift}`, date, error });
    }
  }

  /** Tells the reports group what failed for a date and why. */
  async tellFailure(request: { title: string; date: string; error: unknown }): Promise<void> {
    const { title, date, error } = request;
    await this.telegram.sendToReportChat(`${title} · ${formatDate(date)}\n${REPORT_TEXTS.reason}: ${describeError(error)}`);
  }

  /** A shift counted by the managers who actually had chats is saved, but the reports group is told what to fix. */
  async warnAboutProblems(request: { date: string; shift: ShiftNumber; problems: string[] }): Promise<void> {
    const { date, shift, problems } = request;
    if (problems.length === 0) return;
    this.logger.warn(`Shift ${shift} of ${date} counted without the schedule: ${problems.join('; ')}`);
    const title = `${REPORT_TEXTS.managersFallback} ${shift} · ${formatDate(date)}`;
    await this.telegram.sendToReportChat(`${title}\n${problems.join('\n')}\n${REPORT_TEXTS.managersFallbackHint}`);
  }
}
