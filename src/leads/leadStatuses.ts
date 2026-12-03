export const FACEBOOK_STATUS = 'Фейсбук';
export const NEW_BOT_STATUS = 'Новий БОТ';
/** Payment details were sent to the client, the order is not paid yet. */
export const AWAITING_PAYMENT_STATUS = 'Очікуємо оплату або дані';
export const LIVE_STREAM_STATUS = 'Прямий ефір';
export const RETURNS_STATUS = 'Повернення';
export const SERVICE_REQUEST_STATUS = 'Сервісне звернення';
/** Counted for the whole day on its own, like the live stream: it is not a shift lead status. */
export const TIKTOK_STATUS = 'Тикток';

export const SERVICE_MANAGER_NAME = 'Аліна Хоніч';

/** Accounts that never work a shift (the administrator's test account and the shared shop account). */
export const IGNORED_MANAGER_NAMES: readonly string[] = ['Magicbag', 'Катерина Малюк'];

/** A second tag of the same person, counted like the "Р…", "С…" and "М…" tags: the chat is taken into work by the person with the normalized name. */
export const STAFF_TAG_ALIASES: readonly { name: string; tag: string }[] = [{ name: 'наташа', tag: 'Наталія Попович' }];

export const TARGET_STATUSES: ReadonlySet<string> = new Set([
  'Новий',
  'Вибір товару',
  AWAITING_PAYMENT_STATUS,
  'Очікуємо оплату (нагадування)',
  'Замовлення закордон',
  'Резерв (товар відсутній)',
  'Замовлення створено',
  'Бронь',
]);

export const LEAD_STATUSES: ReadonlySet<string> = new Set([
  ...TARGET_STATUSES,
  FACEBOOK_STATUS,
  NEW_BOT_STATUS,
  'В роботі',
  'Рассылка (напоминание об оплате)',
]);
