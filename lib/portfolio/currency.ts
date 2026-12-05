import { CATALOG } from "@/lib/allocation/instruments";
import { factsFor, type InstrumentFacts } from "@/lib/allocation/expenses";
import type { Currency } from "@/lib/allocation/types";

export interface ExposureBuckets {
  thb: number;
  usd: number;
  other: number;
}

export function factsBySymbol(symbol: string): { id: string; facts: InstrumentFacts } | null {
  const item = CATALOG.find((entry) => entry.symbol === symbol);
  if (!item) return null;
  const facts = factsFor(item.id);
  if (!facts) return null;
  return { id: item.id, facts };
}

/**
 * Quote currency is the currency of the price. After the hedge, a dynamic
 * feeder is split by the factsheet hedge ratio. An unhedged US listing of
 * non-US stocks is "other": the share is a dollar price, the companies are not.
 */
export function exposureOf(input: {
  symbol: string;
  tradingCurrency: Currency;
  marketValueThb: number;
}): ExposureBuckets & { hedge: InstrumentFacts["hedge"]; hedgeRatio: number; quote: Currency } {
  const known = factsBySymbol(input.symbol);
  const value = input.marketValueThb;
  if (!known) {
    return {
      thb: input.tradingCurrency === "THB" ? value : 0,
      usd: input.tradingCurrency === "USD" ? value : 0,
      other: 0,
      hedge: "not_applicable",
      hedgeRatio: 0,
      quote: input.tradingCurrency,
    };
  }
  const ratio = Math.min(1, Math.max(0, known.facts.hedgeRatio));
  const hedged = value * ratio;
  const open = value - hedged;
  if (known.facts.economic === "THB" || known.facts.hedge === "not_applicable") {
    return { thb: value, usd: 0, other: 0, hedge: known.facts.hedge, hedgeRatio: ratio, quote: input.tradingCurrency };
  }
  if (known.facts.economic === "global_basket") {
    return { thb: hedged, usd: 0, other: open, hedge: known.facts.hedge, hedgeRatio: ratio, quote: input.tradingCurrency };
  }
  return { thb: hedged, usd: open, other: 0, hedge: known.facts.hedge, hedgeRatio: ratio, quote: input.tradingCurrency };
}

export function sumExposure(rows: ExposureBuckets[]): ExposureBuckets {
  return rows.reduce(
    (sum, row) => ({ thb: sum.thb + row.thb, usd: sum.usd + row.usd, other: sum.other + row.other }),
    { thb: 0, usd: 0, other: 0 },
  );
}
