export interface JournalEntry {
  id: string;
  date: string;
  kind: "buy" | "sell" | "rebalance" | "hold";
  symbol: string;
  reason: string;
  expectation: string;
  /** YYYY-MM-DD. A reminder shows once this day has arrived and the note is still open. */
  reviewDate: string;
  reviewed: boolean;
}

export const DEMO_JOURNAL: JournalEntry[] = [
  {
    id: "j-advanc",
    date: "2025-01-08",
    kind: "buy",
    symbol: "ADVANC.BK",
    reason: "A satellite inside Thai equities, sized to a few board lots, not the core.",
    expectation: "It can lag TDEX. I still want the dividend and I will not add if it breaks the sleeve.",
    reviewDate: "2026-01-08",
    reviewed: false,
  },
  {
    id: "j-rebalance",
    date: "2026-02-01",
    kind: "rebalance",
    symbol: "",
    reason: "Global equities had drifted. New contributions go to the light sleeves first.",
    expectation: "The gap versus the target mix is back inside five points without a large sale.",
    reviewDate: "2026-12-20",
    reviewed: false,
  },
];

export function dueReviews(entries: JournalEntry[], today: string): JournalEntry[] {
  return entries.filter((entry) => !entry.reviewed && entry.reviewDate <= today);
}

export function normalizeJournal(value: unknown): JournalEntry[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const raw = item as Partial<JournalEntry>;
      if (typeof raw.id !== "string" || typeof raw.reason !== "string") return null;
      const kind = raw.kind === "sell" || raw.kind === "rebalance" || raw.kind === "hold" ? raw.kind : "buy";
      return {
        id: raw.id,
        date: typeof raw.date === "string" ? raw.date : "",
        kind,
        symbol: typeof raw.symbol === "string" ? raw.symbol : "",
        reason: raw.reason,
        expectation: typeof raw.expectation === "string" ? raw.expectation : "",
        reviewDate: typeof raw.reviewDate === "string" ? raw.reviewDate : "",
        reviewed: raw.reviewed === true,
      } satisfies JournalEntry;
    })
    .filter((entry): entry is JournalEntry => entry != null);
}
