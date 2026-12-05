import { describe, expect, it } from "vitest";
import { emergencyFund, paydownVsInvest, amortize } from "@/lib/life/household";
import { requiredMonthly } from "@/lib/life/money";
import { pvdAtRetirement, retirementIncome, ssoContribution, ssoPension } from "@/lib/life/retirement";

describe("goals, cash, debt, and retirement inputs", () => {
  it("solves the monthly amount that reaches a target", () => {
    const payment = requiredMonthly(0, 1200, 0, 1);
    expect(payment).toBeCloseTo(100, 6);
    expect(requiredMonthly(1_000_000, 500_000, 0.05, 10)).toBe(0);
  });

  it("sizes an emergency fund against cash on hand", () => {
    const fund = emergencyFund(40_000, 6, 100_000);
    expect(fund.target).toBe(240_000);
    expect(fund.gap).toBe(140_000);
    expect(fund.monthsCovered).toBeCloseTo(2.5, 6);
  });

  it("prefers paying a 16% debt over a 7% planning return", () => {
    const result = paydownVsInvest(
      { id: "card", name: "Card", balance: 42_000, annualRate: 0.16, monthlyPayment: 4_000 },
      2_000,
      0.07,
    );
    expect(result.prefer).toBe("paydown");
    expect(result.interestSaved).toBeGreaterThan(0);
    const schedule = amortize(12_000, 0, 1_000);
    expect(schedule.months).toBe(12);
    expect(schedule.interest).toBe(0);
  });

  it("caps social security at 875 baht and withholds a pension before 180 months", () => {
    expect(ssoContribution(90_000)).toBe(875);
    expect(ssoContribution(10_000)).toBe(500);
    expect(ssoPension(90_000, 132).eligible).toBe(false);
    const pension = ssoPension(90_000, 180);
    expect(pension.monthly).toBeCloseTo(17_500 * 0.2, 6);
    const longer = ssoPension(17_500, 180 + 24);
    expect(longer.rate).toBeCloseTo(0.2 + 0.03, 6);
  });

  it("grows the provident fund with both contributions and counts it toward retirement income", () => {
    const pvd = pvdAtRetirement(100_000, 80_000, 0.05, 0.05, 0, 1);
    expect(pvd.monthlyIn).toBe(8_000);
    expect(pvd.lump).toBeCloseTo(100_000 + 8_000 * 12, 4);
    const income = retirementIncome({ spending: 50_000, ssoMonthly: 3_500, pvdLump: 1_200_000, portfolioLump: 0 });
    expect(income.drawMonthly).toBeCloseTo((1_200_000 * 0.04) / 12, 6);
    expect(income.gap).toBeCloseTo(50_000 - 3_500 - income.drawMonthly, 4);
  });
});
