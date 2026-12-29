import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';

import type { LeadCounts } from '@/types/LeadCounts';
import type { ShiftNumber } from '@/types/ShiftNumber';

import { describeError } from '@/common/describeError';
import { KYIV_ZONE, kyivToday, kyivYesterday } from '@/common/kyivTime';
import { retryWithPause } from '@/common/retryWithPause';
import { ShiftNotices } from '@/jobs/ShiftNotices';
import { RETRY_PAUSE_MS } from '@/orders/retryPlan';
import { REPORT_TEXTS } from '@/report/reportTexts';
import { DaySnapshotService } from '@/snapshots/DaySnapshotService';
import { ShiftSnapshotService } from '@/snapshots/ShiftSnapshotService';

/** A snapshot that fails (a broken connection, Sitniks being down) is tried again after a pause, so it is not lost for a short trouble. */
const SNAPSHOT_TRIES = 4;

@Injectable()
export class SnapshotJobs {
  private readonly logger = new Logger(SnapshotJobs.name);

  constructor(
    private readonly shiftSnapshots: ShiftSnapshotService,
    private readonly daySnapshots: DaySnapshotService,
    private readonly notices: ShiftNotices,
  ) {}

  /** 16:05 Kyiv: the first shift window closed at 16:00; the leads are counted five minutes later, so managers can finish their last chats. Then the head of sales gets the unpaid chats. */
  @Cron('5 16 * * *', { timeZone: KYIV_ZONE })
  async snapshotFirstShift(): Promise<void> {
    const date = kyivToday();
    const counts = await this.takeShiftSnapshot({ date, shift: 1 });
    await this.notices.sendAwaitingList({ date, shift: 1, counts });
  }

  /** 00:10 Kyiv: the second shift window and the whole working day of the previous date close. The unpaid chats go out last, so a trouble with sending never delays the day count. */
  @Cron('10 0 * * *', { timeZone: KYIV_ZONE })
  async snapshotSecondShift(): Promise<void> {
    const date = kyivYesterday();
    const counts = await this.takeShiftSnapshot({ date, shift: 2 });
    await this.takeDaySnapshot(date);
    await this.notices.sendAwaitingList({ date, shift: 2, counts });
  }

  private async takeShiftSnapshot(request: { date: string; shift: ShiftNumber }): Promise<LeadCounts | undefined> {
    try {
      const counts = await retryWithPause({ task: () => this.shiftSnapshots.collectShift({ ...request, save: true }), tries: SNAPSHOT_TRIES, pauseMs: RETRY_PAUSE_MS });
      this.logger.log(`Lead snapshot saved for ${request.date}, shift ${request.shift}`);
      await this.notices.warnAboutProblems({ ...request, problems: counts.problems ?? [] });
      return counts;
    } catch (error) {
      this.logger.error(`Lead snapshot failed for ${request.date}, shift ${request.shift}: ${describeError(error)}`);
      await this.notices.tellFailure({ title: `${REPORT_TEXTS.snapshotFailure} ${request.shift}`, date: request.date, error });
      return undefined;
    }
  }

  private async takeDaySnapshot(date: string): Promise<void> {
    try {
      await retryWithPause({ task: () => this.daySnapshots.collectDay({ date, save: true }), tries: SNAPSHOT_TRIES, pauseMs: RETRY_PAUSE_MS });
      this.logger.log(`Day snapshot saved for ${date}`);
    } catch (error) {
      this.logger.error(`Day snapshot failed for ${date}: ${describeError(error)}`);
      await this.notices.tellFailure({ title: REPORT_TEXTS.daySnapshotFailure, date, error });
    }
  }
}
