import type { LeadCounts } from '@/types/LeadCounts';
import type { StaffLine } from '@/types/StaffLine';

import { normalizePersonName } from '@/common/normalizePersonName';

/**
 * The leader named in the caption of the orders list and the senior managers the schedule puts on the shift, each with the chats they took
 * into work and made into orders. Nothing for a snapshot taken before the tags were counted.
 */
export function buildStaffLines(request: { leader: string; leads: LeadCounts }): StaffLine[] {
  const { leader, leads } = request;
  const staff = leads.staff;
  if (!staff) return [];
  const lineOf = (role: StaffLine['role'], name: string): StaffLine => {
    const found = staff.find((entry) => entry.name === normalizePersonName(name));
    return { role, name, taken: found?.taken ?? 0, orders: found?.orders ?? 0 };
  };
  const leaderKey = normalizePersonName(leader);
  const seniors = [...new Set(leads.seniors ?? [])].filter((name) => normalizePersonName(name) !== leaderKey);
  return [...(leader ? [lineOf('leader', leader)] : []), ...seniors.map((name) => lineOf('senior', name))];
}
