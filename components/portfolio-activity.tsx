"use client";

import { useMemo, useState } from "react";
import { CATALOG } from "@/lib/allocation/instruments";
import { assetUrl } from "@/lib/asset";
import { useT } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CSV_FIELDS,
  mappingFor,
  parseCsv,
  rowsToTransactions,
  type CsvField,
  type CsvLayout,
} from "@/lib/portfolio/csv";
import { accountCurrencyDefault, addTransaction, commissionFor, newId, removeTransaction, upsertAccount } from "@/lib/portfolio/ledger";
import type { Account, AccountKind, Ledger, Transaction, TxType } from "@/lib/portfolio/types";

const inputClass = "h-10";

export function ActivityPanel({
  ledger,
  fx,
  asOf,
  onChange,
}: {
  ledger: Ledger;
  fx: number;
  asOf: string;
  onChange: (ledger: Ledger) => void;
}) {
  const t = useT();
  return (
    <div className="space-y-8">
      <AccountEditor ledger={ledger} onChange={onChange} />
      <TradeForm ledger={ledger} fx={fx} asOf={asOf} onChange={onChange} />
      <TransactionTable ledger={ledger} onChange={onChange} />
      <CsvImport ledger={ledger} fx={fx} onChange={onChange} />
      <p className="text-xs leading-relaxed text-muted-foreground">{t("portfolio.templatesNote")}</p>
    </div>
  );
}

function AccountEditor({ ledger, onChange }: { ledger: Ledger; onChange: (ledger: Ledger) => void }) {
  const t = useT();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<AccountKind>("thai_broker");
  return (
    <section className="space-y-3">
      <h2 className="font-heading text-2xl">{t("portfolio.accounts")}</h2>
      <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
        {ledger.accounts.map((account) => (
          <li key={account.id} className="grid gap-3 p-4 md:grid-cols-2">
            <div>
              <p className="font-medium">{account.name}</p>
              <p className="text-sm text-muted-foreground">
                {t(`portfolio.kinds.${account.kind}`)} · {account.currency}
                {account.w8ben ? ` · ${t("portfolio.w8benAccount")}` : ""}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <NumberField
                label={t("portfolio.commission")}
                value={account.commissionRate}
                onChange={(commissionRate) => onChange(upsertAccount(ledger, { ...account, commissionRate }))}
                step="0.0001"
              />
              <NumberField
                label={t("portfolio.minimum")}
                value={account.commissionMinimum}
                onChange={(commissionMinimum) => onChange(upsertAccount(ledger, { ...account, commissionMinimum }))}
              />
              <NumberField
                label={t("portfolio.spread")}
                value={account.fxSpreadRate}
                onChange={(fxSpreadRate) => onChange(upsertAccount(ledger, { ...account, fxSpreadRate }))}
                step="0.0001"
              />
            </div>
          </li>
        ))}
      </ul>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) return;
          const account: Account = {
            id: newId("acct"),
            name: name.trim(),
            kind,
            currency: accountCurrencyDefault(kind),
            commissionRate: kind === "thai_broker" ? 0.001 : 0,
            commissionVat: kind === "thai_broker" ? 0.07 : 0,
            commissionMinimum: kind === "thai_broker" ? 50 : 0,
            fxSpreadRate: kind === "offshore_broker" ? 0.002 : 0,
            w8ben: kind === "offshore_broker",
          };
          onChange(upsertAccount(ledger, account));
          setName("");
        }}
      >
        <label className="block text-sm">
          <span className="mb-1 block text-xs uppercase tracking-[0.14em] text-muted-foreground">{t("portfolio.accountName")}</span>
          <Input className={inputClass} value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-xs uppercase tracking-[0.14em] text-muted-foreground">{t("portfolio.kind")}</span>
          <select className="h-10 rounded-lg border border-input bg-transparent px-2 text-sm" value={kind} onChange={(event) => setKind(event.target.value as AccountKind)}>
            {(["thai_broker", "thai_fund", "offshore_broker"] as const).map((item) => (
              <option key={item} value={item}>
                {t(`portfolio.kinds.${item}`)}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" className="h-10">
          {t("portfolio.addAccount")}
        </Button>
      </form>
    </section>
  );
}

function TradeForm({
  ledger,
  fx,
  asOf,
  onChange,
}: {
  ledger: Ledger;
  fx: number;
  asOf: string;
  onChange: (ledger: Ledger) => void;
}) {
  const t = useT();
  const [accountId, setAccountId] = useState(ledger.accounts[0]?.id ?? "");
  const [date, setDate] = useState(asOf || "2026-01-01");
  const [type, setType] = useState<TxType>("buy");
  const [symbol, setSymbol] = useState(CATALOG[0]?.symbol ?? "");
  const [quantity, setQuantity] = useState(100);
  const [price, setPrice] = useState(0);
  const [fee, setFee] = useState(0);
  const [withholding, setWithholding] = useState(0);
  const [rate, setRate] = useState(fx || 34);
  const [note, setNote] = useState("");
  const account = ledger.accounts.find((row) => row.id === accountId);
  const item = CATALOG.find((row) => row.symbol === symbol);
  const currency = item?.tradingCurrency ?? account?.currency ?? "THB";
  const tariff = account ? commissionFor(quantity * price, account) : 0;

  return (
    <section>
      <h2 className="font-heading text-2xl">{t("portfolio.addTrade")}</h2>
      <form
        className="mt-3 grid gap-3 rounded-2xl border border-border bg-card p-4 md:grid-cols-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!accountId) return;
          const tx: Transaction = {
            id: newId("tx"),
            accountId,
            date,
            type,
            symbol: type === "fee" ? symbol : symbol,
            quantity: type === "fee" ? 0 : quantity,
            price: type === "fee" ? 0 : price,
            amount: type === "fee" ? 0 : quantity * price,
            fee,
            withholding: type === "dividend" ? withholding : 0,
            fx: currency === "USD" ? rate : 1,
            currency,
            note,
          };
          onChange(addTransaction(ledger, tx));
          setNote("");
        }}
      >
        <SelectField label={t("portfolio.importAccount")} value={accountId} onChange={setAccountId}>
          {ledger.accounts.map((row) => (
            <option key={row.id} value={row.id}>
              {row.name}
            </option>
          ))}
        </SelectField>
        <Field label={t("portfolio.date")}>
          <Input className={inputClass} type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
        </Field>
        <SelectField label={t("portfolio.type")} value={type} onChange={(value) => setType(value as TxType)}>
          {(["buy", "sell", "dividend", "fee"] as const).map((itemType) => (
            <option key={itemType} value={itemType}>
              {itemType}
            </option>
          ))}
        </SelectField>
        <SelectField label={t("portfolio.symbol")} value={symbol} onChange={setSymbol}>
          <option value="">{t("portfolio.skip")}</option>
          {CATALOG.map((row) => (
            <option key={row.id} value={row.symbol}>
              {row.symbol}
            </option>
          ))}
        </SelectField>
        <Field label={t("portfolio.quantity")}>
          <Input className={inputClass} type="number" step="any" value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} />
        </Field>
        <Field label={t("portfolio.price")}>
          <Input className={inputClass} type="number" step="any" value={price} onChange={(event) => setPrice(Number(event.target.value))} />
        </Field>
        <Field label={`${t("portfolio.fee")} · ${tariff || 0}`}>
          <Input className={inputClass} type="number" step="any" value={fee} onChange={(event) => setFee(Number(event.target.value))} />
        </Field>
        <Field label={t("portfolio.withholding")}>
          <Input className={inputClass} type="number" step="any" value={withholding} onChange={(event) => setWithholding(Number(event.target.value))} />
        </Field>
        <Field label={t("portfolio.fx")}>
          <Input className={inputClass} type="number" step="any" value={rate} onChange={(event) => setRate(Number(event.target.value))} />
        </Field>
        <Field label={t("portfolio.note")}>
          <Input className={inputClass} value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
        <div className="flex items-end">
          <Button type="submit" className="h-10">
            {t("portfolio.save")}
          </Button>
        </div>
      </form>
    </section>
  );
}

function TransactionTable({ ledger, onChange }: { ledger: Ledger; onChange: (ledger: Ledger) => void }) {
  const t = useT();
  const names = useMemo(() => new Map(ledger.accounts.map((account) => [account.id, account.name])), [ledger.accounts]);
  const rows = [...ledger.transactions].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  return (
    <section>
      <h2 className="font-heading text-2xl">{t("portfolio.tabs.activity")}</h2>
      <ul className="mt-3 divide-y divide-border rounded-2xl border border-border bg-card">
        {rows.map((tx) => (
          <li key={tx.id} className="flex items-start justify-between gap-3 p-4 text-sm">
            <span>
              <span className="font-medium">
                {tx.date} · {tx.type} · {tx.symbol || t("portfolio.fee")}
              </span>
              <span className="block text-muted-foreground">
                {names.get(tx.accountId) ?? tx.accountId}
                {tx.quantity ? ` · ${tx.quantity} @ ${tx.price}` : ""} · {t("portfolio.fee")} {tx.fee}
                {tx.note ? ` · ${tx.note}` : ""}
              </span>
            </span>
            <Button type="button" variant="ghost" className="h-8" onClick={() => onChange(removeTransaction(ledger, tx.id))}>
              {t("portfolio.delete")}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CsvImport({ ledger, fx, onChange }: { ledger: Ledger; fx: number; onChange: (ledger: Ledger) => void }) {
  const t = useT();
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [layout, setLayout] = useState<CsvLayout>("unknown");
  const [mapping, setMapping] = useState<Partial<Record<CsvField, string>>>({});
  const [accountId, setAccountId] = useState(ledger.accounts[0]?.id ?? "");
  const [newName, setNewName] = useState("");
  const [message, setMessage] = useState("");

  return (
    <section className="space-y-3">
      <h2 className="font-heading text-2xl">{t("portfolio.import")}</h2>
      <p className="text-sm">
        <a className="underline underline-offset-4" href={assetUrl("/templates/sathorn-generic.csv")}>
          {t("portfolio.templates")} · generic
        </a>
        {" · "}
        <a className="underline underline-offset-4" href={assetUrl("/templates/settrade-sample.csv")}>
          Settrade
        </a>
        {" · "}
        <a className="underline underline-offset-4" href={assetUrl("/templates/fund-platform-sample.csv")}>
          {t("portfolio.kinds.thai_fund")}
        </a>
      </p>
      <Input
        className={inputClass}
        type="file"
        accept=".csv,text/csv"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          const parsed = parseCsv(await file.text());
          setHeaders(parsed.headers);
          setRows(parsed.rows);
          setLayout(parsed.layout);
          setMapping(mappingFor(parsed.layout, parsed.headers));
          setMessage("");
        }}
      />
      {headers.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">
            {layout} · {rows.length}
          </p>
          {layout === "unknown" && (
            <div className="grid gap-2 md:grid-cols-3">
              {CSV_FIELDS.map((field) => (
                <SelectField
                  key={field}
                  label={t("portfolio.map", { field })}
                  value={mapping[field] ?? ""}
                  onChange={(value) => setMapping((current) => ({ ...current, [field]: value || undefined }))}
                >
                  <option value="">{t("portfolio.skip")}</option>
                  {headers.map((header) => (
                    <option key={header} value={header}>
                      {header}
                    </option>
                  ))}
                </SelectField>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-end gap-2">
            <SelectField label={t("portfolio.importAccount")} value={accountId} onChange={setAccountId}>
              <option value="">{t("portfolio.newAccount")}</option>
              {ledger.accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </SelectField>
            {!accountId && (
              <Field label={t("portfolio.newAccount")}>
                <Input className={inputClass} value={newName} onChange={(event) => setNewName(event.target.value)} />
              </Field>
            )}
            <Button
              type="button"
              className="h-10"
              onClick={() => {
                let next = ledger;
                let id = accountId;
                if (!id) {
                  if (!newName.trim()) return;
                  const kind: AccountKind = layout === "fund" ? "thai_fund" : "thai_broker";
                  const account: Account = {
                    id: newId("acct"),
                    name: newName.trim(),
                    kind,
                    currency: "THB",
                    commissionRate: kind === "thai_broker" ? 0.001 : 0,
                    commissionVat: kind === "thai_broker" ? 0.07 : 0,
                    commissionMinimum: kind === "thai_broker" ? 50 : 0,
                    fxSpreadRate: 0,
                    w8ben: false,
                  };
                  next = upsertAccount(next, account);
                  id = account.id;
                }
                const imported = rowsToTransactions({
                  headers,
                  rows,
                  mapping,
                  accountId: id,
                  defaultCurrency: "THB",
                  defaultFx: fx || 34,
                });
                next = {
                  ...next,
                  transactions: [...next.transactions, ...imported.transactions.map((tx) => ({ ...tx, id: newId("csv") }))],
                };
                onChange(next);
                setMessage(t("portfolio.imported", { count: imported.transactions.length, skipped: imported.skipped }));
                setHeaders([]);
                setRows([]);
              }}
            >
              {t("portfolio.bringIn")}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">{t("portfolio.preview")}</p>
          <ul className="space-y-1 text-xs text-muted-foreground">
            {rows.slice(0, 3).map((row, index) => (
              <li key={index}>{row.join(" · ")}</li>
            ))}
          </ul>
        </div>
      )}
      {message && <p className="text-sm">{message}</p>}
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-xs uppercase tracking-[0.14em] text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function SelectField({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <Field label={label}>
      <select className="h-10 w-full rounded-lg border border-input bg-transparent px-2 text-sm" value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
    </Field>
  );
}

function NumberField({
  label,
  value,
  onChange,
  step = "any",
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  step?: string;
}) {
  return (
    <Field label={label}>
      <Input className="h-9" type="number" step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </Field>
  );
}
