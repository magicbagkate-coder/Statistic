import { auth, sheets } from '@googleapis/sheets';
import { Injectable } from '@nestjs/common';

import type { sheets_v4 } from '@googleapis/sheets';
import type { SpreadsheetInfo } from '@/types/SpreadsheetInfo';

import { AppConfigService } from '@/config/AppConfigService';

const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
/** Rows added on top of the needed ones, so the sheet does not have to grow at every write. */
const SPARE_ROWS = 200;

/** A thin wrapper over the Google Sheets API for the data spreadsheet. */
@Injectable()
export class SheetsClient {
  private api?: sheets_v4.Sheets;

  constructor(protected readonly appConfig: AppConfigService) {}

  /** The title of the data spreadsheet and the names of its sheets: a quick check that the service account has access. */
  async describeSpreadsheet(): Promise<SpreadsheetInfo> {
    const response = await this.client().spreadsheets.get({
      spreadsheetId: this.spreadsheetId(),
      fields: 'properties.title,sheets.properties.title',
    });
    const spreadsheet = response.data;
    return {
      title: spreadsheet.properties?.title ?? '',
      sheets: (spreadsheet.sheets ?? []).map((sheet) => sheet.properties?.title ?? ''),
    };
  }

  /** The first sheet of the spreadsheet, where the table lives. */
  async firstSheet(): Promise<{ title: string; sheetId: number }> {
    const response = await this.client().spreadsheets.get({ spreadsheetId: this.spreadsheetId(), fields: 'sheets.properties(title,sheetId)' });
    const sheet = (response.data.sheets ?? [])[0];
    if (!sheet?.properties) throw new Error('The spreadsheet has no sheets');
    return { title: String(sheet.properties.title), sheetId: Number(sheet.properties.sheetId) };
  }

  /** The sheet with this title; it is added to the spreadsheet when there is none yet (then `created` is true). */
  async findOrAddSheet(title: string): Promise<{ title: string; sheetId: number; created: boolean }> {
    const response = await this.client().spreadsheets.get({ spreadsheetId: this.spreadsheetId(), fields: 'sheets.properties(title,sheetId)' });
    const existing = (response.data.sheets ?? []).find((sheet) => sheet.properties?.title === title);
    if (existing) return { title, sheetId: Number(existing.properties?.sheetId), created: false };
    return { title, sheetId: await this.addSheet(title), created: true };
  }

  private async addSheet(title: string): Promise<number> {
    const added = await this.client().spreadsheets.batchUpdate({
      spreadsheetId: this.spreadsheetId(),
      requestBody: { requests: [{ addSheet: { properties: { title } } }] },
    });
    return Number(added.data.replies?.[0]?.addSheet?.properties?.sheetId);
  }

  /** Adds rows at the bottom of the sheet when it ends above this row: Google refuses to write below the last row of the grid. */
  async ensureRows(request: { sheetId: number; lastRow: number }): Promise<void> {
    const { sheetId, lastRow } = request;
    const rowCount = await this.countRows(sheetId);
    if (rowCount >= lastRow) return;
    await this.batchUpdate([{ appendDimension: { sheetId, dimension: 'ROWS', length: lastRow - rowCount + SPARE_ROWS } }]);
  }

  /** How many rows the grid of the sheet has, the empty ones included. */
  private async countRows(sheetId: number): Promise<number> {
    const response = await this.client().spreadsheets.get({ spreadsheetId: this.spreadsheetId(), fields: 'sheets.properties(sheetId,gridProperties.rowCount)' });
    const properties = (response.data.sheets ?? []).map((sheet) => sheet.properties);
    return Number(properties.find((item) => item?.sheetId === sheetId)?.gridProperties?.rowCount);
  }

  /** Reads raw values (dates come back as numbers); trailing empty rows are not returned. */
  async readValues(range: string): Promise<(string | number)[][]> {
    const response = await this.client().spreadsheets.values.get({
      spreadsheetId: this.spreadsheetId(),
      range,
      valueRenderOption: 'UNFORMATTED_VALUE',
    });
    return (response.data.values ?? []) as (string | number)[][];
  }

  async writeValues(request: { range: string; values: (string | number)[][] }): Promise<void> {
    await this.client().spreadsheets.values.update({
      spreadsheetId: this.spreadsheetId(),
      range: request.range,
      valueInputOption: 'RAW',
      requestBody: { values: request.values },
    });
  }

  /** Removes everything from a sheet: values, merged cells and formatting. */
  async clearSheet(sheet: { title: string; sheetId: number }): Promise<void> {
    await this.client().spreadsheets.values.clear({ spreadsheetId: this.spreadsheetId(), range: `'${sheet.title}'` });
    await this.batchUpdate([
      { unmergeCells: { range: { sheetId: sheet.sheetId } } },
      { repeatCell: { range: { sheetId: sheet.sheetId }, cell: {}, fields: 'userEnteredFormat' } },
    ]);
  }

  async batchUpdate(requests: sheets_v4.Schema$Request[]): Promise<void> {
    await this.client().spreadsheets.batchUpdate({ spreadsheetId: this.spreadsheetId(), requestBody: { requests } });
  }

  protected spreadsheetId(): string {
    return this.appConfig.config.googleSpreadsheetId;
  }

  private client(): sheets_v4.Sheets {
    this.api ??= sheets({
      version: 'v4',
      auth: new auth.GoogleAuth({ keyFile: this.appConfig.config.googleCredentialsPath, scopes: [SHEETS_SCOPE] }),
    });
    return this.api;
  }
}
