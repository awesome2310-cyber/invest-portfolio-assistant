import { dividendWithholding } from "@/lib/portfolio/tax";

export interface IncomeLine {
  symbol: string;
  month: number;
  gross: number;
  net: number;
  rate: number;
  estimated: true;
}

const MONTHS: Record<"SET" | "US" | "unlisted", number[]> = {
  SET: [5, 9],
  US: [3, 6, 9, 12],
  unlisted: [6, 12],
};

/**
 * Splits each holding's trailing yield across a regular set of months.
 * Those months are not the Stock Exchange of Thailand's XD dates.
 * Yields should carry their own as-of date. Thai listings use 10% withholding.
 * US listings use 15% with a W-8BEN and 30% without.
 */
export function incomeCalendar(
  positions: { symbol: string; marketValue: number; listing: "SET" | "US" | "unlisted" }[],
  yields: Record<string, number>,
  w8ben: boolean,
): { months: { month: number; gross: number; net: number; lines: IncomeLine[] }[]; annualGross: number; annualNet: number } {
  const buckets = Array.from({ length: 12 }, (_, index) => ({ month: index + 1, gross: 0, net: 0, lines: [] as IncomeLine[] }));
  for (const position of positions) {
    const yieldRate = yields[position.symbol];
    if (!(position.marketValue > 0) || !(yieldRate > 0)) continue;
    const annual = position.marketValue * yieldRate;
    const source = position.listing === "US" ? "us" : "thai";
    const tax = dividendWithholding({ gross: annual, source, w8ben: position.listing === "US" ? w8ben : false });
    const slots = MONTHS[position.listing];
    for (const month of slots) {
      const line: IncomeLine = {
        symbol: position.symbol,
        month,
        gross: annual / slots.length,
        net: tax.net / slots.length,
        rate: tax.rate,
        estimated: true,
      };
      const bucket = buckets[month - 1];
      bucket.gross += line.gross;
      bucket.net += line.net;
      bucket.lines.push(line);
    }
  }
  return {
    months: buckets,
    annualGross: buckets.reduce((sum, month) => sum + month.gross, 0),
    annualNet: buckets.reduce((sum, month) => sum + month.net, 0),
  };
}
