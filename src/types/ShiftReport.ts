import type { ListedOrder } from '@/types/ListedOrder';
import type { PlanValues } from '@/types/PlanValues';
import type { ReportRow } from '@/types/ReportRow';
import type { ShiftNumber } from '@/types/ShiftNumber';
import type { StaffLine } from '@/types/StaffLine';

export type ShiftReport = {
  date: string;
  shift: ShiftNumber;
  leader: string;
  leads: number;
  target: number;
  facebook: number;
  newBot: number;
  awaitingPayment?: number;
  orders: number;
  conversion?: number;
  plan?: PlanValues;
  rows: ReportRow[];
  missingOrders: number[];
  /** The leader and the senior managers of the shift with the chats they took into work and made into orders; shown below the report, not in the table. */
  staff?: StaffLine[];
  /** How many orders of the list have no "Заказ …" tag on their chat, so nobody is credited with them; absent in reports made before the tags were read. */
  untaggedOrders?: number;
  /** The numbered orders of the list with their sources, for the orders tab of the table; absent in reports made before that tab existed. */
  listedOrders?: ListedOrder[];
};
