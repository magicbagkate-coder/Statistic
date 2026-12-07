import type { LeadCounts } from '@/types/LeadCounts';
import type { OrderOwnerCount } from '@/types/OrderOwnerCount';
import type { StaffLine } from '@/types/StaffLine';

import { normalizePersonName } from '@/common/normalizePersonName';

/**
 * The leader named in the caption of the orders list and the senior managers the schedule puts on the shift: the chats each took into work
 * (from the snapshot of the shift) and the orders of the list each one made (from the tag of the chat of every order).
 * Nothing for a snapshot taken before the tags were counted.
 */
export function buildStaffLines(request: { leader: string; leads: LeadCounts; owners: OrderOwnerCount[] }): StaffLine[] {
  const { leader, leads, owners } = request;
  const staff = leads.staff;
  if (!staff) return [];
  const lineOf = (role: StaffLine['role'], name: string): StaffLine => {
    const key = normalizePersonName(name);
    return {
      role,
      name,
      taken: staff.find((entry) => entry.name === key)?.taken ?? 0,
      orders: owners.find((entry) => entry.name === key)?.orders ?? 0,
    };
  };
  const leaderKey = normalizePersonName(leader);
  const seniors = [...new Set(leads.seniors ?? [])].filter((name) => normalizePersonName(name) !== leaderKey);
  return [...(leader ? [lineOf('leader', leader)] : []), ...seniors.map((name) => lineOf('senior', name))];
}
