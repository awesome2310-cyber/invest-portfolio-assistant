import { targetReturnFor } from "@/lib/allocation/engine";
import { projectPortfolio } from "@/lib/allocation/montecarlo";
import type { AssetClass, PlanInput, Projection } from "@/lib/allocation/types";
import { goalValue } from "@/lib/risk/goal";

/** A hypothetical one-month drop, about the scale of February–March 2020. Not a forecast. */
export const CRASH_DROP: Partial<Record<AssetClass, number>> = {
  thai_equity: -0.32,
  global_equity: -0.3,
  em_equity: -0.34,
  bonds: -0.05,
  gold: 0.04,
  reit: -0.35,
  cash: 0,
};

export interface ScenarioInput {
  timelineYears?: number;
  monthlyContribution?: number;
  crashYear?: number;
}

export function runScenario(base: PlanInput, scenario: ScenarioInput, paths = 200): { projection: Projection; goal: number } {
  const input: PlanInput = {
    ...base,
    timelineYears: scenario.timelineYears ?? base.timelineYears,
    monthlyContribution: scenario.monthlyContribution ?? base.monthlyContribution,
  };
  const goal = goalValue(input.amount, input.monthlyContribution, targetReturnFor(input.riskScore), input.timelineYears);
  const crashYear = scenario.crashYear;
  const projection = projectPortfolio(input, {
    paths,
    seed: 11,
    goal,
    shock:
      crashYear && crashYear >= 1 && crashYear <= input.timelineYears
        ? { month: (crashYear - 1) * 12 + 1, extra: CRASH_DROP }
        : undefined,
  });
  return { projection, goal };
}
