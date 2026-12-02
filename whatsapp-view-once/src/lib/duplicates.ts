export function dedupeByPhone<T extends { phoneE164: string }>(
  rows: T[],
): { unique: T[]; duplicateCount: number } {
  const seen = new Set<string>();
  const unique: T[] = [];
  let duplicateCount = 0;
  for (const row of rows) {
    if (seen.has(row.phoneE164)) {
      duplicateCount += 1;
      continue;
    }
    seen.add(row.phoneE164);
    unique.push(row);
  }
  return { unique, duplicateCount };
}
