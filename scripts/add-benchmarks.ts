import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { BENCHMARK_META, chooseSetTri } from "../lib/market/benchmarks.ts";
import type { MarketSnapshot } from "../lib/market/snapshot.ts";
import { fetchYahooDaily } from "../lib/market/yahoo.ts";

const target = path.join(process.cwd(), "public", "market", "snapshot.json");

async function main() {
  const snapshot = JSON.parse(readFileSync(target, "utf8")) as MarketSnapshot;
  const acwi = await fetchYahooDaily("ACWI", { adjusted: true });
  if (acwi?.length) {
    snapshot.bars.ACWI = {
      currency: "USD",
      closes: acwi.map((bar) => ({ date: bar.date, close: bar.close })),
    };
    console.log(`ACWI ${acwi.length} adjusted closes, last ${acwi.at(-1)?.date} ${acwi.at(-1)?.close}`);
  } else {
    console.log("ACWI fetch failed. Left any existing series in place.");
  }
  const setIndex = await fetchYahooDaily("^SET.BK");
  if (setIndex && setIndex.length > (snapshot.bars["^SET.BK"]?.closes.length ?? 0)) {
    snapshot.bars["^SET.BK"] = {
      currency: "THB",
      closes: setIndex.map((bar) => ({ date: bar.date, close: bar.close })),
    };
    console.log(`SET index ${setIndex.length} closes, last ${setIndex.at(-1)?.date} ${setIndex.at(-1)?.close}`);
  }
  const official = await fetchYahooDaily("^SETTRI.BK");
  if (official && official.length > 20) {
    snapshot.bars["^SETTRI.BK"] = { currency: "THB", closes: official.map((bar) => ({ date: bar.date, close: bar.close })) };
  }
  const setTri = chooseSetTri(snapshot.bars);
  if (setTri.closes.length) {
    snapshot.bars.SETTRI = { currency: "THB", closes: setTri.closes };
    snapshot.benchmarks = [setTri.meta, BENCHMARK_META[1]];
    console.log(`${setTri.meta.label} ${setTri.closes.length} points. proxy=${setTri.meta.proxy}`);
  }
  writeFileSync(target, `${JSON.stringify(snapshot, null, 2)}\n`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
