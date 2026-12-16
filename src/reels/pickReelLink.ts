import type { ChatComment } from '@/types/ChatComment';

const REEL_MARK = '/reel/';

/** The link to the Reels that the client commented before making the order: the last comment before the order, and only when its post is a Reels. */
export function pickReelLink(request: { comments: ChatComment[]; orderCreatedAt: string }): string | undefined {
  const orderTime = Date.parse(request.orderCreatedAt);
  const before = request.comments.filter((comment) => Date.parse(comment.createdAt) <= orderTime);
  const last = [...before].sort((first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt))[0];
  return last?.postLink.includes(REEL_MARK) ? last.postLink : undefined;
}
