import { daysBetween, fxMultiplier, grossAmount, toThb } from "@/lib/portfolio/money";
import type { Transaction } from "@/lib/portfolio/types";

/**
 * Time-weighted return links daily (or observation) gains after removing
 * cash that arrived or left that day. Dividends are added back so the figure
 * is a total return. A standalone fee is a cost.
 *
 * Money-weighted return is XIRR on actual/365. Buys are cash out, sells and
 * dividends are cash in, and the ending value is treated as a final sale.
 * If the window opens with a holding, that value is a cash out on the start date.
 *
 * Value change = ending value − starting value = net contributions + market gain.
 * Net contributions are buys including commission, minus sell proceeds.
 * Dividends are not inside the market value, so they sit beside the split.
 */
export interface PerformanceResult {
  startValue: number;
  endValue: number;
  netContributions: number;
  marketGain: number;
  dividends: number;
  withholding: number;
  standaloneFees: number;
  tradeFees: number;
  twr: number | null;
  twrAnnualized: number | null;
  xirr: number | null;
  points: { date: string; value: number; index: number }[];
}

interface Position {
  quantity: number;
  currency: Transaction["currency"];
  lastPrice: number;
}

export function performance(input: {
  transactions: Transaction[];
  start: string;
  end: string;
  valuationDates: string[];
  price: (symbol: string, date: string) => number | undefined;
  fx: (date: string) => number;
}): PerformanceResult {
  const ordered = [...input.transactions].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const positions = new Map<string, Position>();
  for (const tx of ordered) {
    if (tx.date >= input.start) break;
    apply(positions, tx);
  }
  const startValue = valueOf(positions, input.start, input.price, input.fx);

  const dates = unique(
    [...input.valuationDates, input.start, input.end, ...ordered.map((tx) => tx.date)].filter(
      (date) => date >= input.start && date <= input.end,
    ),
  ).sort();

  let twrFactor = 1;
  let haveReturn = false;
  let previousValue = startValue;
  let previousDate = input.start;
  const points: PerformanceResult["points"] = [];
  let netContributions = 0;
  let dividends = 0;
  let withholding = 0;
  let standaloneFees = 0;
  let tradeFees = 0;
  const flows: { date: string; amount: number }[] = [];
  if (startValue > 0) flows.push({ date: input.start, amount: -startValue });

  for (const date of dates) {
    const day = ordered.filter((tx) => tx.date === date);
    let contribution = 0;
    let dividend = 0;
    let fee = 0;
    for (const tx of day) {
      apply(positions, tx);
      const gross = grossAmount(tx);
      if (tx.type === "buy") {
        const cash = toThb(gross + tx.fee, tx.currency, tx.fx);
        contribution += cash;
        tradeFees += toThb(tx.fee, tx.currency, tx.fx);
        flows.push({ date, amount: -cash });
      } else if (tx.type === "sell") {
        const cash = toThb(gross - tx.fee, tx.currency, tx.fx);
        contribution -= cash;
        tradeFees += toThb(tx.fee, tx.currency, tx.fx);
        flows.push({ date, amount: cash });
      } else if (tx.type === "dividend") {
        const net = toThb(gross - tx.withholding, tx.currency, tx.fx);
        dividend += net;
        withholding += toThb(tx.withholding, tx.currency, tx.fx);
        dividends += net;
        flows.push({ date, amount: net });
      } else {
        const cash = toThb(tx.fee > 0 ? tx.fee : gross, tx.currency, tx.fx);
        fee += cash;
        standaloneFees += cash;
        flows.push({ date, amount: -cash });
      }
    }
    netContributions += contribution;
    const value = valueOf(positions, date, input.price, input.fx);
    const denominator = previousValue > 0 ? previousValue : contribution;
    if (denominator > 0 && date !== previousDate) {
      const growth = previousValue > 0 ? value - previousValue - contribution + dividend - fee : value - contribution + dividend - fee;
      twrFactor *= 1 + growth / denominator;
      haveReturn = true;
    } else if (denominator > 0 && previousValue === 0 && date === previousDate) {
      const growth = value - contribution + dividend - fee;
      twrFactor *= 1 + growth / denominator;
      haveReturn = true;
    }
    previousValue = value;
    previousDate = date;
    points.push({ date, value, index: twrFactor * 100 });
  }

  const endValue = previousValue;
  if (endValue > 0 || flows.length) flows.push({ date: input.end, amount: endValue });

  const cumulative = haveReturn ? twrFactor - 1 : null;
  const span = Math.max(0, daysBetween(input.start, input.end));
  const years = span / 365;
  const twrAnnualized =
    cumulative != null && years >= 30 / 365 && cumulative > -1 ? (1 + cumulative) ** (1 / years) - 1 : null;

  return {
    startValue,
    endValue,
    netContributions,
    marketGain: endValue - startValue - netContributions,
    dividends,
    withholding,
    standaloneFees,
    tradeFees,
    twr: cumulative,
    twrAnnualized,
    xirr: xirr(flows),
    points,
  };
}

export function xirr(flows: { date: string; amount: number }[], guess = 0.1): number | null {
  const sorted = flows
    .filter((flow) => flow.amount !== 0 && flow.date)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length < 2) return null;
  if (!sorted.some((flow) => flow.amount > 0) || !sorted.some((flow) => flow.amount < 0)) return null;
  const origin = sorted[0].date;
  const npv = (rate: number) =>
    sorted.reduce((sum, flow) => sum + flow.amount / (1 + rate) ** (daysBetween(origin, flow.date) / 365), 0);
  const derivative = (rate: number) =>
    sorted.reduce((sum, flow) => {
      const years = daysBetween(origin, flow.date) / 365;
      return sum - (years * flow.amount) / (1 + rate) ** (years + 1);
    }, 0);

  let rate = guess;
  for (let step = 0; step < 60; step += 1) {
    const value = npv(rate);
    const slope = derivative(rate);
    if (!Number.isFinite(value)) break;
    if (Math.abs(value) < 1e-6) return rate;
    if (!Number.isFinite(slope) || Math.abs(slope) < 1e-12) break;
    const next = rate - value / slope;
    if (!Number.isFinite(next) || next <= -0.9999 || next > 1e12) break;
    rate = next;
  }

  let low = -0.9;
  let high = 1;
  const lowValue = npv(low);
  let highValue = npv(high);
  for (let step = 0; step < 80 && Number.isFinite(lowValue) && Number.isFinite(highValue) && lowValue * highValue > 0; step += 1) {
    high = high * 2 + 1;
    highValue = npv(high);
  }
  if (!Number.isFinite(lowValue) || !Number.isFinite(highValue) || lowValue * highValue > 0) return null;
  for (let step = 0; step < 90; step += 1) {
    const mid = (low + high) / 2;
    if (npv(low) * npv(mid) <= 0) high = mid;
    else low = mid;
  }
  const solved = (low + high) / 2;
  return Math.abs(npv(solved)) < 1e-4 ? solved : null;
}

function apply(positions: Map<string, Position>, tx: Transaction) {
  if (tx.type !== "buy" && tx.type !== "sell") return;
  if (!tx.symbol) return;
  const position = positions.get(tx.symbol) ?? { quantity: 0, currency: tx.currency, lastPrice: 0 };
  position.quantity += tx.type === "buy" ? tx.quantity : -tx.quantity;
  if (position.quantity < 1e-8) position.quantity = 0;
  if (tx.price > 0) position.lastPrice = tx.price;
  position.currency = tx.currency;
  positions.set(tx.symbol, position);
}

function valueOf(
  positions: Map<string, Position>,
  date: string,
  price: (symbol: string, date: string) => number | undefined,
  fx: (date: string) => number,
): number {
  const rate = fx(date);
  let total = 0;
  for (const [symbol, position] of positions) {
    if (!(position.quantity > 0)) continue;
    const mark = price(symbol, date) ?? position.lastPrice;
    total += position.quantity * mark * fxMultiplier(position.currency, rate);
  }
  return total;
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}
