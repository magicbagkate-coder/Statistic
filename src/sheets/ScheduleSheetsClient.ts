import { Injectable } from '@nestjs/common';

import { SheetsClient } from '@/sheets/SheetsClient';

/** The same wrapper over the Google Sheets API, but for the spreadsheet with the work schedule. */
@Injectable()
export class ScheduleSheetsClient extends SheetsClient {
  protected override spreadsheetId(): string {
    return this.appConfig.config.scheduleSpreadsheetId;
  }
}
