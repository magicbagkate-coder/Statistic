import { describe, expect, it, vi } from 'vitest';

import type { SheetsReportWriter } from '@/sheets/SheetsReportWriter';
import type { ReportStore } from '@/storage/ReportStore';
import type { TelegramService } from '@/telegram/TelegramService';
import type { DayReport } from '@/types/DayReport';
import type { ShiftReport } from '@/types/ShiftReport';

import { ReportDeliveryService } from '@/report/ReportDeliveryService';

const REPORT: ShiftReport = {
  date: '2026-10-16',
  shift: 1,
  leader: 'Оля',
  leads: 100,
  target: 40,
  facebook: 5,
  newBot: 20,
  orders: 10,
  rows: [],
  missingOrders: [],
};

function build(writeShift: () => Promise<void>): { service: ReportDeliveryService; sent: string[]; saved: number[] } {
  const sent: string[] = [];
  const saved: number[] = [];
  const telegram = {
    sendToReportChat: vi.fn((text: string) => {
      sent.push(text);
      return Promise.resolve(7);
    }),
  } as unknown as TelegramService;
  const store = { save: vi.fn(() => Promise.resolve(saved.push(1))) } as unknown as ReportStore;
  const sheet = { writeShift: vi.fn(writeShift) } as unknown as SheetsReportWriter;
  return { service: new ReportDeliveryService(telegram, store, sheet), sent, saved };
}

const DAY_REPORT: DayReport = { date: '2026-10-16', leads: 100, target: 40, facebook: 0, newBot: 0, orders: 10, rows: [], liveLeads: 0, liveOrders: 0, serviceRequests: 0 };

function buildDay(): { service: ReportDeliveryService; written: number[] } {
  const written: number[] = [];
  const telegram = { sendToReportChat: vi.fn(() => Promise.resolve(7)) } as unknown as TelegramService;
  const store = { saveDay: vi.fn(() => Promise.resolve()) } as unknown as ReportStore;
  const sheet = {
    writeDay: vi.fn(async (report: DayReport) => {
      await new Promise((resolve) => setTimeout(resolve, report.liveOrders === 0 ? 20 : 1));
      written.push(report.liveOrders);
    }),
  } as unknown as SheetsReportWriter;
  return { service: new ReportDeliveryService(telegram, store, sheet), written };
}

describe('ReportDeliveryService day rows', () => {
  it('writes the table one report after another, in the order they were delivered', async () => {
    const { service, written } = buildDay();
    await Promise.all([service.deliverDay(DAY_REPORT), service.deliverDay({ ...DAY_REPORT, liveOrders: 3 })]);
    expect(written).toEqual([0, 3]);
  });
});

describe('ReportDeliveryService', () => {
  it('sends the report, keeps a copy and writes the table row', async () => {
    const { service, sent, saved } = build(() => Promise.resolve());
    await service.deliver(REPORT);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain('Смена 1 · 16.10.2026');
    expect(saved).toHaveLength(1);
  });

  it('still delivers the report when the table write fails, and warns the reports group', async () => {
    const { service, sent, saved } = build(() => Promise.reject(new Error('no access')));
    await expect(service.deliver(REPORT)).resolves.toBeUndefined();
    expect(saved).toHaveLength(1);
    expect(sent).toHaveLength(2);
    expect(sent[1]).toContain('не удалось записать его в таблицу');
    expect(sent[1]).toContain('no access');
  });
});
