import lookthroughFile from "@/public/market/lookthrough.json";

export interface LookName {
  symbol: string;
  name: string;
  weight: number;
  sources: string[];
}

export interface LookWarning {
  level: "watch" | "act";
  symbol: string;
  weight: number;
  kind: "name" | "sector" | "overlap" | "unexpanded";
}

const NAME_WATCH = 0.05;
const NAME_ACT = 0.1;
const SECTOR_WATCH = 0.25;
const SECTOR_ACT = 0.35;
const OVERLAP_WATCH = 0.01;

const STOCK_SECTOR: Record<string, string> = {
  "PTT.BK": "energy",
  "ADVANC.BK": "communication_services",
  "AOT.BK": "industrials",
  "CPNREIT.BK": "realestate",
  "WHART.BK": "realestate",
};

interface FundBook {
  funds: Record<
    string,
    {
      source: string;
      coverage: number;
      proxy: boolean;
      holdings: { symbol: string; name: string; weight: number }[];
      sectors: { sector: string; weight: number }[];
    }
  >;
}

export function aggregateLookthrough(
  positions: { symbol: string; weight: number }[],
  book: FundBook = lookthroughFile as FundBook,
): {
  names: LookName[];
  sectors: { sector: string; weight: number }[];
  warnings: LookWarning[];
  coverage: number;
} {
  const names = new Map<string, LookName>();
  const sectors = new Map<string, number>();
  const warnings: LookWarning[] = [];
  let covered = 0;
  let total = 0;

  for (const position of positions) {
    if (!(position.weight > 0)) continue;
    total += position.weight;
    const fund = book.funds[position.symbol];
    if (fund && (fund.holdings.length > 0 || fund.sectors.length > 0)) {
      covered += position.weight * Math.min(1, fund.coverage || fund.sectors.reduce((sum, row) => sum + row.weight, 0));
      for (const holding of fund.holdings) {
        addName(names, holding.symbol, holding.name, position.weight * holding.weight, position.symbol);
      }
      const sectorRows = fund.sectors.length ? fund.sectors : [{ sector: "unclassified", weight: 1 }];
      for (const sector of sectorRows) sectors.set(sector.sector, (sectors.get(sector.sector) ?? 0) + position.weight * sector.weight);
    } else {
      addName(names, position.symbol, position.symbol, position.weight, position.symbol);
      const sector = STOCK_SECTOR[position.symbol] ?? "unexpanded";
      sectors.set(sector, (sectors.get(sector) ?? 0) + position.weight);
      if (!STOCK_SECTOR[position.symbol]) {
        warnings.push({ level: "watch", symbol: position.symbol, weight: position.weight, kind: "unexpanded" });
      }
    }
  }

  const nameRows = [...names.values()].sort((a, b) => b.weight - a.weight);
  for (const name of nameRows) {
    if (name.weight >= NAME_ACT) warnings.push({ level: "act", symbol: name.symbol, weight: name.weight, kind: "name" });
    else if (name.weight >= NAME_WATCH) warnings.push({ level: "watch", symbol: name.symbol, weight: name.weight, kind: "name" });
    if (name.sources.length > 1 && name.weight >= OVERLAP_WATCH) {
      warnings.push({ level: "watch", symbol: name.symbol, weight: name.weight, kind: "overlap" });
    }
  }
  const sectorRows = [...sectors.entries()]
    .map(([sector, weight]) => ({ sector, weight }))
    .sort((a, b) => b.weight - a.weight);
  for (const sector of sectorRows) {
    if (sector.weight >= SECTOR_ACT) warnings.push({ level: "act", symbol: sector.sector, weight: sector.weight, kind: "sector" });
    else if (sector.weight >= SECTOR_WATCH) warnings.push({ level: "watch", symbol: sector.sector, weight: sector.weight, kind: "sector" });
  }

  return { names: nameRows, sectors: sectorRows, warnings, coverage: total > 0 ? covered / total : 0 };
}

function addName(names: Map<string, LookName>, symbol: string, name: string, weight: number, source: string) {
  const current = names.get(symbol) ?? { symbol, name, weight: 0, sources: [] };
  current.weight += weight;
  if (!current.sources.includes(source)) current.sources.push(source);
  names.set(symbol, current);
}
