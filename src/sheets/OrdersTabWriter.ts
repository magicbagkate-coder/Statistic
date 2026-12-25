import { Injectable } from '@nestjs/common';

import type { ListedOrder } from '@/types/ListedOrder';

import { buildRowRequests, buildTabRequests, ORDERS_TAB_HEADERS } from '@/sheets/buildOrdersTabRequests';
import { sheetDateSerial } from '@/sheets/sheetDateSerial';
import { OrdersSheetsClient } from '@/sheets/OrdersSheetsClient';

export const ORDERS_TAB_TITLE = 'заказы';

const HEADER_ROWS = 1;
const EMPTY_ROW = ORDERS_TAB_HEADERS.map(() => '');

/** The rows of the listed orders that are not on the tab yet. */
function pickNewRows(request: { listed: ListedOrder[]; rows: (string | number)[][]; date: number }): (string | number)[][] {
  const { listed, rows, date } = request;
  const known = new Set(rows.map((row) => Number(row[1])));
  return listed.filter((order) => !known.has(order.id)).map((order) => [date, order.id, order.source, order.smm ?? '', '']);
}

/** The "заказы" tab in the separate spreadsheet of the orders: one row per order, with the date, the order number, its source and empty "СММ" and "Ссылка на Reels" columns filled in by hand. */
@Injectable()
export class OrdersTabWriter {
  constructor(private readonly client: OrdersSheetsClient) {}

  /**
   * Adds the orders of a shift or day report below the rows already there and gives the new rows their look; an empty row separates a new date from the
   * previous one. An order that is on the tab is left alone, so sending a report again never doubles it and never wipes the "СММ" name or the link
   * written next to it.
   */
  async writeOrders(report: { date: string; listedOrders?: ListedOrder[] }): Promise<void> {
    const listed = report.listedOrders ?? [];
    if (listed.length === 0) return;
    const sheet = await this.client.findOrAddSheet(ORDERS_TAB_TITLE);
    if (sheet.created) await this.buildTab(sheet);
    const rows = await this.client.readValues(`'${ORDERS_TAB_TITLE}'!A${HEADER_ROWS + 1}:B`);
    const values = pickNewRows({ listed, rows, date: sheetDateSerial(report.date) });
    if (values.length > 0) await this.addRows({ sheet, rows, values });
  }

  /** Writes the rows right below the filled ones (after an empty row when the date is new) and formats them, but not the empty row. */
  private async addRows(request: { sheet: { sheetId: number }; rows: (string | number)[][]; values: (string | number)[][] }): Promise<void> {
    const { sheet, rows, values } = request;
    const separated = rows.length > 0 && rows.at(-1)?.[0] !== values[0][0];
    const rowFrom = HEADER_ROWS + rows.length + (separated ? 1 : 0);
    const range = `'${ORDERS_TAB_TITLE}'!A${HEADER_ROWS + rows.length + 1}`;
    await this.client.ensureRows({ sheetId: sheet.sheetId, lastRow: rowFrom + values.length });
    await this.client.writeValues({ range, values: separated ? [EMPTY_ROW, ...values] : values });
    await this.client.batchUpdate(buildRowRequests({ sheetId: sheet.sheetId, rowFrom, rowTo: rowFrom + values.length }));
  }

  /** The header, the frozen first row and the column widths. */
  async buildTab(sheet: { sheetId: number }): Promise<void> {
    await this.client.writeValues({ range: `'${ORDERS_TAB_TITLE}'!A1`, values: [ORDERS_TAB_HEADERS] });
    await this.client.batchUpdate(buildTabRequests(sheet.sheetId));
  }
}
