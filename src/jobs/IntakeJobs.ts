import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';

import type { DayReport } from '@/types/DayReport';
import type { LiveOrders } from '@/types/LiveOrders';
import type { OrderBatch } from '@/types/OrderBatch';
import type { ReadyItems } from '@/types/ReadyItems';

import { describeError } from '@/common/describeError';
import { batchOrderIds } from '@/orders/batchOrderIds';
import { needsOrdersWritten } from '@/orders/needsOrdersWritten';
import { OrderIntakeService } from '@/orders/OrderIntakeService';
import { ReportDeliveryService } from '@/report/ReportDeliveryService';
import { ReportService } from '@/report/ReportService';

const POLL_INTERVAL_MS = 30_000;

@Injectable()
export class IntakeJobs {
  private readonly logger = new Logger(IntakeJobs.name);
  private isRunning = false;

  constructor(
    private readonly intake: OrderIntakeService,
    private readonly reports: ReportService,
    private readonly delivery: ReportDeliveryService,
  ) {}

  @Interval(POLL_INTERVAL_MS)
  async pollOrders(): Promise<void> {
    if (this.isRunning) return;
    this.isRunning = true;
    try {
      await this.processReady(await this.intake.collectReady(Date.now()));
    } catch (error) {
      this.logger.error(`Order polling failed: ${describeError(error)}`);
    } finally {
      this.isRunning = false;
    }
  }

  /** Shift lists first, then the live stream counts (the day reports take the exchange and TikTok counts along), then the exchange and TikTok updates. */
  private async processReady(ready: ReadyItems): Promise<void> {
    for (const batch of ready.batches) await this.processBatch(batch);
    for (const entry of ready.liveOrders) await this.processLiveOrders({ entry, ready });
    for (const entry of ready.exchanges) await this.resendDay({ entry, update: (request) => this.reports.updateDayExchanges(request), what: 'exchange' });
    for (const entry of ready.tiktok) await this.processTiktok(entry);
  }

  private async processTiktok(entry: LiveOrders): Promise<void> {
    await this.writeTiktokOrders(entry);
    await this.resendDay({ entry, update: (request) => this.reports.updateDayTiktok(request), what: 'TikTok' });
  }

  private async processBatch(batch: OrderBatch): Promise<void> {
    try {
      const report = await this.reports.prepareReport({ batch, now: Date.now() });
      if (!report) return;
      await this.delivery.deliver(report);
      this.logger.log(`Report sent for ${batch.date}, shift ${batch.shift}, ${batchOrderIds(batch).length} orders`);
    } catch (error) {
      if (await this.intake.postponeBatch({ batch, now: Date.now() })) return this.logger.warn(`Report postponed for ${batch.date}, shift ${batch.shift}: ${describeError(error)}`);
      this.logger.error(`Report failed for ${batch.date}, shift ${batch.shift}: ${describeError(error)}`);
      await this.delivery.notifyFailure({ batch, reason: describeError(error) });
    }
    await this.intake.completeBatch(batch);
  }

  private async processLiveOrders(request: { entry: LiveOrders; ready: ReadyItems }): Promise<void> {
    const { entry, ready } = request;
    try {
      const countOf = (items: LiveOrders[]): number => items.find((item) => item.date === entry.date)?.count ?? 0;
      const extras = { exchanges: countOf(ready.exchanges), tiktok: countOf(ready.tiktok) };
      const report = await this.reports.prepareDayReport({ entry, extras, now: Date.now() });
      if (!report) return;
      await this.delivery.deliverDay(report);
      this.logger.log(`Day report sent for ${entry.date}, ${entry.count} live stream orders`);
    } catch (error) {
      if (await this.intake.postponeLiveOrders({ entry, now: Date.now() })) return this.logger.warn(`Day report postponed for ${entry.date}: ${describeError(error)}`);
      this.logger.error(`Day report failed for ${entry.date}: ${describeError(error)}`);
      await this.delivery.notifyDayFailure({ date: entry.date, reason: describeError(error) });
    }
    await this.intake.completeLiveOrders(entry);
  }

  /** The TikTok orders listed by number go to the orders tab once; a failed lookup or write is tried again after a pause, and the reports group is told when the tries are used up. */
  private async writeTiktokOrders(entry: LiveOrders): Promise<void> {
    if (!needsOrdersWritten(entry, Date.now())) return;
    try {
      const listedOrders = await this.reports.listTiktokOrders(entry);
      await this.delivery.deliverOrders({ date: entry.date, listedOrders });
      this.logger.log(`${listedOrders.length} TikTok orders of ${entry.date} added to the orders tab`);
    } catch (error) {
      if (await this.intake.postponeTiktok({ entry, now: Date.now() })) return this.logger.warn(`TikTok orders of ${entry.date} postponed: ${describeError(error)}`);
      this.logger.error(`TikTok orders of ${entry.date} not added to the orders tab: ${describeError(error)}`);
      await this.delivery.notifyTiktokFailure({ entry, reason: describeError(error) });
    }
    await this.intake.markOrdersWritten(entry);
  }

  /** A day report that went out without the exchange or TikTok count (or with another one) is sent and written again with it. */
  private async resendDay(request: { entry: LiveOrders; update: (request: { date: string; count: number }) => Promise<DayReport | undefined>; what: string }): Promise<void> {
    const { entry, update, what } = request;
    try {
      const report = await update({ date: entry.date, count: entry.count });
      if (!report) return;
      await this.delivery.deliverDay(report);
      this.logger.log(`Day report for ${entry.date} sent again with ${entry.count} ${what} orders`);
    } catch (error) {
      this.logger.error(`Update of ${what} orders failed for ${entry.date}: ${describeError(error)}`);
    }
  }
}
