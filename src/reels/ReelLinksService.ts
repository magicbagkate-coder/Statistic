import { Injectable, Logger } from '@nestjs/common';

import type { OrderInfo } from '@/types/OrderInfo';

import { describeError } from '@/common/describeError';
import { waitMillis } from '@/common/waitMillis';
import { pickReelLink } from '@/reels/pickReelLink';
import { SitniksService } from '@/sitniks/SitniksService';
import { COMMENT_PAUSE_MS } from '@/sitniks/sitniksLimits';
import { OrdersSheetsClient } from '@/sheets/OrdersSheetsClient';
import { ORDERS_TAB_TITLE } from '@/sheets/OrdersTabWriter';
import { sheetDateSerial } from '@/sheets/sheetDateSerial';

const FIRST_DATA_ROW = 2;
const LINK_COLUMN = 'E';

type EmptyLinkRow = { row: number; orderId: number };

/** Puts the link to the Reels the client commented under into the "Ссылка на Reels" cells of the orders tab that are still empty. */
@Injectable()
export class ReelLinksService {
  private readonly logger = new Logger(ReelLinksService.name);

  constructor(
    private readonly client: OrdersSheetsClient,
    private readonly sitniks: SitniksService,
  ) {}

  /** Fills the empty link cells of the orders of one date and tells how many links were written. A filled cell is never touched. */
  async fillLinks(date: string): Promise<number> {
    const empty = await this.emptyRows(date);
    if (empty.length === 0) return 0;
    const orders = await this.sitniks.fetchOrders(empty.map((item) => item.orderId));
    const byId = new Map(orders.map((order) => [order.id, order]));
    let written = 0;
    for (const item of empty) {
      const order = byId.get(item.orderId);
      if (order && (await this.fillRow({ row: item.row, order }))) written += 1;
    }
    return written;
  }

  private async emptyRows(date: string): Promise<EmptyLinkRow[]> {
    const serial = sheetDateSerial(date);
    const rows = await this.client.readValues(`'${ORDERS_TAB_TITLE}'!A${FIRST_DATA_ROW}:E`);
    return rows
      .map((row, index) => ({ row: index + FIRST_DATA_ROW, orderId: Number(row[1]), isDay: Number(row[0]) === serial, hasLink: Boolean(row[4]) }))
      .filter((item) => item.isDay && item.orderId > 0 && !item.hasLink)
      .map((item) => ({ row: item.row, orderId: item.orderId }));
  }

  /** One order: an order that cannot be checked now is only logged, the next ones are still checked. */
  private async fillRow(request: { row: number; order: OrderInfo }): Promise<boolean> {
    const { row, order } = request;
    if (!order.chatId || !order.createdAt) return false;
    try {
      const comments = await this.sitniks.fetchChatComments(order.chatId);
      await waitMillis(COMMENT_PAUSE_MS);
      const link = pickReelLink({ comments, orderCreatedAt: order.createdAt });
      if (!link) return false;
      await this.client.writeValues({ range: `'${ORDERS_TAB_TITLE}'!${LINK_COLUMN}${row}`, values: [[link]] });
      return true;
    } catch (error) {
      this.logger.warn(`Reels link of order ${order.id} not checked: ${describeError(error)}`);
      return false;
    }
  }
}
