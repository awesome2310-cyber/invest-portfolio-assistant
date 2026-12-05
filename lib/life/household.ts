import type { Debt } from "@/lib/life/types";

export function emergencyFund(monthlyEssentials: number, months: number, cash: number): {
  target: number;
  cash: number;
  gap: number;
  monthsCovered: number;
} {
  const target = Math.max(0, monthlyEssentials) * Math.max(0, months);
  return {
    target,
    cash,
    gap: Math.max(0, target - cash),
    monthsCovered: monthlyEssentials > 0 ? cash / monthlyEssentials : 0,
  };
}

/** Months and interest if the payment stays constant. Stops at 600 months. */
export function amortize(balance: number, annualRate: number, payment: number): { months: number; interest: number; unpaid: number } {
  let left = Math.max(0, balance);
  const monthly = annualRate / 12;
  let interest = 0;
  let months = 0;
  if (!(payment > 0)) return { months: 0, interest: 0, unpaid: left };
  while (left > 1 && months < 600) {
    const charge = left * monthly;
    if (payment <= charge + 1e-6) return { months, interest, unpaid: left };
    interest += charge;
    left = left + charge - payment;
    months += 1;
  }
  return { months, interest, unpaid: Math.max(0, left) };
}

/**
 * A baht of extra payment either cuts interest or is invested.
 * Paying the debt earns its rate with certainty. Investing earns the planning
 * return only as an expectation. Prefer the debt when its rate is higher.
 */
export function paydownVsInvest(debt: Debt, extraMonthly: number, investAnnual: number): {
  interestIfMinimum: number;
  interestIfExtra: number;
  interestSaved: number;
  expectedGain: number;
  prefer: "paydown" | "invest";
} {
  const minimum = amortize(debt.balance, debt.annualRate, debt.monthlyPayment);
  const extra = amortize(debt.balance, debt.annualRate, debt.monthlyPayment + Math.max(0, extraMonthly));
  const months = Math.max(1, minimum.months);
  const rate = investAnnual / 12;
  let gain = 0;
  let pot = 0;
  for (let month = 0; month < months; month += 1) pot = pot * (1 + rate) + Math.max(0, extraMonthly);
  gain = pot - Math.max(0, extraMonthly) * months;
  return {
    interestIfMinimum: minimum.interest,
    interestIfExtra: extra.interest,
    interestSaved: Math.max(0, minimum.interest - extra.interest),
    expectedGain: gain,
    prefer: debt.annualRate > investAnnual ? "paydown" : "invest",
  };
}
