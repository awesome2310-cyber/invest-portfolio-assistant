import { describe, expect, it } from "vitest";
import { projectPortfolio } from "@/lib/allocation/montecarlo";
import { datedDrawdown, maxDrawdown } from "@/lib/risk/drawdown";
import { aggregateLookthrough } from "@/lib/risk/lookthrough";
import { replayStress } from "@/lib/risk/stress";
import { runScenario } from "@/lib/risk/whatif";
import { DEMO_PLAN } from "@/lib/desk/book";

describe("drawdown", () => {
  it("measures the fall from the peak to the later trough", () => {
    const stats = maxDrawdown([100, 120, 90, 110]);
    expect(stats.maxDrawdown).toBeCloseTo(90 / 120 - 1, 8);
    expect(stats.peakIndex).toBe(1);
    expect(stats.troughIndex).toBe(2);
    const dated = datedDrawdown([
      { date: "2020-01", value: 100 },
      { date: "2020-02", value: 80 },
    ]);
    expect(dated.maxDrawdown).toBeCloseTo(-0.2, 8);
    expect(dated.peakDate).toBe("2020-01");
    expect(dated.troughDate).toBe("2020-02");
  });
});

describe("stress replay", () => {
  it("drops a global-equity book in early 2020 and again across 2008", () => {
    const weights = {
      thai_equity: 0,
      global_equity: 1,
      em_equity: 0,
      bonds: 0,
      gold: 0,
      reit: 0,
      cash: 0,
    };
    const covid = replayStress(weights, "covid");
    expect(covid.maxDrawdown).toBeLessThan(-0.15);
    expect(covid.endMultiple).toBeGreaterThan(0);
    const crisis = replayStress(weights, "gfc");
    expect(crisis.maxDrawdown).toBeLessThan(-0.3);
  });

  it("keeps a cash book near flat", () => {
    const cash = replayStress(
      { thai_equity: 0, global_equity: 0, em_equity: 0, bonds: 0, gold: 0, reit: 0, cash: 1 },
      "covid",
    );
    expect(Math.abs(cash.maxDrawdown)).toBeLessThan(0.02);
  });
});

describe("goal probability", () => {
  const plan = { ...DEMO_PLAN, timelineYears: 2, monthlyContribution: 0, amount: 100 };

  it("is zero when the goal is tiny and one when the goal is unreachable", () => {
    const easy = projectPortfolio(plan, { paths: 30, seed: 3, goal: 1 });
    const impossible = projectPortfolio(plan, { paths: 30, seed: 3, goal: 1e15 });
    expect(easy.goalMiss).toBe(0);
    expect(impossible.goalMiss).toBe(1);
  });

  it("a crash year lowers the median and raises the chance of missing", () => {
    const base = runScenario(plan, {}, 40);
    const crashed = runScenario(plan, { crashYear: 1 }, 40);
    expect(crashed.projection.terminal.p50).toBeLessThan(base.projection.terminal.p50);
    expect(crashed.projection.goalMiss ?? 0).toBeGreaterThanOrEqual(base.projection.goalMiss ?? 0);
  });
});

describe("look-through", () => {
  it("adds a stock that is held directly and inside a fund", () => {
    const result = aggregateLookthrough(
      [
        { symbol: "FUND", weight: 0.5 },
        { symbol: "AAPL", weight: 0.5 },
      ],
      {
        funds: {
          FUND: {
            source: "fixture",
            coverage: 0.4,
            proxy: false,
            holdings: [
              { symbol: "AAPL", name: "Apple", weight: 0.2 },
              { symbol: "MSFT", name: "Microsoft", weight: 0.2 },
            ],
            sectors: [{ sector: "technology", weight: 1 }],
          },
        },
      },
    );
    const apple = result.names.find((name) => name.symbol === "AAPL");
    expect(apple?.weight).toBeCloseTo(0.5 + 0.5 * 0.2, 8);
    expect(apple?.sources).toEqual(["FUND", "AAPL"]);
    expect(result.warnings.some((warning) => warning.kind === "overlap" && warning.symbol === "AAPL")).toBe(true);
    expect(result.warnings.some((warning) => warning.kind === "name" && warning.level === "act")).toBe(true);
    expect(result.sectors[0]).toMatchObject({ sector: "technology", weight: 0.5 });
  });
});
