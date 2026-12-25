import { describe, expect, it, vi } from 'vitest';

import type { OrderIntakeService } from '@/orders/OrderIntakeService';
import type { ReportDeliveryService } from '@/report/ReportDeliveryService';
import type { ReportService } from '@/report/ReportService';
import type { ReadyItems } from '@/types/ReadyItems';

import { IntakeJobs } from '@/jobs/IntakeJobs';

const LISTED = [{ id: 9663852, source: 'Тикток', smm: 'Тикток' }];
const ENTRY = { date: '2026-12-21', count: 1, messageId: 7, lastMessageAt: 0, orderIds: [9663852] };

type Fakes = { jobs: IntakeJobs; delivered: unknown[]; marked: unknown[]; lookups: number[]; told: unknown[] };

function build(options: { fail?: boolean; failWrite?: boolean; triesLeft?: boolean } = {}): Fakes {
  const delivered: unknown[] = [];
  const marked: unknown[] = [];
  const lookups: number[] = [];
  const told: unknown[] = [];
  const reports = {
    listTiktokOrders: vi.fn(() => {
      lookups.push(1);
      return options.fail ? Promise.reject(new Error('Sitniks down')) : Promise.resolve(LISTED);
    }),
    updateDayTiktok: vi.fn(() => Promise.resolve(undefined)),
  } as unknown as ReportService;
  const delivery = {
    deliverOrders: vi.fn((report: unknown) => (options.failWrite ? Promise.reject(new Error('exceeds grid limits')) : Promise.resolve(delivered.push(report)))),
    notifyTiktokFailure: vi.fn((request: unknown) => Promise.resolve(told.push(request))),
  } as unknown as ReportDeliveryService;
  const intake = {
    markOrdersWritten: vi.fn((entry: unknown) => Promise.resolve(marked.push(entry))),
    postponeTiktok: vi.fn(() => Promise.resolve(options.triesLeft ?? true)),
  } as unknown as OrderIntakeService;
  return { jobs: new IntakeJobs(intake, reports, delivery), delivered, marked, lookups, told };
}

async function run(fakes: Fakes, tiktok: ReadyItems['tiktok']): Promise<void> {
  const ready: ReadyItems = { batches: [], liveOrders: [], exchanges: [], tiktok };
  await Reflect.get(fakes.jobs, 'processReady').call(fakes.jobs, ready);
}

describe('the TikTok orders of the service manager', () => {
  it('go to the orders tab once, with their date and sources, and are noted as written', async () => {
    const fakes = build();
    await run(fakes, [ENTRY]);
    expect(fakes.delivered).toEqual([{ date: '2026-12-21', listedOrders: LISTED }]);
    expect(fakes.marked).toEqual([ENTRY]);
  });

  it('are not looked up again once written, and a message without numbers adds nothing', async () => {
    const fakes = build();
    await run(fakes, [{ ...ENTRY, ordersWritten: true }, { ...ENTRY, messageId: 8, orderIds: undefined }]);
    expect(fakes.lookups).toEqual([]);
    expect(fakes.delivered).toEqual([]);
  });

  it('stay unwritten when the table refuses them, and wait for the pause before the next try', async () => {
    const fakes = build({ failWrite: true });
    await run(fakes, [ENTRY]);
    expect(fakes.marked).toEqual([]);
    expect(fakes.told).toEqual([]);
    await run(fakes, [{ ...ENTRY, failures: 1, retryAt: Date.now() + 60_000 }]);
    expect(fakes.lookups).toHaveLength(1);
  });

  it('are told to the reports group and left alone when the tries are used up', async () => {
    const fakes = build({ failWrite: true, triesLeft: false });
    await run(fakes, [ENTRY]);
    expect(fakes.told).toEqual([{ entry: ENTRY, reason: 'exceeds grid limits' }]);
    expect(fakes.marked).toEqual([ENTRY]);
  });

  it('stay unwritten when Sitniks cannot be asked, so the next poll tries again', async () => {
    const fakes = build({ fail: true });
    await run(fakes, [ENTRY]);
    expect(fakes.marked).toEqual([]);
    expect(fakes.delivered).toEqual([]);
  });
});
