import { Injectable } from '@nestjs/common';

import type { ShiftNumber } from '@/types/ShiftNumber';

import { buildHimawariDigest } from '@/digest/buildHimawariDigest';
import { findChannelLabel } from '@/orders/findChannelLabel';
import { SitniksService } from '@/sitniks/SitniksService';
import { ReportStore } from '@/storage/ReportStore';

const SOURCE_LABEL = findChannelLabel('Инстаграм 2 аккаунт');
const SHIFTS: ShiftNumber[] = [1, 2];

@Injectable()
export class HimawariDigestService {
  constructor(
    private readonly reports: ReportStore,
    private readonly sitniks: SitniksService,
  ) {}

  /** The digest text for one working date, built from the orders of the saved shift and day reports of the second Instagram account. */
  async buildDigest(date: string): Promise<string> {
    const { orderIds, missing } = await this.collectOrderIds(date);
    const orders = orderIds.length > 0 ? await this.sitniks.fetchOrderDetails(orderIds) : [];
    return buildHimawariDigest({ date, orders, missing });
  }

  /** The orders of the second Instagram account listed in the reports of the date, and the reports that are missing. */
  private async collectOrderIds(date: string): Promise<{ orderIds: number[]; missing: string[] }> {
    const shifts = await Promise.all(SHIFTS.map((shift) => this.reports.load(date, shift)));
    const day = await this.reports.loadDay(date);
    const listed = [...shifts, day].flatMap((stored) => stored?.report.listedOrders ?? []);
    const orderIds = [...new Set(listed.filter((order) => order.source === SOURCE_LABEL).map((order) => order.id))];
    const missing = SHIFTS.filter((_shift, index) => !shifts[index]).map((shift) => `смена ${shift}`);
    return { orderIds, missing };
  }
}
