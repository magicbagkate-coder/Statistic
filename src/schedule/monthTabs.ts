export const MANAGERS_TAB = 'managers';

const MONTH_TABS: readonly string[] = [
  'январь',
  'февраль',
  'март',
  'апрель',
  'май',
  'июнь',
  'июль',
  'август',
  'сентябрь',
  'октябрь',
  'ноябрь',
  'декабрь',
];

/**
 * Finds the schedule tab of the date (YYYY-MM-DD) among the tabs of the spreadsheet: "январь 2027" first, then plain "январь".
 * A missing tab is an error: when asked for an unknown tab by name, Google silently returns the first one, with the schedule of another month.
 */
export function findMonthTab(request: { titles: string[]; date: string }): string {
  const { titles, date } = request;
  const month = MONTH_TABS[Number(date.slice(5, 7)) - 1];
  const monthWithYear = `${month} ${date.slice(0, 4)}`;
  const findTitle = (name: string): string | undefined => titles.find((title) => title.trim().replace(/\s+/g, ' ').toLowerCase() === name);
  const found = findTitle(monthWithYear) ?? findTitle(month);
  if (!found) throw new Error(`нет вкладки «${monthWithYear}»`);
  return found;
}
