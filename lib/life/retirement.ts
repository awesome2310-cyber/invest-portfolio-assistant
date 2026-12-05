import { goalValue } from "@/lib/risk/goal";

/**
 * Section 33 contribution ceiling.
 * Checked 5 December 2026 against KPMG Tax News Flash issue 157 (January 2026)
 * and Lorenz & Partners, The Thai Social Security System (February 2026):
 * from 1 January 2026 through 31 December 2028 the wage ceiling is 17,500 baht
 * and the employee pays 5%, so the cap is 875 baht a month.
 * Later phases in those notes: 20,000 from 2029 and 23,000 from 2032.
 */
export const SSO_CHECKED = "2026-12-05";
export const SSO_CEILING = 17_500;
export const SSO_RATE = 0.05;

/**
 * Old-age pension still described in the February 2026 Lorenz note:
 * after 180 months, 20% of the average capped wage of the last 60 months,
 * plus 1.5% for each extra full year.
 * Cabinet approved a CARE lifetime-earnings formula in July 2026. A secondary
 * report says the regulation was gazetted on 4 December 2026 and takes effect
 * on 1 September 2027. This sketch does not implement CARE. The pension-point
 * series is not something this desk can see.
 */
export function ssoContribution(salary: number, ceiling = SSO_CEILING): number {
  return Math.min(Math.max(0, salary), ceiling) * SSO_RATE;
}

export function ssoPension(averageWage: number, monthsContributed: number, ceiling = SSO_CEILING): {
  eligible: boolean;
  rate: number;
  monthly: number;
} {
  if (monthsContributed < 180) return { eligible: false, rate: 0, monthly: 0 };
  const wage = Math.min(Math.max(0, averageWage), ceiling);
  const extraYears = Math.floor((monthsContributed - 180) / 12);
  const rate = 0.2 + extraYears * 0.015;
  return { eligible: true, rate, monthly: wage * rate };
}

export function pvdAtRetirement(
  balance: number,
  salary: number,
  employeeRate: number,
  employerRate: number,
  annualReturn: number,
  years: number,
): { lump: number; monthlyIn: number } {
  const monthlyIn = Math.max(0, salary) * (Math.max(0, employeeRate) + Math.max(0, employerRate));
  return { lump: goalValue(Math.max(0, balance), monthlyIn, annualReturn, Math.max(0, years)), monthlyIn };
}

/** A 4% yearly draw is a planning assumption, not a safe-withdrawal rule you can rely on. */
export const DRAW_RATE = 0.04;

export function retirementIncome(input: {
  spending: number;
  ssoMonthly: number;
  pvdLump: number;
  portfolioLump: number;
}): { covered: number; gap: number; drawMonthly: number } {
  const drawMonthly = ((input.pvdLump + input.portfolioLump) * DRAW_RATE) / 12;
  const covered = input.ssoMonthly + drawMonthly;
  return { covered, gap: input.spending - covered, drawMonthly };
}
