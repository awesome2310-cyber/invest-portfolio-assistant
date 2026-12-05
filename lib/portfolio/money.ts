import type { Currency } from "@/lib/allocation/types";
import { DEFAULT_FX_USDTHB } from "@/lib/allocation/assumptions";

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function daysBetween(start: string, end: string): number {
  return Math.round((utc(end) - utc(start)) / 86_400_000);
}

export function utc(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

export function addYears(iso: string, years: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const cursor = new Date(Date.UTC(year + years, month - 1, day));
  return cursor.toISOString().slice(0, 10);
}

export function fxMultiplier(currency: Currency, fx: number): number {
  if (currency === "THB") return 1;
  return fx > 0 ? fx : DEFAULT_FX_USDTHB;
}

export function toThb(amount: number, currency: Currency, fx: number): number {
  return amount * fxMultiplier(currency, fx);
}

export function fromThb(amountThb: number, currency: Currency, fx: number): number {
  const multiplier = fxMultiplier(currency, fx);
  return multiplier === 0 ? amountThb : amountThb / multiplier;
}

export function grossAmount(tx: { type: string; quantity: number; price: number; amount: number }): number {
  if (tx.type === "fee") return 0;
  if (tx.amount > 0) return tx.amount;
  return tx.quantity * tx.price;
}

export function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(utc(value));
}
