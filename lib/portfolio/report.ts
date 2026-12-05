import { DEFAULT_FX_USDTHB } from "@/lib/allocation/assumptions";
import { CATALOG } from "@/lib/allocation/instruments";
import { factsFor } from "@/lib/allocation/expenses";
import type { Currency, PlanInput } from "@/lib/allocation/types";
import { BENCHMARK_META, chooseSetTri, closeOnOrBefore, seriesReturn } from "@/lib/market/benchmarks";
import type { MarketSnapshot } from "@/lib/market/snapshot";
import { averageCost, markToMarket } from "@/lib/portfolio/cost-basis";
import { projectCostDrag } from "@/lib/portfolio/costs";
import { exposureOf, sumExposure } from "@/lib/portfolio/currency";
import { addYears, fromThb } from "@/lib/portfolio/money";
import { performance, type PerformanceResult } from "@/lib/portfolio/performance";
import { estateExposure } from "@/lib/portfolio/tax";
import type { Account, Ledger } from "@/lib/portfolio/types";

export type PeriodId = "MTD" | "YTD" | "1Y" | "3Y" | "INCEPTION";

export interface PositionView {
  accountId: string;
  accountName: string;
  symbol: string;
  name: string;
  currency: Currency;
  quantity: number;
  avgCost: number;
  price: number;
  marketValue: number;
  cost: number;
  unrealized: number;
  realized: number;
  income: number;
  fees: number;
  weight: number;
}

export interface AccountView {
  account: Account;
  marketValue: number;
  cost: number;
  unrealized: number;
  realized: number;
  income: number;
  fees: number;
}

export interface MeasuredPerformance extends PerformanceResult {
  period: PeriodId;
  benchmarks: { id: string; label: string; proxy: boolean; note: string; cumulative: number | null }[];
  chart: { date: string; portfolio: number; setTri: number | null; acwi: number | null }[];
}

export interface PortfolioReport {
  asOf: string;
  fx: number;
  currency: Currency;
  warnings: string[];
  positions: PositionView[];
  accounts: AccountView[];
  totals: {
    marketValue: number;
    cost: number;
    unrealized: number;
    realized: number;
    income: number;
    fees: number;
    withholding: number;
  };
  quote: { thb: number; usd: number };
  hedged: { thb: number; usd: number; other: number };
  lines: {
    symbol: string;
    name: string;
    marketValue: number;
    hedge: string;
    hedgeRatio: number;
    quote: Currency;
    thb: number;
    usd: number;
    other: number;
    expenseRatio: number | null;
    expenseSource: string;
    frontEnd: number;
    backEnd: number;
    usSitus: boolean;
  }[];
  usSitusUsd: number;
  estate: ReturnType<typeof estateExposure>;
  dragInputs: {
    weightedExpense: number;
    weightedGross: number;
    weightedFront: number;
    weightedBack: number;
    weightedCommission: number;
    weightedFxSpread: number;
    usdWeight: number;
    commissionsPaid: number;
    modeledFxSpread: number;
  };
}

export function buildReport(ledger: Ledger, snapshot: MarketSnapshot, plan: PlanInput): PortfolioReport {
  const fx = snapshot.fx > 0 ? snapshot.fx : DEFAULT_FX_USDTHB;
  const asOf = snapshotAsOf(snapshot);
  const currency = plan.currency;
  const basis = averageCost(ledger.transactions);
  const show = (thb: number) => fromThb(thb, currency, fx);
  const positions: PositionView[] = [];
  let usSitusUsd = 0;
  for (const lot of basis.lots) {
    if (!(lot.quantity > 0) && lot.realizedThb === 0 && lot.incomeThb === 0) continue;
    const price = closeOnOrBefore(snapshot.bars[lot.symbol]?.closes, asOf) ?? lot.lastPrice;
    const marked = markToMarket(lot, price, fx);
    const account = ledger.accounts.find((row) => row.id === lot.accountId);
    const item = CATALOG.find((entry) => entry.symbol === lot.symbol);
    const facts = item ? factsFor(item.id) : undefined;
    if (facts?.usSitus && lot.quantity > 0) {
      usSitusUsd += lot.currency === "USD" ? lot.quantity * price : marked.marketValueThb / fx;
    }
    positions.push({
      accountId: lot.accountId,
      accountName: account?.name ?? lot.accountId,
      symbol: lot.symbol,
      name: item?.name ?? (lot.symbol || "Fee"),
      currency: lot.currency,
      quantity: lot.quantity,
      avgCost: marked.avgCost,
      price,
      marketValue: show(marked.marketValueThb),
      cost: show(lot.costThb),
      unrealized: show(marked.unrealizedThb),
      realized: show(lot.realizedThb),
      income: show(lot.incomeThb),
      fees: show(lot.feesThb),
      weight: 0,
    });
  }
  const openValue = positions.reduce((sum, row) => sum + (row.quantity > 0 ? row.marketValue : 0), 0) || 1;
  for (const row of positions) row.weight = row.quantity > 0 ? row.marketValue / openValue : 0;

  const accounts: AccountView[] = ledger.accounts.map((account) => {
    const rows = positions.filter((row) => row.accountId === account.id);
    const orphan = ledger.transactions
      .filter((tx) => tx.accountId === account.id && tx.type === "fee" && !tx.symbol)
      .reduce((sum, tx) => sum + show(tx.fee * (tx.currency === "USD" ? tx.fx : 1)), 0);
    return {
      account,
      marketValue: rows.reduce((sum, row) => sum + row.marketValue, 0),
      cost: rows.reduce((sum, row) => sum + row.cost, 0),
      unrealized: rows.reduce((sum, row) => sum + row.unrealized, 0),
      realized: rows.reduce((sum, row) => sum + row.realized, 0),
      income: rows.reduce((sum, row) => sum + row.income, 0),
      fees: rows.reduce((sum, row) => sum + row.fees, 0) + orphan,
    };
  });

  const open = positions.filter((row) => row.quantity > 0);
  const quote = {
    thb: open.filter((row) => row.currency === "THB").reduce((sum, row) => sum + row.marketValue, 0),
    usd: open.filter((row) => row.currency === "USD").reduce((sum, row) => sum + row.marketValue, 0),
  };
  const exposureRows = open.map((row) => exposureOf({ symbol: row.symbol, tradingCurrency: row.currency, marketValueThb: row.marketValue }));
  const hedged = sumExposure(exposureRows);
  const lines = open.map((row, index) => {
    const item = CATALOG.find((entry) => entry.symbol === row.symbol);
    const facts = item ? factsFor(item.id) : undefined;
    const bucket = exposureRows[index];
    return {
      symbol: row.symbol,
      name: row.name,
      marketValue: row.marketValue,
      hedge: bucket.hedge,
      hedgeRatio: bucket.hedgeRatio,
      quote: bucket.quote,
      thb: bucket.thb,
      usd: bucket.usd,
      other: bucket.other,
      expenseRatio: facts?.expenseRatio ?? null,
      expenseSource: facts?.expenseSource ?? "No cited expense ratio for this symbol.",
      frontEnd: (facts?.frontEnd ?? 0) + (facts?.entryBrokerage ?? 0),
      backEnd: facts?.backEnd ?? 0,
      usSitus: facts?.usSitus ?? false,
    };
  });

  const weightBase = open.reduce((sum, row) => sum + row.marketValue, 0);
  const weighted = (pick: (row: (typeof lines)[number], position: PositionView) => number) =>
    weightBase > 0 ? lines.reduce((sum, line, index) => sum + pick(line, open[index]) * open[index].marketValue, 0) / weightBase : 0;

  const accountById = new Map(ledger.accounts.map((account) => [account.id, account]));
  const dragInputs = {
    weightedExpense: weighted((line) => line.expenseRatio ?? 0),
    weightedGross: weighted((_line, position) => CATALOG.find((item) => item.symbol === position.symbol)?.annualReturn ?? 0),
    weightedFront: weighted((line) => line.frontEnd),
    weightedBack: weighted((line) => line.backEnd),
    weightedCommission: weighted((_line, position) => {
      const account = accountById.get(position.accountId);
      return account ? account.commissionRate * (1 + account.commissionVat) : 0;
    }),
    weightedFxSpread: weighted((_line, position) => accountById.get(position.accountId)?.fxSpreadRate ?? 0),
    usdWeight: weightBase > 0 ? quote.usd / weightBase : 0,
    commissionsPaid: positions.reduce((sum, row) => sum + row.fees, 0) + show(basis.orphanFeesThb),
    modeledFxSpread: modeledSpread(ledger, currency, fx),
  };

  const estate = estateExposure(usSitusUsd);
  return {
    asOf,
    fx,
    currency,
    warnings: basis.warnings,
    positions: positions.sort((a, b) => b.marketValue - a.marketValue),
    accounts,
    totals: {
      marketValue: open.reduce((sum, row) => sum + row.marketValue, 0),
      cost: positions.reduce((sum, row) => sum + row.cost, 0),
      unrealized: positions.reduce((sum, row) => sum + row.unrealized, 0),
      realized: positions.reduce((sum, row) => sum + row.realized, 0),
      income: positions.reduce((sum, row) => sum + row.income, 0),
      fees: dragInputs.commissionsPaid,
      withholding: show(basis.lots.reduce((sum, lot) => sum + lot.withholdingThb, 0)),
    },
    quote,
    hedged,
    lines,
    usSitusUsd,
    estate,
    dragInputs,
  };
}

export function measurePerformance(
  ledger: Ledger,
  snapshot: MarketSnapshot,
  period: PeriodId,
  accountId?: string,
): MeasuredPerformance {
  const transactions = accountId ? ledger.transactions.filter((tx) => tx.accountId === accountId) : ledger.transactions;
  const asOf = snapshotAsOf(snapshot);
  const inception = transactions.reduce((min, tx) => (min && min < tx.date ? min : tx.date), "");
  const start = windowStart(asOf, period, inception || asOf);
  const calendar = snapshotCalendar(snapshot).filter((date) => date >= start && date <= asOf);
  const result = performance({
    transactions,
    start,
    end: asOf,
    valuationDates: calendar,
    price: (symbol, date) => closeOnOrBefore(snapshot.bars[symbol]?.closes, date),
    fx: (date) => closeOnOrBefore(snapshot.bars["THB=X"]?.closes, date) ?? (snapshot.fx > 0 ? snapshot.fx : DEFAULT_FX_USDTHB),
  });
  const setChoice = chooseSetTri(snapshot.bars);
  const setCloses = setChoice.closes;
  const acwiCloses = snapshot.bars.ACWI?.closes ?? [];
  const setBase = result.points.find((point) => point.value > 0);
  const setStartLevel = setBase ? closeOnOrBefore(setCloses, setBase.date) : undefined;
  const acwiStartLevel = setBase ? closeOnOrBefore(acwiCloses, setBase.date) : undefined;
  const origin = setBase?.index || 100;
  return {
    ...result,
    period,
    benchmarks: [
      { ...setChoice.meta, cumulative: seriesReturn(setCloses, start, asOf) },
      { ...BENCHMARK_META[1], cumulative: seriesReturn(acwiCloses, start, asOf) },
    ],
    chart: result.points
      .filter((point) => setBase && point.date >= setBase.date)
      .map((point) => ({
        date: point.date,
        portfolio: (point.index / origin) * 100,
        setTri: scale(closeOnOrBefore(setCloses, point.date), setStartLevel),
        acwi: scale(closeOnOrBefore(acwiCloses, point.date), acwiStartLevel),
      })),
  };
}

export function forwardDrag(
  report: PortfolioReport,
  plan: PlanInput,
  annualTurnover: number,
): ReturnType<typeof projectCostDrag> {
  return projectCostDrag({
    startingValue: report.totals.marketValue,
    years: plan.timelineYears,
    monthlyContribution: plan.monthlyContribution,
    grossAnnualReturn: report.dragInputs.weightedGross,
    expenseRatio: report.dragInputs.weightedExpense,
    commissionRate: report.dragInputs.weightedCommission,
    annualTurnover,
    fxSpreadRate: report.dragInputs.weightedFxSpread,
    usdWeight: report.dragInputs.usdWeight,
    frontEnd: report.dragInputs.weightedFront,
    backEnd: report.dragInputs.weightedBack,
  });
}

export function windowStart(asOf: string, period: PeriodId, inception: string): string {
  if (period === "INCEPTION") return inception;
  if (period === "YTD") return `${asOf.slice(0, 4)}-01-01`;
  if (period === "MTD") return `${asOf.slice(0, 7)}-01`;
  return addYears(asOf, period === "1Y" ? -1 : -3);
}

export function snapshotAsOf(snapshot: MarketSnapshot): string {
  let max = "";
  for (const series of Object.values(snapshot.bars)) {
    const last = series.closes.at(-1)?.date ?? "";
    if (last > max) max = last;
  }
  return max;
}

function snapshotCalendar(snapshot: MarketSnapshot): string[] {
  const dates = new Set<string>();
  for (const series of Object.values(snapshot.bars)) {
    for (const bar of series.closes) dates.add(bar.date);
  }
  return [...dates].sort();
}

function scale(level: number | undefined, base: number | undefined): number | null {
  if (level == null || base == null || !(base > 0)) return null;
  return (level / base) * 100;
}

function modeledSpread(ledger: Ledger, currency: Currency, fx: number): number {
  const spreads = new Map(ledger.accounts.map((account) => [account.id, account.fxSpreadRate]));
  let thb = 0;
  for (const tx of ledger.transactions) {
    if (tx.currency !== "USD" || (tx.type !== "buy" && tx.type !== "sell")) continue;
    const notional = (tx.amount > 0 ? tx.amount : tx.quantity * tx.price) * (tx.fx > 0 ? tx.fx : fx);
    thb += notional * (spreads.get(tx.accountId) ?? 0);
  }
  return fromThb(thb, currency, fx);
}
