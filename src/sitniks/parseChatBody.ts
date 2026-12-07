import type { Chat } from '@/types/Chat';

function isChat(value: unknown): value is Chat {
  return typeof value === 'object' && value !== null && Reflect.has(value, 'id');
}

/** Reads the answer for one chat: the chat itself, or wrapped in the "data" field of the response. */
export function parseChatBody(body: unknown): Chat {
  const wrapped = typeof body === 'object' && body !== null ? Reflect.get(body, 'data') : undefined;
  const chat = wrapped ?? body;
  if (!isChat(chat)) throw new Error('Sitniks chat response has an unexpected shape');
  return chat;
}
