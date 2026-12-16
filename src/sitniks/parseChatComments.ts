import type { ChatComment } from '@/types/ChatComment';

type RawComment = { createdAt?: string; post?: { link?: string } };

export function parseChatComments(body: unknown): ChatComment[] {
  const items = typeof body === 'object' && body !== null ? Reflect.get(body, 'data') : undefined;
  if (!Array.isArray(items)) throw new Error('Sitniks comment response has an unexpected shape');
  return (items as RawComment[]).map((item) => ({ createdAt: item.createdAt ?? '', postLink: item.post?.link ?? '' }));
}
