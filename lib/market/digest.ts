export interface DigestItem {
  symbol: string;
  title: string;
  source: string;
  publishedAt: string;
  sentiment: number;
}

/** Newest headline for each symbol, newest first, plus a one-line tone. */
export function newsDigest(
  news: Record<string, { title: string; source: string; publishedAt: string; sentiment: number }[]>,
): { items: DigestItem[]; average: number | null; newest: string | null } {
  const items: DigestItem[] = [];
  for (const [symbol, rows] of Object.entries(news)) {
    const latest = [...rows].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))[0];
    if (!latest) continue;
    items.push({ symbol, ...latest });
  }
  items.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  if (!items.length) return { items, average: null, newest: null };
  const average = items.reduce((sum, item) => sum + item.sentiment, 0) / items.length;
  return { items, average, newest: items[0].publishedAt };
}
