import type { Currency } from "@/lib/allocation/types";

export type AccountKind = "thai_broker" | "thai_fund" | "offshore_broker";
export type TxType = "buy" | "sell" | "dividend" | "fee";

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  currency: Currency;
  /** Commission rate before VAT. 0.001 is 0.10%. */
  commissionRate: number;
  /** VAT on the commission. Thai VAT is 0.07. */
  commissionVat: number;
  /** Minimum commission in the account currency. 0 means no minimum. */
  commissionMinimum: number;
  /**
   * One-way gap versus a mid-market FX rate, as a fraction of the foreign
   * notional. Illustrative. It is not subtracted from profit, because the
   * rate typed on each trade may already be the rate you paid.
   */
  fxSpreadRate: number;
  /** True when the broker has a current W-8BEN, so US dividends use the treaty rate in the tax sketch. */
  w8ben: boolean;
}

export interface Transaction {
  id: string;
  accountId: string;
  /** YYYY-MM-DD */
  date: string;
  type: TxType;
  /** Catalog symbol, or a raw code if the CSV did not match. Empty for a standalone fee. */
  symbol: string;
  quantity: number;
  /** Price per unit in `currency`. */
  price: number;
  /** Gross cash in `currency`, before fee and withholding. Buys and sells use quantity × price when this is 0. */
  amount: number;
  /** Commission including VAT, in `currency`. */
  fee: number;
  /** Tax withheld, in `currency`. Used on dividends. */
  withholding: number;
  /** Baht per one US dollar. 1 on a baht trade. */
  fx: number;
  currency: Currency;
  note: string;
}

/** Average cost is the only method. It is the convention Thai brokers and fund platforms usually print. */
export interface Ledger {
  costMethod: "average";
  accounts: Account[];
  transactions: Transaction[];
}

export function emptyLedger(): Ledger {
  return { costMethod: "average", accounts: [], transactions: [] };
}
