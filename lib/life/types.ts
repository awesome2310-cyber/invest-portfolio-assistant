export type GoalKind = "retirement" | "house" | "education" | "other";

export interface MoneyGoal {
  id: string;
  name: string;
  kind: GoalKind;
  /** Target nest egg, in baht. */
  target: number;
  timelineYears: number;
  riskScore: number;
  monthlyContribution: number;
  /** Already set aside for this goal, in baht. */
  alreadySaved: number;
}

export interface Debt {
  id: string;
  name: string;
  balance: number;
  /** Annual interest rate as a decimal. */
  annualRate: number;
  monthlyPayment: number;
}

export interface Household {
  /** Essential spending per month, in baht. The emergency target is a household rule of thumb, not a statute. */
  monthlyEssentials: number;
  emergencyMonths: number;
  /** Cash the ledger does not see: a bank account, for example. */
  extraCash: number;
  salary: number;
  pvdBalance: number;
  /** Employee contribution as a decimal of salary. */
  pvdEmployeeRate: number;
  pvdEmployerRate: number;
  /** Planning return for the provident fund, decimal per year. */
  pvdReturn: number;
  /** Months of Social Security contributions already paid. */
  ssoMonths: number;
  /** Wage used for the old-age formula, before the ceiling. */
  ssoAverageWage: number;
  /** Monthly spending wanted in retirement, in today's baht. */
  retirementSpending: number;
}

export interface LifePlan {
  goals: MoneyGoal[];
  debts: Debt[];
  household: Household;
}

export function emptyHousehold(): Household {
  return {
    monthlyEssentials: 0,
    emergencyMonths: 6,
    extraCash: 0,
    salary: 0,
    pvdBalance: 0,
    pvdEmployeeRate: 0,
    pvdEmployerRate: 0,
    pvdReturn: 0.05,
    ssoMonths: 0,
    ssoAverageWage: 0,
    retirementSpending: 0,
  };
}

export function emptyLife(): LifePlan {
  return { goals: [], debts: [], household: emptyHousehold() };
}
