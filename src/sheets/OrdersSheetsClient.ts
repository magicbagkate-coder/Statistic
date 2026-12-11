import { Injectable } from '@nestjs/common';

import { SheetsClient } from '@/sheets/SheetsClient';

/** The same wrapper over the Google Sheets API, but for the separate spreadsheet of the orders, which the SMM managers work in. */
@Injectable()
export class OrdersSheetsClient extends SheetsClient {
  protected override spreadsheetId(): string {
    return this.appConfig.config.googleOrdersSpreadsheetId;
  }
}
