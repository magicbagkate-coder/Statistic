export type ParsedLive = {
  count: number;
  date?: string;
  /** The order numbers written under the count, when the service manager listed them. */
  orderIds?: number[];
};
