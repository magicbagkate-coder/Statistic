import type { StaffLine } from '@/types/StaffLine';

import { REPORT_TEXTS } from '@/report/reportTexts';

function formatLine(line: StaffLine): string {
  const role = line.role === 'leader' ? REPORT_TEXTS.staffLeader : REPORT_TEXTS.staffSenior;
  return `${role} ${line.name}: ${REPORT_TEXTS.staffTaken} ${line.taken} · ${REPORT_TEXTS.staffOrders} ${line.orders}`;
}

/**
 * The lines below the shift report, after an empty line: the leader and the senior managers, then how many orders have no "Заказ …" tag
 * (only when there are some). Nothing when there is nothing to say.
 */
export function formatStaffLines(request: { lines?: StaffLine[]; untagged?: number }): string[] {
  const { lines, untagged } = request;
  const texts = [...(lines ?? []).map(formatLine), ...(untagged ? [`${REPORT_TEXTS.untaggedOrders}: ${untagged}`] : [])];
  return texts.length > 0 ? ['', ...texts] : [];
}
