import type { sheets_v4 } from '@googleapis/sheets';

import { hexToColor } from '@/sheets/hexToColor';

export const ORDERS_TAB_HEADERS = ['Дата', 'Номер заказа', 'Источник', 'СММ', 'Ссылка на Reels'];

const FONT = 'Arial';
const FONT_SIZE = 11;
const HEADER_COLOR = '#d9d9d9';
const ORDER_COLOR = '#ffe599';
const BORDER_COLOR = '#666666';
const ORDER_COLUMN = 1;
const COLUMN_WIDTHS = [100, 140, 150, 180, 360];

const LINE = { style: 'SOLID', color: hexToColor(BORDER_COLOR) };
const TEXT = { fontFamily: FONT, fontSize: FONT_SIZE };

function cellRange(request: { sheetId: number; rowFrom: number; rowTo: number; columnFrom?: number; columnTo?: number }): sheets_v4.Schema$GridRange {
  const { sheetId, rowFrom, rowTo, columnFrom = 0, columnTo = ORDERS_TAB_HEADERS.length } = request;
  return { sheetId, startRowIndex: rowFrom, endRowIndex: rowTo, startColumnIndex: columnFrom, endColumnIndex: columnTo };
}

function format(request: { range: sheets_v4.Schema$GridRange; cell: sheets_v4.Schema$CellFormat }): sheets_v4.Schema$Request {
  const { range, cell } = request;
  return { repeatCell: { range, cell: { userEnteredFormat: cell }, fields: 'userEnteredFormat' } };
}

/** The look of the tab itself: the header row frozen, the width of each column. */
export function buildTabRequests(sheetId: number): sheets_v4.Schema$Request[] {
  const widths = COLUMN_WIDTHS.map((pixelSize, index) => ({
    updateDimensionProperties: {
      range: { sheetId, dimension: 'COLUMNS', startIndex: index, endIndex: index + 1 },
      properties: { pixelSize },
      fields: 'pixelSize',
    },
  }));
  const freeze = { updateSheetProperties: { properties: { sheetId, gridProperties: { frozenRowCount: 1 } }, fields: 'gridProperties.frozenRowCount' } };
  const header = format({
    range: cellRange({ sheetId, rowFrom: 0, rowTo: 1 }),
    cell: {
      textFormat: { ...TEXT, bold: true },
      backgroundColor: hexToColor(HEADER_COLOR),
      horizontalAlignment: 'CENTER',
      verticalAlignment: 'MIDDLE',
      borders: { top: LINE, bottom: LINE, left: LINE, right: LINE },
    },
  });
  return [freeze, ...widths, header];
}

/**
 * The look of data rows (zero-based, the end excluded): a font, centered text, a border around every cell, the dates in bold and the order numbers
 * on a yellow background. Rows are formatted when they are added, so the empty rows below stay plain.
 */
export function buildRowRequests(request: { sheetId: number; rowFrom: number; rowTo: number }): sheets_v4.Schema$Request[] {
  const { sheetId, rowFrom, rowTo } = request;
  const base = format({
    range: cellRange({ sheetId, rowFrom, rowTo }),
    cell: {
      textFormat: TEXT,
      horizontalAlignment: 'CENTER',
      verticalAlignment: 'MIDDLE',
      wrapStrategy: 'CLIP',
      borders: { top: LINE, bottom: LINE, left: LINE, right: LINE },
    },
  });
  const orders = {
    repeatCell: {
      range: cellRange({ sheetId, rowFrom, rowTo, columnFrom: ORDER_COLUMN, columnTo: ORDER_COLUMN + 1 }),
      cell: { userEnteredFormat: { backgroundColor: hexToColor(ORDER_COLOR), textFormat: { ...TEXT, bold: true } } },
      fields: 'userEnteredFormat(backgroundColor,textFormat)',
    },
  };
  const date = {
    repeatCell: {
      range: cellRange({ sheetId, rowFrom, rowTo, columnFrom: 0, columnTo: 1 }),
      cell: { userEnteredFormat: { numberFormat: { type: 'DATE', pattern: 'dd.MM.yyyy' }, textFormat: { ...TEXT, bold: true } } },
      fields: 'userEnteredFormat(numberFormat,textFormat)',
    },
  };
  return [base, orders, date];
}
