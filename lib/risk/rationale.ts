import { CATALOG } from "@/lib/allocation/instruments";
import { factsFor } from "@/lib/allocation/expenses";
import type { InstrumentLine } from "@/lib/allocation/types";

export interface PickComparison {
  id: string;
  symbol: string;
  name: string;
  expenseRatio: number | null;
  hedge: string;
  access: string;
  liquidity: string;
  tracking: string;
}

export function whyThisPick(line: Pick<InstrumentLine, "id" | "role" | "assetClass" | "listing" | "symbol">): {
  because: string[];
  alternatives: PickComparison[];
} {
  const item = CATALOG.find((entry) => entry.id === line.id);
  const facts = factsFor(line.id);
  const peers = CATALOG.filter((entry) => entry.assetClass === line.assetClass && entry.id !== line.id);
  const cheapest = [...peers].sort((a, b) => (a.expenseRatio ?? 1) - (b.expenseRatio ?? 1))[0];
  const because = [
    line.role === "satellite"
      ? "It is a satellite: a single name inside a sleeve that already has a broad fund."
      : line.role === "residual"
        ? "It is the residual cash from board-lot rounding, parked in the money-market fund."
        : "It is a core line for this sleeve.",
  ];
  if (facts && cheapest?.expenseRatio != null && facts.expenseRatio <= cheapest.expenseRatio + 1e-6) {
    because.push("Among the other lines in this sleeve on the desk, its expense ratio is the lowest.");
  } else if (facts && cheapest) {
    because.push(
      `Its expense ratio is ${(facts.expenseRatio * 100).toFixed(2)}%. ${cheapest.symbol} in the same sleeve is ${((cheapest.expenseRatio ?? 0) * 100).toFixed(2)}%.`,
    );
  }
  if (facts) {
    because.push(
      facts.hedge === "full"
        ? "The factsheet describes the currency hedge as full."
        : facts.hedge === "dynamic"
          ? `The hedge is dynamic. The last printed ratio was ${(facts.hedgeRatio * 100).toFixed(2)}%.`
          : facts.hedge === "unhedged"
            ? "The currency is not hedged back to baht."
            : "The assets are already baht assets, so there is no currency hedge to apply.",
    );
    because.push(facts.expenseSource);
  }
  if (item) because.push(item.access.map((note) => note.title).join(". ") + ".");
  const alternatives = peers.slice(0, 3).map((peer) => compare(peer.id));
  return { because, alternatives };
}

export function compare(id: string): PickComparison {
  const item = CATALOG.find((entry) => entry.id === id);
  const facts = factsFor(id);
  if (!item || !facts) {
    return { id, symbol: id, name: id, expenseRatio: null, hedge: "", access: "", liquidity: "", tracking: "" };
  }
  return {
    id,
    symbol: item.symbol,
    name: item.name,
    expenseRatio: facts.expenseRatio,
    hedge: facts.hedge === "not_applicable" ? "Baht asset" : `${facts.hedge} ${(facts.hedgeRatio * 100).toFixed(0)}%`,
    access: item.access.map((note) => note.title).join(", "),
    liquidity: item.listing === "SET" ? "SET board lot of 100" : item.listing === "US" ? "US listing, usually fractional" : "Unlisted fund units",
    tracking: item.proxyYahoo
      ? `No own Yahoo tape. The chart follows ${item.proxyYahoo}.`
      : item.yahooSymbol
        ? "Listed price is on the tape. Official tracking error was not in the fields read on 5 Dec 2026."
        : "No listed price on the tape.",
  };
}
