import type { LifePlan, MoneyGoal, Debt, Household } from "@/lib/life/types";
import { emptyHousehold, emptyLife } from "@/lib/life/types";

const KINDS = new Set(["retirement", "house", "education", "other"]);

export function normalizeLife(value: unknown): LifePlan {
  if (!value || typeof value !== "object") return emptyLife();
  const raw = value as Partial<LifePlan>;
  return {
    goals: Array.isArray(raw.goals) ? raw.goals.map(normalizeGoal).filter((goal): goal is MoneyGoal => goal != null) : [],
    debts: Array.isArray(raw.debts) ? raw.debts.map(normalizeDebt).filter((debt): debt is Debt => debt != null) : [],
    household: normalizeHousehold(raw.household),
  };
}

function normalizeGoal(value: unknown): MoneyGoal | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<MoneyGoal>;
  if (typeof raw.id !== "string" || typeof raw.name !== "string") return null;
  return {
    id: raw.id,
    name: raw.name,
    kind: KINDS.has(raw.kind as string) ? (raw.kind as MoneyGoal["kind"]) : "other",
    target: num(raw.target),
    timelineYears: Math.max(1, Math.round(num(raw.timelineYears) || 1)),
    riskScore: Math.min(100, Math.max(0, num(raw.riskScore))),
    monthlyContribution: num(raw.monthlyContribution),
    alreadySaved: num(raw.alreadySaved),
  };
}

function normalizeDebt(value: unknown): Debt | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<Debt>;
  if (typeof raw.id !== "string" || typeof raw.name !== "string") return null;
  return {
    id: raw.id,
    name: raw.name,
    balance: num(raw.balance),
    annualRate: num(raw.annualRate),
    monthlyPayment: num(raw.monthlyPayment),
  };
}

function normalizeHousehold(value: unknown): Household {
  const base = emptyHousehold();
  if (!value || typeof value !== "object") return base;
  const raw = value as Partial<Household>;
  return {
    monthlyEssentials: num(raw.monthlyEssentials),
    emergencyMonths: raw.emergencyMonths == null ? 6 : num(raw.emergencyMonths),
    extraCash: num(raw.extraCash),
    salary: num(raw.salary),
    pvdBalance: num(raw.pvdBalance),
    pvdEmployeeRate: num(raw.pvdEmployeeRate),
    pvdEmployerRate: num(raw.pvdEmployerRate),
    pvdReturn: raw.pvdReturn == null ? 0.05 : num(raw.pvdReturn),
    ssoMonths: num(raw.ssoMonths),
    ssoAverageWage: num(raw.ssoAverageWage),
    retirementSpending: num(raw.retirementSpending),
  };
}

function num(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}
