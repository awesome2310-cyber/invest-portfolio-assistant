import { describe, expect, it } from "vitest";
import { CATALOG } from "@/lib/allocation/instruments";
import { INSTRUMENT_FACTS } from "@/lib/allocation/expenses";
import { setTriProxyCloses } from "@/lib/market/benchmarks";
import { buildFallbackSnapshot } from "@/lib/market/snapshot";
import { averageCost } from "@/lib/portfolio/cost-basis";
import { projectCostDrag } from "@/lib/portfolio/costs";
import { detectLayout, parseCsv, parseDate, resolveSymbol, rowsToTransactions } from "@/lib/portfolio/csv";
import { exposureOf, sumExposure } from "@/lib/portfolio/currency";
import { demoLedger } from "@/lib/portfolio/demo-ledger";
import { performance, xirr } from "@/lib/portfolio/performance";
import { buildReport, measurePerformance } from "@/lib/portfolio/report";
import {
  dividendWithholding,
  estateExposure,
  foreignRemittance,
  pitOn,
  rmfDeduction,
  ssfStatus,
  thaiesgDeduction,
} from "@/lib/portfolio/tax";
import type { Transaction } from "@/lib/portfolio/types";
import { DEMO_PLAN } from "@/lib/desk/book";

function tx(partial: Partial<Transaction> & Pick<Transaction, "id" | "date" | "type">): Transaction {
  return {
    accountId: "a",
    symbol: "PTT.BK",
    quantity: 0,
    price: 0,
    amount: 0,
    fee: 0,
    withholding: 0,
    fx: 1,
    currency: "THB",
    note: "",
    ...partial,
  };
}

describe("average cost", () => {
  it("folds commissions into the average and realizes the sale against it", () => {
    const basis = averageCost([
      tx({ id: "1", date: "2024-01-01", type: "buy", quantity: 100, price: 10, amount: 1000, fee: 10 }),
      tx({ id: "2", date: "2024-02-01", type: "buy", quantity: 100, price: 12, amount: 1200, fee: 10 }),
      tx({ id: "3", date: "2024-03-01", type: "sell", quantity: 50, price: 15, amount: 750, fee: 5 }),
    ]);
    const lot = basis.lots[0];
    expect(lot.quantity).toBe(150);
    expect(lot.costTrading / lot.quantity).toBeCloseTo(11.1, 8);
    expect(lot.realizedThb).toBeCloseTo(190, 8);
    const marked = lot.quantity * 14 - lot.costThb;
    expect(marked).toBeCloseTo(435, 8);
  });

  it("keeps each account's average separate and treats a dividend as income", () => {
    const basis = averageCost([
      tx({ id: "1", date: "2024-01-01", type: "buy", quantity: 10, price: 10, amount: 100 }),
      tx({ id: "2", date: "2024-01-01", type: "buy", accountId: "b", quantity: 10, price: 20, amount: 200 }),
      tx({ id: "3", date: "2024-06-01", type: "dividend", quantity: 10, price: 1, amount: 10, withholding: 1 }),
    ]);
    const first = basis.lots.find((lot) => lot.accountId === "a");
    const second = basis.lots.find((lot) => lot.accountId === "b");
    expect(first?.costTrading).toBeCloseTo(100, 8);
    expect(second?.costTrading).toBeCloseTo(200, 8);
    expect(first?.incomeThb).toBeCloseTo(9, 8);
    expect(first?.quantity).toBe(10);
  });

  it("converts a dollar purchase at the rate on the trade", () => {
    const basis = averageCost([
      tx({
        id: "1",
        date: "2024-01-01",
        type: "buy",
        symbol: "VOO",
        quantity: 10,
        price: 100,
        amount: 1000,
        currency: "USD",
        fx: 30,
      }),
    ]);
    expect(basis.lots[0].costThb).toBeCloseTo(30_000, 6);
  });
});

describe("returns", () => {
  it("solves a one-year XIRR", () => {
    const rate = xirr([
      { date: "2023-01-01", amount: -100 },
      { date: "2024-01-01", amount: 110 },
    ]);
    expect(rate).toBeCloseTo(0.1, 6);
  });

  it("links a flat purchase day to the later market move", () => {
    const result = performance({
      transactions: [tx({ id: "1", date: "2024-01-02", type: "buy", symbol: "X", quantity: 10, price: 10, amount: 100 })],
      start: "2024-01-02",
      end: "2024-01-03",
      valuationDates: ["2024-01-02", "2024-01-03"],
      price: (_symbol, date) => (date === "2024-01-02" ? 10 : 11),
      fx: () => 1,
    });
    expect(result.twr).toBeCloseTo(0.1, 8);
    expect(result.netContributions).toBeCloseTo(100, 8);
    expect(result.endValue).toBeCloseTo(110, 8);
    expect(result.marketGain).toBeCloseTo(10, 8);
    expect(result.xirr).not.toBeNull();
  });

  it("splits a holding-period change into contributions and market gain", () => {
    const result = performance({
      transactions: [],
      start: "2024-01-01",
      end: "2024-02-01",
      valuationDates: ["2024-01-01", "2024-02-01"],
      price: () => 10,
      fx: () => 1,
    });
    expect(result.netContributions).toBe(0);
    expect(result.marketGain).toBeCloseTo(result.endValue - result.startValue, 8);
  });
});

describe("cost drag", () => {
  it("compounds the expense ratio and takes the back-end load at the end", () => {
    const drag = projectCostDrag({
      startingValue: 1000,
      years: 2,
      monthlyContribution: 0,
      grossAnnualReturn: 0.1,
      expenseRatio: 0.01,
      commissionRate: 0,
      annualTurnover: 0,
      fxSpreadRate: 0,
      usdWeight: 0,
      frontEnd: 0,
      backEnd: 0.01,
    });
    expect(drag.grossTerminal).toBeCloseTo(1000 * 1.1 ** 2, 6);
    expect(drag.netTerminal).toBeCloseTo(1000 * 1.09 ** 2 * 0.99, 6);
    expect(drag.drag).toBeCloseTo(drag.grossTerminal - drag.netTerminal, 6);
  });
});

describe("thai and us tax sketches", () => {
  it("describes the remittance rule", () => {
    expect(foreignRemittance({ daysInThailand: 200, incomeDate: "2025-06-01", remitted: true }).taxable).toBe(true);
    expect(foreignRemittance({ daysInThailand: 200, incomeDate: "2023-06-01", remitted: true }).taxable).toBe(false);
    expect(foreignRemittance({ daysInThailand: 100, incomeDate: "2025-06-01", remitted: true }).taxable).toBe(false);
    expect(foreignRemittance({ daysInThailand: 200, incomeDate: "2025-06-01", remitted: false }).taxable).toBe(false);
  });

  it("withholds Thai dividends at 10% and US dividends at 15% or 30%", () => {
    expect(dividendWithholding({ gross: 1000, source: "thai", w8ben: false })).toMatchObject({ withheld: 100, net: 900 });
    expect(dividendWithholding({ gross: 1000, source: "us", w8ben: true }).withheld).toBe(150);
    expect(dividendWithholding({ gross: 1000, source: "us", w8ben: false }).withheld).toBe(300);
  });

  it("applies the ThaiESG, RMF and SSF caps", () => {
    expect(thaiesgDeduction({ assessableIncome: 1_000_000, purchase: 400_000, purchaseDate: "2026-06-01" }).deductible).toBe(300_000);
    expect(thaiesgDeduction({ assessableIncome: 500_000, purchase: 200_000, purchaseDate: "2026-06-01" }).deductible).toBe(150_000);
    expect(thaiesgDeduction({ assessableIncome: 1_000_000, purchase: 100_000, purchaseDate: "2027-02-01" }).deductible).toBe(0);
    expect(rmfDeduction({ assessableIncome: 2_000_000, purchase: 200_000, otherRetirement: 400_000 }).deductible).toBe(100_000);
    expect(ssfStatus("2026-01-01").deductibleNow).toBe(false);
    expect(ssfStatus("2022-01-01").holdYears).toBe(10);
  });

  it("uses the published brackets and the 60,000 dollar estate threshold", () => {
    expect(pitOn(150_000)).toBe(0);
    expect(pitOn(300_000)).toBe(7_500);
    expect(estateExposure(60_000).exceeds).toBe(false);
    expect(estateExposure(60_001).exceeds).toBe(true);
    expect(estateExposure(80_000).excess).toBeCloseTo(20_000, 6);
  });
});

describe("csv layouts", () => {
  it("reads the generic template, a Settrade export, and a fund-platform export", () => {
    const generic = parseCsv("date,account,type,symbol,quantity,price,currency,fee,fx,withholding,note\n2025-01-08,Bualuang,buy,PTT,100,37.5,THB,16,1,0,lot\n");
    expect(generic.layout).toBe("generic");
    const genericTx = rowsToTransactions({
      headers: generic.headers,
      rows: generic.rows,
      mapping: { date: "date", type: "type", symbol: "symbol", quantity: "quantity", price: "price", currency: "currency", fee: "fee", fx: "fx", note: "note" },
      accountId: "bls",
      defaultCurrency: "THB",
      defaultFx: 34,
    });
    expect(genericTx.transactions[0]).toMatchObject({ symbol: "PTT.BK", quantity: 100, fee: 16, date: "2025-01-08" });

    const settrade = parseCsv("วันที่,เวลา,หลักทรัพย์,ประเภท,ปริมาณ,ราคา,ค่าคอมมิชชัน,ภาษีมูลค่าเพิ่ม,จำนวนเงินสุทธิ\n15/01/2025,10:21:03,PTT,ซื้อ,100,37.50,5.63,0.39,3765.02\n");
    expect(settrade.layout).toBe("settrade");
    expect(parseDate("15/01/2025")).toBe("2025-01-15");
    const broker = rowsToTransactions({
      headers: settrade.headers,
      rows: settrade.rows,
      mapping: {
        date: "วันที่",
        symbol: "หลักทรัพย์",
        type: "ประเภท",
        quantity: "ปริมาณ",
        price: "ราคา",
        fee: "ค่าคอมมิชชัน",
        vat: "ภาษีมูลค่าเพิ่ม",
      },
      accountId: "bls",
      defaultCurrency: "THB",
      defaultFx: 34,
    });
    expect(broker.transactions[0]).toMatchObject({ type: "buy", symbol: "PTT.BK", fee: 6.02, date: "2025-01-15" });

    const fund = parseCsv("วันที่ทำรายการ,กองทุน,ประเภทรายการ,จำนวนหน่วย,มูลค่าต่อหน่วย,จำนวนเงิน,ค่าธรรมเนียม\n2025-01-20,K-FIXED-A,ซื้อ,1000,12.10,12100,0\n");
    expect(fund.layout).toBe("fund");
    expect(detectLayout(["When", "What"])).toBe("unknown");
    expect(resolveSymbol("advanc.bk")).toBe("ADVANC.BK");
  });
});

describe("currency and the cited expense file", () => {
  it("gives every catalog instrument a ratio, a source, and an exposure that adds up", () => {
    for (const item of CATALOG) {
      const facts = INSTRUMENT_FACTS[item.id];
      expect(facts, item.id).toBeTruthy();
      expect(facts.expenseRatio).toBeGreaterThanOrEqual(0);
      expect(item.expenseRatio).toBeCloseTo(facts.expenseRatio, 8);
      expect(facts.expenseSource.length).toBeGreaterThan(20);
      const bucket = exposureOf({ symbol: item.symbol, tradingCurrency: item.tradingCurrency, marketValueThb: 100 });
      expect(bucket.thb + bucket.usd + bucket.other).toBeCloseTo(100, 6);
    }
    const split = exposureOf({ symbol: "K-US500X-A(A)", tradingCurrency: "THB", marketValueThb: 100 });
    expect(split.thb).toBeCloseTo(81.96, 2);
    expect(split.usd).toBeCloseTo(18.04, 2);
    expect(sumExposure([split]).thb).toBeCloseTo(81.96, 2);
  });

  it("builds a SET TRI proxy by accruing the dividend yield on a flat index", () => {
    const proxy = setTriProxyCloses([
      { date: "2023-01-01", close: 100 },
      { date: "2024-01-01", close: 100 },
    ]);
    expect(proxy[1].close / proxy[0].close).toBeCloseTo(1.03, 4);
  });
});

describe("demo ledger", () => {
  it("fills the new screens and crosses the US estate threshold", () => {
    const snapshot = buildFallbackSnapshot(new Date("2026-11-22T04:00:00.000Z"));
    const report = buildReport(demoLedger(), snapshot, DEMO_PLAN);
    expect(report.totals.marketValue).toBeGreaterThan(1_000_000);
    expect(report.positions.filter((row) => row.quantity > 0).length).toBeGreaterThan(8);
    expect(report.totals.realized).not.toBe(0);
    expect(report.totals.income).toBeGreaterThan(0);
    expect(report.usSitusUsd).toBeGreaterThan(60_000);
    expect(report.estate.exceeds).toBe(true);
    expect(report.dragInputs.weightedExpense).toBeGreaterThan(0);
    const measured = measurePerformance(demoLedger(), snapshot, "INCEPTION");
    expect(measured.twr).not.toBeNull();
    expect(measured.xirr).not.toBeNull();
    expect(measured.benchmarks.map((row) => row.id)).toEqual(["SETTRI", "ACWI"]);
    expect(measured.endValue - measured.startValue).toBeCloseTo(measured.netContributions + measured.marketGain, 4);
  });
});
