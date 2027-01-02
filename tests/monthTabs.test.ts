import { describe, expect, it } from 'vitest';

import { findMonthTab } from '@/schedule/monthTabs';

const TITLES = ['март', 'Август', 'декабрь', 'январь 2027', 'managers'];

describe('findMonthTab', () => {
  it('finds the tab with the year in its name', () => {
    expect(findMonthTab({ titles: TITLES, date: '2027-01-02' })).toBe('январь 2027');
  });

  it('finds the tab without a year, whatever the letter case, and keeps the title as it is', () => {
    expect(findMonthTab({ titles: TITLES, date: '2026-12-31' })).toBe('декабрь');
    expect(findMonthTab({ titles: TITLES, date: '2026-08-01' })).toBe('Август');
  });

  it('prefers the tab of the year to the plain one and ignores extra spaces', () => {
    expect(findMonthTab({ titles: ['март', ' Март  2027 '], date: '2027-03-01' })).toBe(' Март  2027 ');
  });

  it('fails when there is no tab for the month', () => {
    expect(() => findMonthTab({ titles: TITLES, date: '2027-02-01' })).toThrow('нет вкладки «февраль 2027»');
    expect(() => findMonthTab({ titles: TITLES, date: '2028-01-01' })).toThrow('нет вкладки «январь 2028»');
  });
});
