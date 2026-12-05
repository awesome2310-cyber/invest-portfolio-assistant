import { targetReturnFor } from "@/lib/allocation/engine";
import { projectPortfolio } from "@/lib/allocation/montecarlo";
import type { MoneyGoal } from "@/lib/life/types";

/** End-of-month contributions, same order as the Monte Carlo. */
export function requiredMonthly(current: number, target: number, annualReturn: number, years: number): number {
  const months = Math.max(1, Math.round(years) * 12);
  const rate = annualReturn / 12;
  const grown = current * (1 + rate) ** months;
  const gap = target - grown;
  if (gap <= 0) return 0;
  if (Math.abs(rate) < 1e-12) return gap / months;
  return (gap * rate) / ((1 + rate) ** months - 1);
}

export interface GoalSummary {
  goal: MoneyGoal;
  planningReturn: number;
  requiredMonthly: number;
  funded: number;
  miss: number | null;
}

export function summarizeGoal(goal: MoneyGoal, paths = 40): GoalSummary {
  const planningReturn = targetReturnFor(goal.riskScore);
  const required = requiredMonthly(goal.alreadySaved, goal.target, planningReturn, goal.timelineYears);
  let miss: number | null = null;
  if (goal.target > 0 && goal.timelineYears >= 1) {
    const projection = projectPortfolio(
      {
        timelineYears: goal.timelineYears,
        amount: Math.max(0, goal.alreadySaved),
        currency: "THB",
        riskScore: goal.riskScore,
        monthlyContribution: Math.max(0, goal.monthlyContribution),
        marketPreference: "balanced",
        taxWrapper: "none",
      },
      { paths, seed: 19 + goal.timelineYears, goal: goal.target },
    );
    miss = projection.goalMiss;
  }
  return {
    goal,
    planningReturn,
    requiredMonthly: required,
    funded: goal.target > 0 ? goal.alreadySaved / goal.target : 0,
    miss,
  };
}

export function overallGoals(goals: MoneyGoal[]): {
  pledged: number;
  required: number;
  saved: number;
  target: number;
} {
  return {
    pledged: goals.reduce((sum, goal) => sum + Math.max(0, goal.monthlyContribution), 0),
    required: goals.reduce(
      (sum, goal) => sum + requiredMonthly(goal.alreadySaved, goal.target, targetReturnFor(goal.riskScore), goal.timelineYears),
      0,
    ),
    saved: goals.reduce((sum, goal) => sum + Math.max(0, goal.alreadySaved), 0),
    target: goals.reduce((sum, goal) => sum + Math.max(0, goal.target), 0),
  };
}
