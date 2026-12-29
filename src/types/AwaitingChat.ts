/** A chat whose client got the payment details but has not paid yet. */
export type AwaitingChat = {
  id: string;
  /** The assigned manager; absent for a chat nobody took. */
  manager?: string;
};
