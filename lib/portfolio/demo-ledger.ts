import { commissionFor } from "@/lib/portfolio/ledger";
import type { Account, Ledger, Transaction } from "@/lib/portfolio/types";

/**
 * A made-up history for one Bangkok investor across a Thai broker,
 * a bank fund platform, and an offshore broker. Names are illustrative.
 * Fees on the Thai broker use the account tariff. Fund loads follow the
 * factsheets (waived on these classes). US dividends assume a current W-8BEN.
 */
export function demoLedger(): Ledger {
  const accounts: Account[] = [
    {
      id: "bls",
      name: "Bualuang Online",
      kind: "thai_broker",
      currency: "THB",
      commissionRate: 0.001,
      commissionVat: 0.07,
      commissionMinimum: 50,
      fxSpreadRate: 0,
      w8ben: false,
    },
    {
      id: "kmy",
      name: "K-My Funds",
      kind: "thai_fund",
      currency: "THB",
      commissionRate: 0,
      commissionVat: 0,
      commissionMinimum: 0,
      fxSpreadRate: 0,
      w8ben: false,
    },
    {
      id: "ibkr",
      name: "Interactive Brokers",
      kind: "offshore_broker",
      currency: "USD",
      commissionRate: 0,
      commissionVat: 0,
      commissionMinimum: 0,
      fxSpreadRate: 0.002,
      w8ben: true,
    },
  ];
  const broker = accounts[0];
  const transactions: Transaction[] = [
    trade(broker, "2025-01-08", "buy", "TDEX.BK", 20_000, 9.15, "SET50 ETF, board lots"),
    trade(broker, "2025-01-08", "buy", "PTT.BK", 3_000, 32.5, ""),
    trade(broker, "2025-01-08", "buy", "ADVANC.BK", 600, 280, "Satellite, not the core"),
    trade(broker, "2025-01-15", "buy", "CPNREIT.BK", 8_000, 12.4, ""),
    fund("2025-01-20", "buy", "K-FIXED-A", 35_000, 12.1, "Thai bonds"),
    fund("2025-01-20", "buy", "K-GOLD-A(A)", 7_000, 13.5, "Baht-hedged gold feeder"),
    fund("2025-01-20", "buy", "K-CASH", 12_000, 12.8, ""),
    fund("2025-02-03", "buy", "K-US500X-A(A)", 10_000, 14.2, "Front-end waived. Dynamic FX hedge."),
    fund("2025-03-14", "buy", "SCBTP(ThaiESGA)", 12_000, 11.4, "ThaiESG lot. Five-year hold from this purchase."),
    usd("2025-02-18", "buy", "VOO", 50, 520, 34.2, 0, "W-8BEN on file"),
    usd("2025-02-18", "buy", "VXUS", 120, 65, 34.2, 0, ""),
    usd("2025-02-18", "buy", "VWO", 60, 44, 34.2, 0, ""),
    usd("2025-02-18", "buy", "BND", 40, 72, 34.2, 0, ""),
    usd("2025-04-02", "buy", "IAU", 30, 58, 33.8, 0, ""),
    usd("2025-04-02", "buy", "SGOV", 20, 100.4, 33.8, 0, "Dollar T-bills inside a US ETF"),
    dividend("bls", "2025-06-12", "PTT.BK", 3_000, 1, 300, 1, "THB", "Interim, 10% withheld"),
    dividend("bls", "2025-08-20", "ADVANC.BK", 600, 4.5, 270, 1, "THB", ""),
    dividend("bls", "2025-08-22", "CPNREIT.BK", 8_000, 0.22, 176, 1, "THB", "Distribution, 10% withheld"),
    trade(broker, "2025-09-02", "sell", "PTT.BK", 500, 36, "Trim"),
    fund("2025-11-18", "buy", "K-FIXED-A", 8_000, 12.35, ""),
    dividend("ibkr", "2025-12-22", "VOO", 50, 1.8, 13.5, 34.05, "USD", "15% treaty rate"),
    trade(broker, "2026-02-10", "buy", "WHART.BK", 5_000, 10.2, ""),
    usd("2026-03-16", "buy", "VOO", 20, 600, 33.5, 0, ""),
    {
      id: "fee-2026-04-15",
      accountId: "bls",
      date: "2026-04-15",
      type: "fee",
      symbol: "",
      quantity: 0,
      price: 0,
      amount: 0,
      fee: 200,
      withholding: 0,
      fx: 1,
      currency: "THB",
      note: "Account fee",
    },
    fund("2026-06-02", "sell", "K-CASH", 2_000, 13.05, "A bill, not a view on the market"),
    dividend("ibkr", "2026-06-18", "VXUS", 120, 1.1, 19.8, 33.7, "USD", "15% treaty rate"),
    trade(broker, "2026-08-04", "sell", "ADVANC.BK", 100, 320, ""),
    dividend("bls", "2026-09-10", "ADVANC.BK", 500, 4.2, 210, 1, "THB", ""),
  ];
  return {
    costMethod: "average",
    accounts,
    transactions: transactions.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)),
  };
}

function trade(account: Account, date: string, type: "buy" | "sell", symbol: string, quantity: number, price: number, note: string): Transaction {
  const amount = quantity * price;
  return {
    id: `${account.id}-${date}-${type}-${symbol}`,
    accountId: account.id,
    date,
    type,
    symbol,
    quantity,
    price,
    amount,
    fee: commissionFor(amount, account),
    withholding: 0,
    fx: 1,
    currency: "THB",
    note,
  };
}

function fund(date: string, type: "buy" | "sell", symbol: string, quantity: number, price: number, note: string): Transaction {
  return {
    id: `kmy-${date}-${type}-${symbol}`,
    accountId: "kmy",
    date,
    type,
    symbol,
    quantity,
    price,
    amount: quantity * price,
    fee: 0,
    withholding: 0,
    fx: 1,
    currency: "THB",
    note,
  };
}

function usd(
  date: string,
  type: "buy" | "sell",
  symbol: string,
  quantity: number,
  price: number,
  fx: number,
  fee: number,
  note: string,
): Transaction {
  return {
    id: `ibkr-${date}-${type}-${symbol}`,
    accountId: "ibkr",
    date,
    type,
    symbol,
    quantity,
    price,
    amount: quantity * price,
    fee,
    withholding: 0,
    fx,
    currency: "USD",
    note,
  };
}

function dividend(
  accountId: string,
  date: string,
  symbol: string,
  quantity: number,
  perShare: number,
  withholding: number,
  fx: number,
  currency: "THB" | "USD",
  note: string,
): Transaction {
  return {
    id: `${accountId}-${date}-div-${symbol}`,
    accountId,
    date,
    type: "dividend",
    symbol,
    quantity,
    price: perShare,
    amount: quantity * perShare,
    fee: 0,
    withholding,
    fx,
    currency,
    note,
  };
}
