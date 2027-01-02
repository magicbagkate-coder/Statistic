import { Injectable } from '@nestjs/common';

import type { ScheduleEntry } from '@/types/ScheduleEntry';
import type { ShiftManagers } from '@/types/ShiftManagers';
import type { ShiftNumber } from '@/types/ShiftNumber';

import { capitalizeName } from '@/common/capitalizeName';
import { AppConfigService } from '@/config/AppConfigService';
import { classifyShiftCell } from '@/schedule/classifyShiftCell';
import { fetchSheetRows } from '@/schedule/fetchSheetRows';
import { findMonthTab, MANAGERS_TAB } from '@/schedule/monthTabs';
import { parseManagerNames } from '@/schedule/parseManagerNames';
import { readShiftEntries } from '@/schedule/readShiftEntries';
import { ScheduleSheetsClient } from '@/sheets/ScheduleSheetsClient';

const SERVICE_MANAGER_NAME = /сервис|сервіс/i;
const SENIOR_NAME = /старш/i;

@Injectable()
export class ScheduleService {
  constructor(
    private readonly appConfig: AppConfigService,
    private readonly sheets: ScheduleSheetsClient,
  ) {}

  /**
   * Returns the CRM names of managers working the shift on the date (YYYY-MM-DD), each name once. The service manager works apart from the shifts.
   * Names the managers tab does not know are reported as a problem instead of stopping the count.
   */
  async findShiftManagers(request: { date: string; shift: ShiftNumber }): Promise<ShiftManagers> {
    const spreadsheetId = this.appConfig.config.scheduleSpreadsheetId;
    const scheduled = await this.readScheduled(request);
    const crmNames = parseManagerNames(await fetchSheetRows({ spreadsheetId, tab: MANAGERS_TAB }));
    const known = scheduled.filter((entry) => crmNames.has(entry.name));
    const missing = scheduled.filter((entry) => !crmNames.has(entry.name)).map((entry) => entry.name);
    return {
      names: [...new Set(known.map((entry) => crmNames.get(entry.name) as string))],
      problems: missing.length > 0 ? [`нет во вкладке managers: ${missing.join(', ')}`] : [],
    };
  }

  /** Returns the first names of the senior managers ("старший", "старшая" in the schedule) working the shift on the date, each name once. */
  async findSeniors(request: { date: string; shift: ShiftNumber }): Promise<string[]> {
    const scheduled = await this.readScheduled(request);
    const seniors = scheduled.filter((entry) => SENIOR_NAME.test(entry.name));
    return [...new Set(seniors.map((entry) => capitalizeName(entry.name.trim().split(/\s+/)[0] ?? '')))];
  }

  /** The schedule entries of the shift on the date, without the service manager, who works apart from the shifts. */
  private async readScheduled(request: { date: string; shift: ShiftNumber }): Promise<ScheduleEntry[]> {
    const day = Number(request.date.slice(8, 10));
    const { sheets: titles } = await this.sheets.describeSpreadsheet();
    const tab = findMonthTab({ titles, date: request.date });
    const monthRows = await fetchSheetRows({ spreadsheetId: this.appConfig.config.scheduleSpreadsheetId, tab });
    return readShiftEntries(monthRows, day).filter((entry) => !SERVICE_MANAGER_NAME.test(entry.name) && classifyShiftCell(entry.cell).includes(request.shift));
  }
}
