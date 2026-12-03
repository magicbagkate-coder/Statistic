/** How many chats of a shift carry the tags of one person: taken into work ("Р…" leader, "С…" senior) and made into orders ("Заказ …"). */
export type StaffTagCount = {
  /** The person's name as `normalizePersonName` writes it. */
  name: string;
  taken: number;
  orders: number;
};
