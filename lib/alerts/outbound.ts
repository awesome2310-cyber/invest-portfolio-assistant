export interface OutboundMessage {
  kind: "price" | "dividend" | "earnings" | "fund" | "freshness";
  title: string;
  body: string;
}

export interface FundamentalsFile {
  checked: string;
  items: Record<
    string,
    { kind?: string; dividendYield?: number | null; earningsGrowth?: number | null }
  >;
}

const PAY_MONTHS: Record<string, number[]> = {
  SET: [5, 9],
  US: [3, 6, 9, 12],
  fund: [6, 12],
};

export function buildOutbound(input: {
  today: string;
  fundamentals: FundamentalsFile;
  previous?: FundamentalsFile;
  moves?: { symbol: string; change: number }[];
  held?: string[];
}): OutboundMessage[] {
  const messages: OutboundMessage[] = [];
  const month = Number(input.today.slice(5, 7));
  const held = input.held && input.held.length ? new Set(input.held) : null;
  const age = daysBetween(input.fundamentals.checked, input.today);
  if (age > 14) {
    messages.push({
      kind: "freshness",
      title: "Market fields are stale",
      body: `Fundamentals were checked ${input.fundamentals.checked}, ${age} days before ${input.today}.`,
    });
  }
  for (const move of input.moves ?? []) {
    if (held && !held.has(move.symbol)) continue;
    if (Math.abs(move.change) < 0.08) continue;
    messages.push({
      kind: "price",
      title: `${move.symbol} moved ${(move.change * 100).toFixed(1)}%`,
      body: "A five-session move past 8%. This is a prompt to look, not an instruction to trade.",
    });
  }
  for (const [symbol, item] of Object.entries(input.fundamentals.items)) {
    if (held && !held.has(symbol)) continue;
    const growth = item.earningsGrowth;
    if (item.kind === "stock" && growth != null && Math.abs(growth) >= 0.2) {
      messages.push({
        kind: "earnings",
        title: `${symbol} earnings growth is ${(growth * 100).toFixed(0)}%`,
        body: `Yahoo quarterly earnings growth as of ${input.fundamentals.checked}. A single quarter can be a weak base.`,
      });
    }
    const listing = symbol.endsWith(".BK") && !symbol.startsWith("K-") ? "SET" : item.kind === "stock" ? "US" : "fund";
    const months = symbol.endsWith(".BK") ? PAY_MONTHS.SET : listing === "US" ? PAY_MONTHS.US : PAY_MONTHS.fund;
    if ((item.dividendYield ?? 0) > 0 && months.includes(month)) {
      messages.push({
        kind: "dividend",
        title: `${symbol} is in an estimated income month`,
        body: `Trailing yield ${(item.dividendYield! * 100).toFixed(2)}% as of ${input.fundamentals.checked}. The month is a regular split, not an XD notice.`,
      });
    }
    const prior = input.previous?.items[symbol]?.dividendYield;
    if (prior != null && item.dividendYield != null && Math.abs(item.dividendYield - prior) >= 0.005) {
      messages.push({
        kind: "fund",
        title: `${symbol} yield changed`,
        body: `From ${(prior * 100).toFixed(2)}% to ${(item.dividendYield * 100).toFixed(2)}% between checks.`,
      });
    }
  }
  return messages;
}

export function deliveryMode(env: {
  RESEND_API_KEY?: string;
  ALERT_EMAIL?: string;
  LINE_CHANNEL_ACCESS_TOKEN?: string;
  LINE_USER_ID?: string;
}): "send" | "dry-run" {
  const email = Boolean(env.RESEND_API_KEY && env.ALERT_EMAIL);
  const line = Boolean(env.LINE_CHANNEL_ACCESS_TOKEN && env.LINE_USER_ID);
  return email || line ? "send" : "dry-run";
}

function daysBetween(start: string, end: string): number {
  const a = Date.parse(`${start}T00:00:00Z`);
  const b = Date.parse(`${end}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / 86_400_000);
}
