/** A line below the shift report: how many chats the leader or a senior manager of the shift took into work and made into orders. */
export type StaffLine = {
  role: 'leader' | 'senior';
  name: string;
  taken: number;
  orders: number;
};
