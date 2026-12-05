import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const listed = ["VOO", "VXUS", "VWO", "BND", "VNQ", "IAU", "SGOV", "TDEX.BK", "PTT.BK", "ADVANC.BK", "AOT.BK"];
const stocks = new Set(["PTT.BK", "ADVANC.BK", "AOT.BK"]);

function raw(text: string, key: string): number | null {
  const match = text.match(new RegExp(`${key}":\\{"raw":([0-9.eE+-]+)`));
  return match ? Number(match[1]) : null;
}

async function quote(symbol: string, suffix = ""): Promise<string | null> {
  try {
    const response = await fetch(`https://finance.yahoo.com/quote/${encodeURIComponent(symbol)}${suffix}`, {
      headers: { "user-agent": "Mozilla/5.0", accept: "text/html" },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) return null;
    return (await response.text()).replaceAll('\\"', '"');
  } catch {
    return null;
  }
}

function holdingsOf(text: string): { symbol: string; name: string; weight: number }[] {
  const marker = '"holdings":[';
  const index = text.indexOf(marker);
  if (index < 0) return [];
  const start = index + '"holdings":'.length;
  let depth = 0;
  for (let offset = 0; offset < 40000 && start + offset < text.length; offset += 1) {
    const char = text[start + offset];
    if (char === "[") depth += 1;
    else if (char === "]") {
      depth -= 1;
      if (depth === 0) {
        const rows = JSON.parse(text.slice(start, start + offset + 1)) as {
          symbol?: string;
          holdingName?: string;
          holdingPercent?: { raw?: number };
        }[];
        return rows
          .filter((row) => row.holdingPercent?.raw)
          .map((row) => ({
            symbol: row.symbol || row.holdingName || "",
            name: row.holdingName || row.symbol || "",
            weight: Math.round((row.holdingPercent?.raw ?? 0) * 1e6) / 1e6,
          }));
      }
    }
  }
  return [];
}

/** Update quoted fields when Yahoo's page answers. Hand-written Thai fund rows stay. */
export async function refreshReference(today = new Date().toISOString().slice(0, 10)) {
  const root = process.cwd();
  const fundPath = path.join(root, "public/market/fundamentals.json");
  const lookPath = path.join(root, "public/market/lookthrough.json");
  const fundamentals = JSON.parse(readFileSync(fundPath, "utf8")) as {
    checked: string;
    items: Record<string, { pe: number | null; dividendYield: number | null; earningsGrowth: number | null; aum: number | null; asOf: string; source: string }>;
  };
  const look = JSON.parse(readFileSync(lookPath, "utf8")) as {
    checked: string;
    funds: Record<string, { coverage: number; holdings: unknown[]; sectors: unknown[]; source: string }>;
  };
  let hits = 0;
  for (const symbol of listed) {
    const page = await quote(symbol);
    if (!page) continue;
    hits += 1;
    const current = fundamentals.items[symbol];
    if (!current) continue;
    current.pe = raw(page, "trailingPE");
    current.dividendYield = stocks.has(symbol) ? raw(page, "dividendYield") : raw(page, "yield");
    current.earningsGrowth = raw(page, "earningsQuarterlyGrowth");
    current.aum = raw(page, "totalAssets");
    current.asOf = today;
    current.source = `Yahoo Finance quote page for ${symbol}, checked ${today}. Tracking error was not in the fields returned.`;
    if (!stocks.has(symbol)) {
      const held = await quote(symbol, "/holdings/");
      const names = held ? holdingsOf(held) : [];
      if (names.length && look.funds[symbol]) {
        look.funds[symbol].holdings = names;
        look.funds[symbol].coverage = Math.round(names.reduce((sum, row) => sum + row.weight, 0) * 1e6) / 1e6;
        look.funds[symbol].source = `Yahoo Finance holdings page for ${symbol}, checked ${today}.`;
      }
    }
  }
  if (!hits) {
    console.log("Reference pages did not answer. Kept the bundled fundamentals.");
    return;
  }
  fundamentals.checked = today;
  look.checked = today;
  if (look.funds["K-US500X-A(A)"] && look.funds.VOO) {
    look.funds["K-US500X-A(A)"].holdings = look.funds.VOO.holdings;
    look.funds["K-US500X-A(A)"].coverage = look.funds.VOO.coverage;
  }
  writeFileSync(fundPath, `${JSON.stringify(fundamentals, null, 2)}\n`);
  writeFileSync(lookPath, `${JSON.stringify(look, null, 2)}\n`);
  console.log(`Updated fundamentals from ${hits} Yahoo pages.`);
}
