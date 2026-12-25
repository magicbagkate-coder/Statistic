import { describe, expect, it, vi } from 'vitest';

import type { AppConfigService } from '@/config/AppConfigService';

import { SheetsClient } from '@/sheets/SheetsClient';

type Update = { requestBody: { requests: unknown[] } };

function build(rowCount: number): { client: SheetsClient; updates: unknown[] } {
  const updates: unknown[] = [];
  const properties = [{ properties: { sheetId: 1, gridProperties: { rowCount: 5000 } } }, { properties: { sheetId: 5, gridProperties: { rowCount } } }];
  const spreadsheets = {
    get: vi.fn(() => Promise.resolve({ 'data': { sheets: properties } })),
    batchUpdate: vi.fn((request: Update) => Promise.resolve(updates.push(...request.requestBody.requests))),
  };
  const client = new SheetsClient({ config: { googleSpreadsheetId: 'table' } } as unknown as AppConfigService);
  Reflect.set(client, 'api', { spreadsheets });
  return { client, updates };
}

describe('SheetsClient.ensureRows', () => {
  it('adds the missing rows with some to spare when the sheet is full', async () => {
    const { client, updates } = build(1060);
    await client.ensureRows({ sheetId: 5, lastRow: 1091 });
    expect(updates).toEqual([{ appendDimension: { sheetId: 5, dimension: 'ROWS', length: 231 } }]);
  });

  it('leaves the sheet alone while the rows fit', async () => {
    const { client, updates } = build(1060);
    await client.ensureRows({ sheetId: 5, lastRow: 1060 });
    expect(updates).toEqual([]);
  });
});
