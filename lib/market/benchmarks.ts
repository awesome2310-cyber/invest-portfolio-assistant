import type { SnapshotBar } from "@/lib/market/snapshot";
import { daysBetween } from "@/lib/portfolio/money";

/** Flat dividend accrual added to the SET price index. Yahoo does not publish SET TRI. */
export const SET_TRI_PROXY_YIELD = 0.03;

export const SET_TRI_NOTE =
  "Proxy, not the official SET total return index. Yahoo Finance has no SET TRI series (checked 5 Dec 2026; ^SETTRI.BK is not listed). Each day this line takes the stored SET index change and adds a flat 3% a year for dividends, on a 365-day count. Three percent is a round assumption near the cash yield of the Thai market in recent years, not a yield copied from a SET release on this date. The Stock Exchange of Thailand publishes the official index: set.or.th showed SET TRI at 12,036.74 as of 4 Dec 2026. This series is rebased to the stored SET index and will not match that level. Returns are the part to compare.";

export const SET_TRI_TDEX_NOTE =
  "Proxy, not the official SET total return index. On 5 Dec 2026 the Yahoo chart API returned only the latest level for ^SET.BK and has no SET TRI ticker. This line is the market price of TDEX, the ThaiDEX SET50 ETF, which aims to track the SET50 total return index. SET50 is the large-cap slice of the SET, not the whole market, and the ETF's fee and tracking difference stay in the price. The Stock Exchange of Thailand publishes the official SET TRI (12,036.74 as of 4 Dec 2026 on set.or.th). If a stored SET index history is longer than a few weeks, the desk instead compounds that history with a flat 3% a year for dividends.";

export const ACWI_NOTE =
  "Proxy for MSCI ACWI, not the index. The series is the Yahoo adjusted close of iShares MSCI ACWI ETF (ticker ACWI), which reinvests distributions in the adjustment. The ETF's own fee (about 0.30% on the Yahoo quote page) and its tracking difference stay in the line. Checked 5 Dec 2026.";

export interface BenchmarkMeta {
  id: "SETTRI" | "ACWI";
  label: string;
  proxy: boolean;
  note: string;
}

export const BENCHMARK_META: BenchmarkMeta[] = [
  { id: "SETTRI", label: "SET TRI proxy", proxy: true, note: SET_TRI_NOTE },
  { id: "ACWI", label: "ACWI ETF, adjusted", proxy: true, note: ACWI_NOTE },
];

/** Pick the best SET total-return series the stored tape can support. */
export function chooseSetTri(bars: Record<string, { closes: SnapshotBar[] } | undefined>): {
  closes: SnapshotBar[];
  meta: BenchmarkMeta;
} {
  const official = bars["^SETTRI.BK"]?.closes ?? [];
  if (official.length > 20) {
    return {
      closes: official,
      meta: { id: "SETTRI", label: "SET TRI", proxy: false, note: "Yahoo Finance series ^SETTRI.BK." },
    };
  }
  const set = bars["^SET.BK"]?.closes ?? [];
  if (set.length > 20) {
    return { closes: setTriProxyCloses(set), meta: BENCHMARK_META[0] };
  }
  return {
    closes: bars["TDEX.BK"]?.closes ?? [],
    meta: { id: "SETTRI", label: "SET50 TRI via TDEX", proxy: true, note: SET_TRI_TDEX_NOTE },
  };
}

export function setTriProxyCloses(setCloses: SnapshotBar[], yieldAnnual = SET_TRI_PROXY_YIELD): SnapshotBar[] {
  if (!setCloses.length) return [];
  const out: SnapshotBar[] = [{ date: setCloses[0].date, close: setCloses[0].close }];
  for (let index = 1; index < setCloses.length; index += 1) {
    const previous = setCloses[index - 1];
    const bar = setCloses[index];
    const ratio = previous.close > 0 ? bar.close / previous.close : 1;
    const accrual = (1 + yieldAnnual) ** (daysBetween(previous.date, bar.date) / 365);
    out.push({ date: bar.date, close: Math.round(out[index - 1].close * ratio * accrual * 10000) / 10000 });
  }
  return out;
}

export function closeOnOrBefore(closes: SnapshotBar[] | undefined, date: string): number | undefined {
  if (!closes?.length) return undefined;
  let found: number | undefined;
  for (const bar of closes) {
    if (bar.date <= date) found = bar.close;
    else break;
  }
  return found;
}

export function closeBefore(closes: SnapshotBar[] | undefined, date: string): number | undefined {
  if (!closes?.length) return undefined;
  let found: number | undefined;
  for (const bar of closes) {
    if (bar.date < date) found = bar.close;
    else break;
  }
  return found;
}

export function seriesReturn(closes: SnapshotBar[] | undefined, start: string, end: string): number | null {
  const endLevel = closeOnOrBefore(closes, end);
  const openLevel = closeBefore(closes, start) ?? closeOnOrBefore(closes, start);
  if (endLevel == null || openLevel == null || !(openLevel > 0)) return null;
  return endLevel / openLevel - 1;
}
