/**
 * The first word of a name in lower case with the Ukrainian letters written the Russian way, so that "Аліна" in the schedule,
 * "Алина" in a caption and "САлина" in a tag are the same person.
 */
export function normalizePersonName(name: string): string {
  const first = name.trim().toLowerCase().split(/\s+/)[0] ?? '';
  return first.replace(/і|ї/g, 'и').replace(/є|ё/g, 'е');
}
