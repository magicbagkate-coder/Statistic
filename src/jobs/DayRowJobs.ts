import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';

import { describeError } from '@/common/describeError';
import { kyivDayBefore, kyivYesterday } from '@/common/kyivTime';
import { ReportDeliveryService } from '@/report/ReportDeliveryService';
import { ReportService } from '@/report/ReportService';
import { DayRowStore } from '@/storage/DayRowStore';

const CHECK_INTERVAL_MS = 60_000;

/**
 * When the service manager has written no live stream count by the deadline (03:00 Kyiv of the next day), sends the day report with zero live stream orders;
 * the day row of the table is written with it. A day report that comes earlier with the live stream count writes the row itself.
 */
@Injectable()
export class DayRowJobs {
  private readonly logger = new Logger(DayRowJobs.name);
  private isRunning = false;

  constructor(
    private readonly reports: ReportService,
    private readonly delivery: ReportDeliveryService,
    private readonly dayRows: DayRowStore,
  ) {}

  @Interval(CHECK_INTERVAL_MS)
  async writePendingDayRows(): Promise<void> {
    if (this.isRunning) return;
    this.isRunning = true;
    try {
      for (const date of [kyivDayBefore(kyivYesterday()), kyivYesterday()]) await this.writeDayRow(date);
    } catch (error) {
      this.logger.error(`Day row check failed: ${describeError(error)}`);
    } finally {
      this.isRunning = false;
    }
  }

  private async writeDayRow(date: string): Promise<void> {
    const written = await this.dayRows.writtenCounts(date);
    const fallback = await this.reports.prepareDefaultDayReport({ date, now: Date.now(), written });
    if (!fallback) return;
    await this.delivery.deliverDay(fallback);
    this.logger.log(`Day report sent for ${date} without a live stream count: zero live stream orders`);
  }
}
