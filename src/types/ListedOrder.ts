export type ListedOrder = {
  id: number;
  /** The source of the order as the reports name it ("Инста 1"); the "not found" text when Sitniks does not know the order. */
  source: string;
  /** What goes into the "СММ" column of the orders tab right away ("Прямой эфир" for the live stream orders); empty when the SMM is written by hand. */
  smm?: string;
};
