import type { Currency } from "@/lib/allocation/types";
import { fxMultiplier, grossAmount, toThb } from "@/lib/portfolio/money";
import type { Transaction } from "@/lib/portfolio/types";

/**
 * Average cost, kept separately for each account and symbol.
 * A buy adds shares and the amount paid, including commission.
 * A sale realizes net proceeds minus that average, and the remaining shares keep the average.
 * Dividends are income. They do not change the average.
 * A standalone fee is a realized cost and does not change a share's average.
 */
export interface CostLot {
  accountId: string;
  symbol: string;
  currency: Currency;
  quantity: number;
  /** Total cost still attached to the open shares, in the trading currency, including buy commissions. */
  costTrading: number;
  /** Same cost converted at the FX rate of each purchase. */
  costThb: number;
  /** Realized price gain, in baht, net of sell commission. */
  realizedThb: number;
  /** Dividends after withholding, in baht. */
  incomeThb: number;
  withholdingThb: number;
  /** Standalone fees plus commissions, in baht. Buy and sell commissions are also inside cost or proceeds. */
  feesThb: number;
  lastPrice: number;
  warnings: string[];
}

export interface CostBasis {
  lots: CostLot[];
  warnings: string[];
  /** Fees with no symbol, in baht. They are not attached to a holding. */
  orphanFeesThb: number;
}

export function averageCost(transactions: Transaction[]): CostBasis {
  const lots = new Map<string, CostLot>();
  const warnings: string[] = [];
  let orphanFeesThb = 0;
  const ordered = [...transactions].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

  for (const tx of ordered) {
    if (tx.type === "fee" && !tx.symbol) {
      orphanFeesThb += toThb(tx.fee > 0 ? tx.fee : grossAmount(tx), tx.currency, tx.fx);
      continue;
    }
    const key = `${tx.accountId}::${tx.symbol}`;
    const lot = lots.get(key) ?? blankLot(tx);
    lots.set(key, lot);
    if (tx.type === "buy") applyBuy(lot, tx);
    else if (tx.type === "sell") applySell(lot, tx, warnings);
    else if (tx.type === "dividend") applyDividend(lot, tx);
    else applyStandaloneFee(tx, lot);
  }

  return { lots: [...lots.values()], warnings, orphanFeesThb };
}

function blankLot(tx: Transaction): CostLot {
  return {
    accountId: tx.accountId,
    symbol: tx.symbol,
    currency: tx.currency,
    quantity: 0,
    costTrading: 0,
    costThb: 0,
    realizedThb: 0,
    incomeThb: 0,
    withholdingThb: 0,
    feesThb: 0,
    lastPrice: 0,
    warnings: [],
  };
}

function applyBuy(lot: CostLot, tx: Transaction) {
  const paid = grossAmount(tx) + tx.fee;
  lot.quantity += tx.quantity;
  lot.costTrading += paid;
  lot.costThb += toThb(paid, tx.currency, tx.fx);
  lot.feesThb += toThb(tx.fee, tx.currency, tx.fx);
  if (tx.price > 0) lot.lastPrice = tx.price;
  lot.currency = tx.currency;
}

function applySell(lot: CostLot, tx: Transaction, warnings: string[]) {
  if (!(lot.quantity > 0)) {
    const message = `${tx.date} ${tx.symbol}: a sale with nothing held in this account was ignored.`;
    lot.warnings.push(message);
    warnings.push(message);
    return;
  }
  const sold = Math.min(tx.quantity, lot.quantity);
  if (sold + 1e-9 < tx.quantity) {
    const message = `${tx.date} ${tx.symbol}: the sale was larger than the shares held. Only ${sold} were closed.`;
    lot.warnings.push(message);
    warnings.push(message);
  }
  const scale = tx.quantity > 0 ? sold / tx.quantity : 0;
  const proceedsTrading = grossAmount(tx) * scale - tx.fee * scale;
  const avgTrading = lot.costTrading / lot.quantity;
  const avgThb = lot.costThb / lot.quantity;
  lot.realizedThb += toThb(proceedsTrading, tx.currency, tx.fx) - avgThb * sold;
  lot.quantity -= sold;
  lot.costTrading -= avgTrading * sold;
  lot.costThb -= avgThb * sold;
  lot.feesThb += toThb(tx.fee * scale, tx.currency, tx.fx);
  if (tx.price > 0) lot.lastPrice = tx.price;
  if (lot.quantity <= 1e-8) {
    lot.quantity = 0;
    lot.costTrading = 0;
    lot.costThb = 0;
  }
}

function applyDividend(lot: CostLot, tx: Transaction) {
  const gross = grossAmount(tx);
  const net = gross - tx.withholding;
  lot.incomeThb += toThb(net, tx.currency, tx.fx);
  lot.withholdingThb += toThb(tx.withholding, tx.currency, tx.fx);
}

function applyStandaloneFee(tx: Transaction, lot?: CostLot): string[] {
  const cost = toThb(tx.fee > 0 ? tx.fee : grossAmount(tx), tx.currency, tx.fx);
  if (lot) lot.feesThb += cost;
  return [];
}

export function markToMarket(
  lot: CostLot,
  price: number,
  fx: number,
): { marketValueThb: number; unrealizedThb: number; avgCost: number } {
  const mark = price > 0 ? price : lot.lastPrice;
  const multiplier = fxMultiplier(lot.currency, fx);
  const marketValueThb = lot.quantity * mark * multiplier;
  return {
    marketValueThb,
    unrealizedThb: marketValueThb - lot.costThb,
    avgCost: lot.quantity > 0 ? lot.costTrading / lot.quantity : 0,
  };
}
