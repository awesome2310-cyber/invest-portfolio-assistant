import type { Currency } from "@/lib/allocation/types";
import { isIsoDate, roundMoney } from "@/lib/portfolio/money";
import type { Account, AccountKind, Ledger, Transaction, TxType } from "@/lib/portfolio/types";
import { emptyLedger } from "@/lib/portfolio/types";

const KINDS: AccountKind[] = ["thai_broker", "thai_fund", "offshore_broker"];
const TYPES: TxType[] = ["buy", "sell", "dividend", "fee"];

export function normalizeLedger(value: unknown): Ledger {
  if (!value || typeof value !== "object") return emptyLedger();
  const raw = value as Partial<Ledger>;
  const accounts = (Array.isArray(raw.accounts) ? raw.accounts : [])
    .map((account) => normalizeAccount(account))
    .filter((account): account is Account => account != null);
  const ids = new Set(accounts.map((account) => account.id));
  const transactions = (Array.isArray(raw.transactions) ? raw.transactions : [])
    .map((tx) => normalizeTransaction(tx))
    .filter((tx): tx is Transaction => tx != null && ids.has(tx.accountId))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  return { costMethod: "average", accounts, transactions };
}

export function normalizeAccount(value: unknown): Account | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<Account>;
  if (typeof raw.id !== "string" || !raw.id || typeof raw.name !== "string" || !raw.name) return null;
  return {
    id: raw.id,
    name: raw.name,
    kind: KINDS.includes(raw.kind as AccountKind) ? (raw.kind as AccountKind) : "thai_broker",
    currency: raw.currency === "USD" ? "USD" : "THB",
    commissionRate: nonNegative(raw.commissionRate),
    commissionVat: nonNegative(raw.commissionVat),
    commissionMinimum: nonNegative(raw.commissionMinimum),
    fxSpreadRate: nonNegative(raw.fxSpreadRate),
    w8ben: raw.w8ben === true,
  };
}

export function normalizeTransaction(value: unknown): Transaction | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<Transaction>;
  if (typeof raw.id !== "string" || !raw.id || typeof raw.accountId !== "string") return null;
  if (typeof raw.date !== "string" || !isIsoDate(raw.date)) return null;
  if (!TYPES.includes(raw.type as TxType)) return null;
  return {
    id: raw.id,
    accountId: raw.accountId,
    date: raw.date,
    type: raw.type as TxType,
    symbol: typeof raw.symbol === "string" ? raw.symbol : "",
    quantity: numberOr(raw.quantity),
    price: numberOr(raw.price),
    amount: numberOr(raw.amount),
    fee: numberOr(raw.fee),
    withholding: numberOr(raw.withholding),
    fx: numberOr(raw.fx) > 0 ? numberOr(raw.fx) : 1,
    currency: raw.currency === "USD" ? "USD" : "THB",
    note: typeof raw.note === "string" ? raw.note : "",
  };
}

export function commissionFor(notional: number, account: Account): number {
  const variable = Math.abs(notional) * account.commissionRate * (1 + account.commissionVat);
  const charged = account.commissionMinimum > 0 ? Math.max(account.commissionMinimum, variable) : variable;
  return roundMoney(charged);
}

export function upsertAccount(ledger: Ledger, account: Account): Ledger {
  const accounts = ledger.accounts.some((row) => row.id === account.id)
    ? ledger.accounts.map((row) => (row.id === account.id ? account : row))
    : [...ledger.accounts, account];
  return { ...ledger, accounts };
}

export function addTransaction(ledger: Ledger, tx: Transaction): Ledger {
  return normalizeLedger({ ...ledger, transactions: [...ledger.transactions, tx] });
}

export function removeTransaction(ledger: Ledger, id: string): Ledger {
  return { ...ledger, transactions: ledger.transactions.filter((tx) => tx.id !== id) };
}

export function newId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function nonNegative(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

function numberOr(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export function accountCurrencyDefault(kind: AccountKind): Currency {
  return kind === "offshore_broker" ? "USD" : "THB";
}
