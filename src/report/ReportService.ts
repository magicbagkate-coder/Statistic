import { Injectable } from '@nestjs/common';

import type { DayReport } from '@/types/DayReport';
import type { ListedOrder } from '@/types/ListedOrder';
import type { LiveOrders } from '@/types/LiveOrders';
import type { OrderBatch } from '@/types/OrderBatch';
import type { OrderInfo } from '@/types/OrderInfo';
import type { ShiftReport } from '@/types/ShiftReport';
import type { WrittenCounts } from '@/types/WrittenCounts';

import { isWeekend, kyivDayAfter, kyivLocalToIso } from '@/common/kyivTime';
import { countOrderOwners, countUntaggedOrders } from '@/leads/countOrderOwners';
import { batchOrderIds } from '@/orders/batchOrderIds';
import { addTiktokToRows } from '@/report/addTiktokToRows';
import { buildDayReport } from '@/report/buildDayReport';
import { buildListedOrders } from '@/report/buildListedOrders';
import { buildShiftReport } from '@/report/buildShiftReport';
import { computeDayPlan } from '@/report/computeDayPlan';
import { computePlan } from '@/report/computePlan';
import { REPORT_TEXTS } from '@/report/reportTexts';
import { SitniksService } from '@/sitniks/SitniksService';
import { SnapshotStore } from '@/snapshots/SnapshotStore';
import { ReportStore } from '@/storage/ReportStore';

/** Kyiv time of the next day after which the day report goes out, and the day row is written to the table, even without the live stream count (then zero orders). */
export const DAY_REPORT_DEADLINE = '03:00:00';

/** How long a finished message may wait for what its report needs before the report is given up. */
export const SNAPSHOT_WAIT_LIMIT_MS = 3 * 60 * 60 * 1000;

const NOTHING_WRITTEN: WrittenCounts = { exchanges: 0, tiktok: 0 };

@Injectable()
export class ReportService {
  constructor(
    private readonly sitniks: SitniksService,
    private readonly snapshots: SnapshotStore,
    private readonly reportStore: ReportStore,
  ) {}

  /**
   * Joins the lead snapshot of the shift with the orders listed in Telegram; the plan follows from the shift's target leads.
   * Returns undefined while the snapshot has not been taken yet (the list came before the shift window closed).
   */
  async prepareReport(request: { batch: OrderBatch; now: number }): Promise<ShiftReport | undefined> {
    const { batch, now } = request;
    const leads = await this.snapshots.load(batch.date, batch.shift);
    if (!leads && now - batch.lastMessageAt < SNAPSHOT_WAIT_LIMIT_MS) return undefined;
    if (!leads) throw new Error(`No lead snapshot for ${batch.date}, shift ${batch.shift}`);
    const orders = await this.sitniks.fetchOrders(batchOrderIds(batch));
    const orderTags = await this.readOrderTags(orders);
    const owners = countOrderOwners(orderTags);
    return buildShiftReport({ batch, leads, orders, plan: computePlan(leads.target), owners, untaggedOrders: countUntaggedOrders(orderTags) });
  }

  /**
   * The tags of the chat each order of the list is attached to, one item per order: they say who made the order. The orders of the list are
   * the orders of the shift, so nothing from other days is counted.
   */
  private async readOrderTags(orders: OrderInfo[]): Promise<string[][]> {
    const tags = await this.sitniks.fetchChatTags(orders.flatMap((order) => (order.chatId ? [order.chatId] : [])));
    return orders.map((order) => tags.get(order.chatId ?? '') ?? []);
  }

  /** The orders the service manager listed by number, with their sources; each carries the given mark for the SMM column of the orders tab. */
  private async listOrders(request: { orderIds: number[]; smm: string }): Promise<ListedOrder[]> {
    if (request.orderIds.length === 0) return [];
    const orders = await this.sitniks.fetchOrders(request.orderIds);
    return buildListedOrders({ orderIds: request.orderIds, orders, smm: request.smm });
  }

  /** The TikTok orders the service manager listed by number; each says "Тикток" in the SMM column of the orders tab. */
  listTiktokOrders(entry: LiveOrders): Promise<ListedOrder[]> {
    return this.listOrders({ orderIds: entry.orderIds ?? [], smm: REPORT_TEXTS.tiktokSmm });
  }

  /** The live stream orders the service manager listed by number; each says "Прямой эфир" in the SMM column of the orders tab. */
  private listLiveOrders(entry: LiveOrders): Promise<ListedOrder[]> {
    return this.listOrders({ orderIds: entry.orderIds ?? [], smm: REPORT_TEXTS.liveSmm });
  }

  /**
   * Builds the whole-day report once the day snapshot and both shift reports exist (the orders are their sum);
   * the plan is the sum of the two shifts' plans. Returns undefined while something is still missing;
   * after a long wait it names what is missing.
   */
  async prepareDayReport(request: { entry: LiveOrders; extras: { exchanges: number; tiktok: number }; now: number }): Promise<DayReport | undefined> {
    const { entry, extras, now } = request;
    const counts = await this.snapshots.loadDay(entry.date);
    const shiftReports = await this.loadShiftReports(entry.date);
    if (counts && shiftReports.length === 2) {
      const listedOrders = await this.listLiveOrders(entry);
      return buildDayReport({ entry, counts, shiftReports, ...extras, plan: computeDayPlan({ shiftReports, target: counts.day.target }), listedOrders });
    }
    if (now - entry.lastMessageAt < SNAPSHOT_WAIT_LIMIT_MS) return undefined;
    throw new Error(`Cannot build the day report for ${entry.date}: ${counts ? '' : 'no day snapshot, '}${shiftReports.length} of 2 shift reports`);
  }

  /**
   * The sent day report with a changed exchange count (a late or corrected message), to be sent and written again.
   * Undefined when the day report does not exist yet or already has this count.
   */
  async updateDayExchanges(request: { date: string; count: number }): Promise<DayReport | undefined> {
    const stored = await this.reportStore.loadDay(request.date);
    if (!stored || (stored.report.exchanges ?? 0) === request.count) return undefined;
    return { ...stored.report, exchanges: request.count };
  }

  /**
   * The sent day report with a changed TikTok order count: the TikTok source row follows (the orders and, with them, the leads).
   * Undefined when the day report does not exist yet or already has this count.
   */
  async updateDayTiktok(request: { date: string; count: number }): Promise<DayReport | undefined> {
    const stored = await this.reportStore.loadDay(request.date);
    if (!stored || (stored.report.tiktokOrders ?? 0) === request.count) return undefined;
    const change = request.count - (stored.report.tiktokOrders ?? 0);
    return { ...stored.report, rows: addTiktokToRows(stored.report.rows, { leads: change, orders: change }), tiktokOrders: request.count };
  }

  /**
   * The whole-day numbers with zero live stream orders and the TikTok and exchange orders written so far (nothing written means none),
   * ready as soon as the day snapshot and both shift reports exist. Undefined once the day report has been sent.
   */
  async prepareDayTableReport(date: string, written: WrittenCounts = NOTHING_WRITTEN): Promise<DayReport | undefined> {
    if (await this.reportStore.existsDay(date)) return undefined;
    const counts = await this.snapshots.loadDay(date);
    const shiftReports = await this.loadShiftReports(date);
    if (!counts || shiftReports.length < 2) return undefined;
    const entry = { date, count: 0, messageId: 0, lastMessageAt: 0 };
    return buildDayReport({ entry, counts, shiftReports, ...written, plan: computeDayPlan({ shiftReports, target: counts.day.target }) });
  }

  /**
   * The day report with zero live stream orders, for when the service manager wrote nothing by the deadline.
   * On Saturday and Sunday there is no live stream, so there is no deadline: the report goes out right after the second shift report.
   * Undefined before the deadline, when the report was already sent, or while its numbers are not ready.
   */
  async prepareDefaultDayReport(request: { date: string; now: number; written?: WrittenCounts }): Promise<DayReport | undefined> {
    const { date, now, written } = request;
    const deadline = Date.parse(kyivLocalToIso(kyivDayAfter(date), DAY_REPORT_DEADLINE));
    if ((now < deadline && !isWeekend(date)) || (await this.reportStore.existsDay(date))) return undefined;
    return this.prepareDayTableReport(date, written);
  }

  private async loadShiftReports(date: string): Promise<ShiftReport[]> {
    const stored = await Promise.all([this.reportStore.load(date, 1), this.reportStore.load(date, 2)]);
    return stored.flatMap((item) => (item ? [item.report] : []));
  }
}
