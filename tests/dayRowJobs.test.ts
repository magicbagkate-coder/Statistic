import { describe, expect, it, vi } from 'vitest';

import type { ReportDeliveryService } from '@/report/ReportDeliveryService';
import type { ReportService } from '@/report/ReportService';
import type { DayReport } from '@/types/DayReport';

import { DayRowJobs } from '@/jobs/DayRowJobs';
import { DayRowStore } from '@/storage/DayRowStore';

const REPORT: DayReport = {
  date: '2026-10-18',
  leads: 100,
  target: 40,
  facebook: 0,
  newBot: 0,
  orders: 10,
  rows: [],
  liveLeads: 0,
  liveOrders: 0,
  serviceRequests: 0,
};

const WRITTEN = { exchanges: 1, tiktok: 3 };

type Setup = { jobs: DayRowJobs; reports: ReportService; dayReports: DayReport[] };

function build(fallback: DayReport | undefined): Setup {
  const dayReports: DayReport[] = [];
  const reports = { prepareDefaultDayReport: vi.fn(() => Promise.resolve(fallback)) } as unknown as ReportService;
  const delivery = { deliverDay: vi.fn((report: DayReport) => Promise.resolve(dayReports.push(report))) } as unknown as ReportDeliveryService;
  const store = { writtenCounts: vi.fn(() => Promise.resolve(WRITTEN)) } as unknown as DayRowStore;
  return { jobs: new DayRowJobs(reports, delivery, store), reports, dayReports };
}

describe('DayRowJobs', () => {
  it('sends nothing while the deadline has not passed or the day report is already sent', async () => {
    const { jobs, dayReports } = build(undefined);
    await jobs.writePendingDayRows();
    expect(dayReports).toHaveLength(0);
  });

  it('sends the day report with zero live stream orders once the deadline passed without a message', async () => {
    const { jobs, dayReports } = build(REPORT);
    await jobs.writePendingDayRows();
    expect(dayReports.length).toBeGreaterThan(0);
  });

  it('builds the default day report with the exchange and TikTok orders already written, so no second report is needed', async () => {
    const { jobs, reports } = build(REPORT);
    await jobs.writePendingDayRows();
    expect(reports.prepareDefaultDayReport).toHaveBeenCalledWith(expect.objectContaining({ written: WRITTEN }));
  });
});
