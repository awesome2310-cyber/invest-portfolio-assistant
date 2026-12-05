import { CATALOG } from "@/lib/allocation/instruments";
import { isIsoDate } from "@/lib/portfolio/money";
import type { Currency } from "@/lib/allocation/types";
import type { Transaction, TxType } from "@/lib/portfolio/types";

export type CsvLayout = "generic" | "settrade" | "fund" | "unknown";

export interface ParsedCsv {
  headers: string[];
  rows: string[][];
  layout: CsvLayout;
}

export type CsvField =
  | "date"
  | "type"
  | "symbol"
  | "quantity"
  | "price"
  | "amount"
  | "fee"
  | "vat"
  | "currency"
  | "fx"
  | "withholding"
  | "account"
  | "note";

export const CSV_FIELDS: CsvField[] = [
  "date",
  "type",
  "symbol",
  "quantity",
  "price",
  "amount",
  "fee",
  "vat",
  "currency",
  "fx",
  "withholding",
  "account",
  "note",
];

const GENERIC: Record<string, CsvField> = {
  date: "date",
  account: "account",
  type: "type",
  symbol: "symbol",
  quantity: "quantity",
  price: "price",
  currency: "currency",
  fee: "fee",
  fx: "fx",
  withholding: "withholding",
  note: "note",
  amount: "amount",
};

const SETTRADE: Record<string, CsvField> = {
  วันที่: "date",
  "trade date": "date",
  หลักทรัพย์: "symbol",
  stock: "symbol",
  ประเภท: "type",
  side: "type",
  ปริมาณ: "quantity",
  volume: "quantity",
  ราคา: "price",
  price: "price",
  ค่าคอมมิชชัน: "fee",
  ค่าคอมมิชชั่น: "fee",
  ค่าคอม: "fee",
  commission: "fee",
  ภาษีมูลค่าเพิ่ม: "vat",
  vat: "vat",
  "vat 7%": "vat",
  จำนวนเงินสุทธิ: "amount",
  "net amount": "amount",
};

const FUND: Record<string, CsvField> = {
  วันที่ทำรายการ: "date",
  date: "date",
  กองทุน: "symbol",
  fund: "symbol",
  ประเภทรายการ: "type",
  type: "type",
  จำนวนหน่วย: "quantity",
  units: "quantity",
  มูลค่าต่อหน่วย: "price",
  nav: "price",
  จำนวนเงิน: "amount",
  amount: "amount",
  ค่าธรรมเนียม: "fee",
  fee: "fee",
};

export function parseCsv(text: string): ParsedCsv {
  const rows = splitCsv(text.replace(/^\uFEFF/, "").trim());
  const headers = rows[0]?.map((cell) => cell.trim()) ?? [];
  const body = rows.slice(1).filter((row) => row.some((cell) => cell.trim()));
  return { headers, rows: body, layout: detectLayout(headers) };
}

export function detectLayout(headers: string[]): CsvLayout {
  const keys = headers.map((header) => header.trim().toLowerCase());
  if (keys.some((key) => key.includes("กองทุน") || key === "fund")) return "fund";
  if (keys.some((key) => key.includes("หลักทรัพย์") || key === "stock")) return "settrade";
  if (keys.includes("date") && keys.includes("symbol") && keys.includes("type")) return "generic";
  return "unknown";
}

export function mappingFor(layout: CsvLayout, headers: string[]): Partial<Record<CsvField, string>> {
  const table = layout === "generic" ? GENERIC : layout === "settrade" ? SETTRADE : layout === "fund" ? FUND : {};
  const mapping: Partial<Record<CsvField, string>> = {};
  for (const header of headers) {
    const field = table[header.trim().toLowerCase()];
    if (field && !mapping[field]) mapping[field] = header;
  }
  return mapping;
}

export function rowsToTransactions(input: {
  headers: string[];
  rows: string[][];
  mapping: Partial<Record<CsvField, string>>;
  accountId: string;
  defaultCurrency: Currency;
  defaultFx: number;
}): { transactions: Transaction[]; skipped: number } {
  const index = new Map(input.headers.map((header, position) => [header, position]));
  const transactions: Transaction[] = [];
  let skipped = 0;
  input.rows.forEach((row, position) => {
    const cell = (field: CsvField) => {
      const header = input.mapping[field];
      if (!header) return "";
      const at = index.get(header);
      return at == null ? "" : (row[at] ?? "").trim();
    };
    const type = mapType(cell("type"));
    const date = parseDate(cell("date"));
    const symbol = resolveSymbol(cell("symbol"));
    if (!type || !date || (type !== "fee" && !symbol)) {
      skipped += 1;
      return;
    }
    const quantity = parseNumber(cell("quantity"));
    const price = parseNumber(cell("price"));
    const amount = parseNumber(cell("amount"));
    const fee = parseNumber(cell("fee")) + parseNumber(cell("vat"));
    const currency = parseCurrency(cell("currency")) ?? currencyOf(symbol) ?? input.defaultCurrency;
    const fxCell = parseNumber(cell("fx"));
    const fx = currency === "THB" ? 1 : fxCell > 0 ? fxCell : input.defaultFx;
    const gross = amount > 0 ? amount : quantity * price;
    transactions.push({
      id: `csv-${date}-${position}-${symbol || "fee"}`,
      accountId: input.accountId,
      date,
      type,
      symbol,
      quantity,
      price,
      amount: type === "fee" ? 0 : gross,
      fee: type === "fee" && fee === 0 ? gross : fee,
      withholding: parseNumber(cell("withholding")),
      fx,
      currency,
      note: cell("note"),
    });
  });
  return { transactions, skipped };
}

export function resolveSymbol(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const exact = CATALOG.find((item) => item.symbol.toLowerCase() === trimmed.toLowerCase());
  if (exact) return exact.symbol;
  const listed = CATALOG.find((item) => item.symbol.toLowerCase() === `${trimmed.toLowerCase()}.bk`);
  return listed ? listed.symbol : trimmed;
}

export function mapType(raw: string): TxType | null {
  const value = raw.trim().toLowerCase();
  if (["buy", "b", "ซื้อ", "sub", "subscription", "สับเปลี่ยนเข้า"].includes(value)) return "buy";
  if (["sell", "s", "ขาย", "red", "redemption", "สับเปลี่ยนออก"].includes(value)) return "sell";
  if (["dividend", "div", "ปันผล", "เงินปันผล", "dividend payment"].includes(value)) return "dividend";
  if (["fee", "ค่าธรรมเนียม", "ค่าธรรมเนียมการขาย"].includes(value)) return "fee";
  return null;
}

export function parseDate(raw: string): string | null {
  const value = raw.trim();
  if (isIsoDate(value)) return value;
  const match = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (!match) return null;
  const day = match[1].padStart(2, "0");
  const month = match[2].padStart(2, "0");
  const iso = `${match[3]}-${month}-${day}`;
  return isIsoDate(iso) ? iso : null;
}

export function parseNumber(raw: string): number {
  const cleaned = raw.trim().replace(/[",\s]/g, "").replace(/^\((.*)\)$/, "-$1");
  if (!cleaned) return 0;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : 0;
}

function parseCurrency(raw: string): Currency | null {
  const value = raw.trim().toUpperCase();
  if (value === "THB" || value === "บาท") return "THB";
  if (value === "USD") return "USD";
  return null;
}

function currencyOf(symbol: string): Currency | null {
  return CATALOG.find((item) => item.symbol === symbol)?.tradingCurrency ?? null;
}

function splitCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else quoted = false;
      } else cell += char;
      continue;
    }
    if (char === '"') {
      quoted = true;
      continue;
    }
    if (char === ",") {
      row.push(cell);
      cell = "";
      continue;
    }
    if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      continue;
    }
    if (char !== "\r") cell += char;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
