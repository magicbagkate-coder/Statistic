/** How many chats of a shift were taken into work by one person, by the "Р…", "С…" and "М…" tags. */
export type StaffTagCount = {
  /** The person's name as `normalizePersonName` writes it. */
  name: string;
  taken: number;
};
