export type Chat = {
  id?: string;
  status: string;
  initialSource: string;
  ownerId?: string;
  ownerName?: string;
  assignedManagerId?: number;
  assignedManagerName?: string;
  lastMessageCreatedAt: string;
  tags?: string[];
};
