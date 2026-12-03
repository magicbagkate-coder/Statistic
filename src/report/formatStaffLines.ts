import type { StaffLine } from '@/types/StaffLine';

import { REPORT_TEXTS } from '@/report/reportTexts';

function formatLine(line: StaffLine): string {
  const role = line.role === 'leader' ? REPORT_TEXTS.staffLeader : REPORT_TEXTS.staffSenior;
  return `${role} ${line.name}: ${REPORT_TEXTS.staffTaken} ${line.taken} · ${REPORT_TEXTS.staffOrders} ${line.orders}`;
}

/** The lines below the shift report, after an empty line; nothing when the shift has no such lines. */
export function formatStaffLines(lines: StaffLine[] | undefined): string[] {
  if (!lines || lines.length === 0) return [];
  return ['', ...lines.map(formatLine)];
}
