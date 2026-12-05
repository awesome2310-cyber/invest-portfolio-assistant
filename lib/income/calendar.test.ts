import { describe, expect, it } from "vitest";
import { incomeCalendar } from "@/lib/income/calendar";

describe("income calendar", () => {
  it("splits a Thai yield into two payments after 10% withholding", () => {
    const calendar = incomeCalendar([{ symbol: "PTT.BK", marketValue: 100_000, listing: "SET" }], { "PTT.BK": 0.1 }, false);
    expect(calendar.annualGross).toBeCloseTo(10_000, 6);
    expect(calendar.annualNet).toBeCloseTo(9_000, 6);
    expect(calendar.months[4].lines).toHaveLength(1);
    expect(calendar.months[4].net).toBeCloseTo(4_500, 6);
    expect(calendar.months[0].gross).toBe(0);
  });

  it("withholds 15% on a US fund when a W-8BEN is on file, and 30% when it is not", () => {
    const withForm = incomeCalendar([{ symbol: "VOO", marketValue: 100_000, listing: "US" }], { VOO: 0.02 }, true);
    const without = incomeCalendar([{ symbol: "VOO", marketValue: 100_000, listing: "US" }], { VOO: 0.02 }, false);
    expect(withForm.annualNet).toBeCloseTo(2_000 * 0.85, 6);
    expect(without.annualNet).toBeCloseTo(2_000 * 0.7, 6);
    expect(withForm.months[2].lines).toHaveLength(1);
  });
});
