"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BenchmarkChart } from "@/components/charts";
import { ActivityPanel } from "@/components/portfolio-activity";
import { DemoButton } from "@/components/shell";
import { useDesk } from "@/components/use-desk";
import { useT } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatMoney, formatPct, formatSignedPct, formatUnits } from "@/lib/format";
import { buildReport, forwardDrag, measurePerformance, type PeriodId, type PortfolioReport } from "@/lib/portfolio/report";
import { writeDesk } from "@/lib/storage";
import {
  TAX_SOURCES,
  dividendWithholding,
  foreignRemittance,
  remittedTaxSketch,
  rmfDeduction,
  ssfStatus,
  thaiesgDeduction,
} from "@/lib/portfolio/tax";
import type { Ledger } from "@/lib/portfolio/types";
import { emptyLedger } from "@/lib/portfolio/types";

const TABS = ["holdings", "activity", "performance", "costs", "tax", "currency"] as const;
const PERIODS: PeriodId[] = ["MTD", "YTD", "1Y", "3Y", "INCEPTION"];

export function PortfolioView() {
  const t = useT();
  const { phase, snapshot, record } = useDesk();
  const [tab, setTab] = useState<(typeof TABS)[number]>("holdings");
  const [period, setPeriod] = useState<PeriodId>("INCEPTION");
  const [accountId, setAccountId] = useState("");
  const [turnover, setTurnover] = useState(0);

  const ledger = record?.ledger ?? emptyLedger();
  const report = useMemo(
    () => (snapshot && record ? buildReport(ledger, snapshot, record.plan) : null),
    [snapshot, record, ledger],
  );
  const measured = useMemo(
    () => (snapshot && ledger.transactions.length ? measurePerformance(ledger, snapshot, period, accountId || undefined) : null),
    [snapshot, ledger, period, accountId],
  );

  if (phase === "loading") return <p className="text-sm text-muted-foreground">{t("common.loading")}</p>;
  if (!record || !report) {
    return (
      <div className="max-w-xl">
        <h1 className="font-heading text-4xl">{t("portfolio.emptyTitle")}</h1>
        <p className="mt-3 text-muted-foreground">{t("portfolio.emptyBody")}</p>
        <div className="mt-6 flex gap-2">
          <DemoButton label={t("landing.demo")} />
          <Button variant="outline" className="h-11" asChild>
            <Link href="/plan">{t("landing.build")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  const commit = (next: Ledger) => writeDesk({ ...record, ledger: next });
  const drag = forwardDrag(report, record.plan, turnover);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{report.asOf} · USD/THB {report.fx.toFixed(2)}</p>
        <h1 className="mt-2 font-heading text-4xl md:text-5xl">{t("portfolio.title")}</h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">{t("portfolio.lede")}</p>
      </div>
      <p className="rounded-2xl border border-border bg-accent/40 px-4 py-3 text-sm leading-relaxed">{t("portfolio.educational")}</p>
      {report.estate.exceeds && (
        <div className="rounded-2xl border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm leading-relaxed">
          <p className="font-medium">{t("portfolio.estateTitle")}</p>
          <p className="mt-1">
            {t("portfolio.estateOver", {
              amount: formatMoney(report.usSitusUsd, "USD"),
              excess: formatMoney(report.estate.excess, "USD"),
            })}
          </p>
        </div>
      )}
      {report.warnings.length > 0 && <p className="text-sm text-muted-foreground">{t("portfolio.warnings")}</p>}

      <div className="flex flex-wrap gap-2">
        {TABS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={`rounded-full px-3 py-1.5 text-sm ${tab === item ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground"}`}
          >
            {t(`portfolio.tabs.${item}`)}
          </button>
        ))}
      </div>

      {tab === "holdings" && <Holdings report={report} />}
      {tab === "activity" && <ActivityPanel ledger={ledger} fx={report.fx} asOf={report.asOf} onChange={commit} />}
      {tab === "performance" && (
        <Performance
          report={report}
          measured={measured}
          period={period}
          accountId={accountId}
          accounts={ledger.accounts.map((account) => ({ id: account.id, name: account.name }))}
          onPeriod={setPeriod}
          onAccount={setAccountId}
        />
      )}
      {tab === "costs" && <Costs report={report} drag={drag} years={record.plan.timelineYears} turnover={turnover} onTurnover={setTurnover} />}
      {tab === "tax" && <Tax ledger={ledger} report={report} />}
      {tab === "currency" && <Currency report={report} />}
    </div>
  );
}

function Holdings({ report }: { report: PortfolioReport }) {
  const t = useT();
  const open = report.positions.filter((row) => row.quantity > 0);
  const closed = report.positions.filter((row) => !(row.quantity > 0));
  return (
    <div className="space-y-8">
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label={t("portfolio.market")} value={formatMoney(report.totals.marketValue, report.currency)} />
        <Stat label={t("portfolio.cost")} value={formatMoney(report.totals.cost, report.currency)} />
        <Stat label={t("portfolio.unrealized")} value={formatMoney(report.totals.unrealized, report.currency)} />
        <Stat label={t("portfolio.realized")} value={formatMoney(report.totals.realized, report.currency)} />
        <Stat label={t("portfolio.income")} value={formatMoney(report.totals.income, report.currency)} />
        <Stat label={t("portfolio.fees")} value={formatMoney(report.totals.fees, report.currency)} />
      </section>
      <p className="text-sm leading-relaxed text-muted-foreground">{t("portfolio.costMethod")}</p>
      <section>
        <h2 className="font-heading text-2xl">{t("portfolio.accounts")}</h2>
        <ul className="mt-3 grid gap-3 md:grid-cols-3">
          {report.accounts.map((row) => (
            <li key={row.account.id} className="rounded-2xl border border-border bg-card p-4">
              <p className="font-medium">{row.account.name}</p>
              <p className="text-xs text-muted-foreground">{t(`portfolio.kinds.${row.account.kind}`)}</p>
              <p className="mt-2 font-heading text-2xl tabular-nums">{formatMoney(row.marketValue, report.currency)}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("portfolio.unrealized")} {formatMoney(row.unrealized, report.currency)}
                <br />
                {t("portfolio.realized")} {formatMoney(row.realized, report.currency)}
                <br />
                {t("portfolio.income")} {formatMoney(row.income, report.currency)}
              </p>
            </li>
          ))}
        </ul>
      </section>
      <HoldingList title={t("portfolio.open")} rows={open} currency={report.currency} />
      {closed.length > 0 && <HoldingList title={t("portfolio.closed")} rows={closed} currency={report.currency} />}
    </div>
  );
}

function HoldingList({
  title,
  rows,
  currency,
}: {
  title: string;
  rows: PortfolioReport["positions"];
  currency: PortfolioReport["currency"];
}) {
  const t = useT();
  return (
    <section>
      <h2 className="font-heading text-2xl">{title}</h2>
      <ul className="mt-3 divide-y divide-border rounded-2xl border border-border bg-card">
        {rows.map((row) => (
          <li key={`${row.accountId}-${row.symbol}`} className="grid gap-1 p-4 md:grid-cols-[1.4fr_1fr_auto] md:items-center">
            <span>
              <span className="block font-medium">{row.name}</span>
              <span className="text-sm text-muted-foreground">
                {row.symbol} · {row.accountName}
              </span>
            </span>
            <span className="text-sm tabular-nums">
              {formatMoney(row.marketValue, currency)}
              <span className="block text-muted-foreground">
                {formatUnits(row.quantity)} · {t("portfolio.avgCost")} {row.avgCost.toLocaleString("en-US", { maximumFractionDigits: 2 })} {row.currency}
              </span>
            </span>
            <span className="text-sm tabular-nums text-muted-foreground">
              {formatPct(row.weight)}
              <span className="block">{formatMoney(row.unrealized, currency)}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Performance({
  report,
  measured,
  period,
  accountId,
  accounts,
  onPeriod,
  onAccount,
}: {
  report: PortfolioReport;
  measured: ReturnType<typeof measurePerformance> | null;
  period: PeriodId;
  accountId: string;
  accounts: { id: string; name: string }[];
  onPeriod: (period: PeriodId) => void;
  onAccount: (id: string) => void;
}) {
  const t = useT();
  const chart = (measured?.chart ?? []).filter((point, _index, all) => {
    const first = all.findIndex((row) => row.portfolio > 0);
    return first >= 0 && all.indexOf(point) >= first;
  });
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {PERIODS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => onPeriod(item)}
            className={`rounded-full px-3 py-1.5 text-sm ${period === item ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground"}`}
          >
            {t(`portfolio.periods.${item}`)}
          </button>
        ))}
        <select className="h-9 rounded-full border border-border bg-transparent px-3 text-sm" value={accountId} onChange={(event) => onAccount(event.target.value)}>
          <option value="">{t("portfolio.allAccounts")}</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </select>
      </div>
      {measured ? (
        <>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label={t("portfolio.twr")} value={formatSignedPct(measured.twr ?? Number.NaN)} />
            <Stat label={t("portfolio.twrAnnual")} value={formatSignedPct(measured.twrAnnualized ?? Number.NaN)} />
            <Stat label={t("portfolio.xirr")} value={formatSignedPct(measured.xirr ?? Number.NaN)} />
            <Stat label={t("portfolio.valueChange")} value={formatMoney(measured.endValue - measured.startValue, report.currency)} />
          </section>
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label={t("portfolio.startValue")} value={formatMoney(measured.startValue, report.currency)} />
            <Stat label={t("portfolio.contributions")} value={formatMoney(measured.netContributions, report.currency)} />
            <Stat label={t("portfolio.marketGain")} value={formatMoney(measured.marketGain, report.currency)} />
            <Stat label={t("portfolio.endValue")} value={formatMoney(measured.endValue, report.currency)} />
          </section>
          <p className="text-sm text-muted-foreground">
            {t("portfolio.income")} {formatMoney(measured.dividends, report.currency)} · {t("portfolio.withholding")}{" "}
            {formatMoney(measured.withholding, report.currency)} · {t("portfolio.fees")} {formatMoney(measured.standaloneFees, report.currency)}
          </p>
          <section className="rounded-2xl border border-border bg-card p-4">
            <BenchmarkChart series={chart} />
            <ul className="mt-2 space-y-1 text-sm">
              {measured.benchmarks.map((row) => (
                <li key={row.id} className="flex justify-between gap-3">
                  <span>
                    {row.label}
                    {row.proxy ? " · proxy" : ""}
                  </span>
                  <span className="tabular-nums">{formatSignedPct(row.cumulative ?? Number.NaN)}</span>
                </li>
              ))}
            </ul>
            <details className="mt-3 text-xs leading-relaxed text-muted-foreground">
              <summary>{t("portfolio.benchmarkDetail")}</summary>
              {measured.benchmarks.map((row) => (
                <p key={row.id} className="mt-2">
                  <span className="font-medium text-foreground">{row.label}. </span>
                  {row.note}
                </p>
              ))}
            </details>
          </section>
          <p className="text-sm leading-relaxed text-muted-foreground">{t("portfolio.twrNote")}</p>
          <p className="text-sm leading-relaxed text-muted-foreground">{t("portfolio.xirrNote")}</p>
          <p className="text-sm leading-relaxed text-muted-foreground">{t("portfolio.splitNote")}</p>
          {measured.twr == null && <p className="text-sm text-muted-foreground">{t("portfolio.noReturn")}</p>}
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{t("portfolio.noReturn")}</p>
      )}
    </div>
  );
}

function Costs({
  report,
  drag,
  years,
  turnover,
  onTurnover,
}: {
  report: PortfolioReport;
  drag: ReturnType<typeof forwardDrag>;
  years: number;
  turnover: number;
  onTurnover: (value: number) => void;
}) {
  const t = useT();
  return (
    <div className="space-y-6">
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={t("portfolio.expenseNow")} value={formatPct(report.dragInputs.weightedExpense, 2)} />
        <Stat label={t("portfolio.paidCommission")} value={formatMoney(report.dragInputs.commissionsPaid, report.currency)} />
        <Stat label={t("portfolio.modeledSpread")} value={formatMoney(report.dragInputs.modeledFxSpread, report.currency)} />
        <Stat label={t("portfolio.drag")} value={formatMoney(drag.drag, report.currency)} />
      </section>
      <p className="text-sm leading-relaxed text-muted-foreground">{t("portfolio.dragNote")}</p>
      <label className="block max-w-sm text-sm">
        <span className="mb-1 block text-xs uppercase tracking-[0.14em] text-muted-foreground">
          {t("portfolio.turnover")} · {formatPct(turnover)}
        </span>
        <input type="range" min={0} max={0.5} step={0.01} value={turnover} onChange={(event) => onTurnover(Number(event.target.value))} className="w-full" />
        <span className="mt-1 block text-xs text-muted-foreground">{t("portfolio.turnoverHelp")}</span>
      </label>
      <section className="grid gap-3 sm:grid-cols-3">
        <Stat label={`${t("portfolio.grossTerminal")} · ${years}`} value={formatMoney(drag.grossTerminal, report.currency)} />
        <Stat label={t("portfolio.netTerminal")} value={formatMoney(drag.netTerminal, report.currency)} />
        <Stat label={t("portfolio.drag")} value={formatMoney(drag.drag, report.currency)} />
      </section>
      <p className="text-sm leading-relaxed text-muted-foreground">{t("portfolio.spreadNote")}</p>
      <section>
        <h2 className="font-heading text-2xl">{t("portfolio.feeTable")}</h2>
        <ul className="mt-3 divide-y divide-border rounded-2xl border border-border bg-card">
          {report.lines.map((line) => (
            <li key={line.symbol} className="p-4 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium">
                  {line.name} · {line.symbol}
                </span>
                <span className="tabular-nums text-muted-foreground">
                  {formatPct(line.expenseRatio ?? Number.NaN, 2)} · {t("portfolio.front")} {formatPct(line.frontEnd, 2)} · {t("portfolio.back")}{" "}
                  {formatPct(line.backEnd, 2)} · {t(`portfolio.hedges.${line.hedge}`)}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{line.expenseSource}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Tax({ ledger, report }: { ledger: Ledger; report: PortfolioReport }) {
  const t = useT();
  const loggedThaiEsg = ledger.transactions
    .filter((tx) => tx.type === "buy" && tx.symbol.includes("ThaiESG") && tx.date >= "2024-01-01" && tx.date <= "2026-12-31")
    .reduce((sum, tx) => sum + tx.amount, 0);
  const [days, setDays] = useState(200);
  const [incomeDate, setIncomeDate] = useState("2025-06-01");
  const [remitted, setRemitted] = useState(true);
  const [otherIncome, setOtherIncome] = useState(800_000);
  const [brought, setBrought] = useState(100_000);
  const [gross, setGross] = useState(10_000);
  const [source, setSource] = useState<"thai" | "us">("us");
  const [w8ben, setW8ben] = useState(ledger.accounts.some((account) => account.w8ben));
  const [assessable, setAssessable] = useState(1_000_000);
  const [thaiEsg, setThaiEsg] = useState(loggedThaiEsg);
  const [thaiDate, setThaiDate] = useState("2026-03-14");
  const [rmf, setRmf] = useState(0);
  const [otherRetirement, setOtherRetirement] = useState(0);
  const [ssfDate, setSsfDate] = useState("2022-06-01");

  const remit = foreignRemittance({ daysInThailand: days, incomeDate, remitted });
  const remitKey = !remitted ? "remitOffshore" : incomeDate < "2024-01-01" ? "remitGrandfather" : days < 180 ? "remitNonresident" : "remitTaxable";
  const sketch = remitted && remit.taxable ? remittedTaxSketch({ otherAssessable: otherIncome, remitted: brought }) : 0;
  const dividend = dividendWithholding({ gross, source, w8ben });
  const esg = thaiesgDeduction({ assessableIncome: assessable, purchase: thaiEsg, purchaseDate: thaiDate });
  const retirement = rmfDeduction({ assessableIncome: assessable, purchase: rmf, otherRetirement });
  const ssf = ssfStatus(ssfDate);

  return (
    <div className="space-y-8">
      <p className="text-sm leading-relaxed text-muted-foreground">{t("portfolio.taxChecked")}</p>
      <section className="space-y-3">
        <h2 className="font-heading text-2xl">{t("portfolio.remitTitle")}</h2>
        <div className="grid gap-3 md:grid-cols-3">
          <Num label={t("portfolio.days")} value={days} onChange={setDays} />
          <label className="block text-sm">
            <span className="mb-1 block text-xs uppercase tracking-[0.14em] text-muted-foreground">{t("portfolio.incomeDate")}</span>
            <Input className="h-10" type="date" value={incomeDate} onChange={(event) => setIncomeDate(event.target.value)} />
          </label>
          <label className="flex items-end gap-2 pb-2 text-sm">
            <input type="checkbox" checked={remitted} onChange={(event) => setRemitted(event.target.checked)} />
            {t("portfolio.remitted")}
          </label>
          <Num label={t("portfolio.otherIncome")} value={otherIncome} onChange={setOtherIncome} />
          <Num label={t("portfolio.remittedAmount")} value={brought} onChange={setBrought} />
        </div>
        <p className="rounded-2xl border border-border bg-card px-4 py-3 text-sm leading-relaxed">{t(`portfolio.${remitKey}`)}</p>
        <p className="text-sm">
          {t("portfolio.sketchTax")}: {formatMoney(sketch, "THB")}
        </p>
        <p className="text-xs leading-relaxed text-muted-foreground">{t("portfolio.sketchNote")}</p>
      </section>
      <section className="space-y-3">
        <h2 className="font-heading text-2xl">{t("portfolio.divTitle")}</h2>
        <div className="grid gap-3 md:grid-cols-3">
          <Num label={t("portfolio.gross")} value={gross} onChange={setGross} />
          <label className="block text-sm">
            <span className="mb-1 block text-xs uppercase tracking-[0.14em] text-muted-foreground">{t("portfolio.type")}</span>
            <select className="h-10 w-full rounded-lg border border-input bg-transparent px-2 text-sm" value={source} onChange={(event) => setSource(event.target.value as "thai" | "us")}>
              <option value="thai">{t("portfolio.sourceThai")}</option>
              <option value="us">{t("portfolio.sourceUs")}</option>
            </select>
          </label>
          <label className="flex items-end gap-2 pb-2 text-sm">
            <input type="checkbox" checked={w8ben} onChange={(event) => setW8ben(event.target.checked)} />
            {t("portfolio.w8ben")}
          </label>
        </div>
        <p className="text-sm">
          {t("portfolio.withheld")} {formatPct(dividend.rate, 0)} · {formatMoney(dividend.withheld, source === "us" ? "USD" : "THB")} · {t("portfolio.net")}{" "}
          {formatMoney(dividend.net, source === "us" ? "USD" : "THB")}
        </p>
        <p className="text-sm leading-relaxed text-muted-foreground">{t("portfolio.divNote")}</p>
      </section>
      <section className="space-y-3">
        <h2 className="font-heading text-2xl">{t("portfolio.wrapperTitle")}</h2>
        <p className="text-sm text-muted-foreground">
          {t("portfolio.fromLog")}: {formatMoney(loggedThaiEsg, "THB")}
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          <Num label={t("portfolio.assessable")} value={assessable} onChange={setAssessable} />
          <Num label={t("portfolio.thaiesgPurchase")} value={thaiEsg} onChange={setThaiEsg} />
          <label className="block text-sm">
            <span className="mb-1 block text-xs uppercase tracking-[0.14em] text-muted-foreground">{t("portfolio.purchaseDate")}</span>
            <Input className="h-10" type="date" value={thaiDate} onChange={(event) => setThaiDate(event.target.value)} />
          </label>
          <Num label={t("portfolio.rmfPurchase")} value={rmf} onChange={setRmf} />
          <Num label={t("portfolio.otherRetirement")} value={otherRetirement} onChange={setOtherRetirement} />
          <label className="block text-sm">
            <span className="mb-1 block text-xs uppercase tracking-[0.14em] text-muted-foreground">{t("portfolio.ssfDate")}</span>
            <Input className="h-10" type="date" value={ssfDate} onChange={(event) => setSsfDate(event.target.value)} />
          </label>
        </div>
        <ul className="space-y-2 text-sm">
          <li>
            ThaiESG · {t("portfolio.deductible")} {formatMoney(esg.deductible, "THB")} · {t("portfolio.hold")} {esg.holdYears} {t("portfolio.years")}
          </li>
          <li>
            RMF · {t("portfolio.deductible")} {formatMoney(retirement.deductible, "THB")}
          </li>
          <li>
            SSF · {t("portfolio.deductible")} {formatMoney(0, "THB")} · {t("portfolio.hold")} {ssf.holdYears} {t("portfolio.years")}
          </li>
        </ul>
        <p className="text-xs leading-relaxed text-muted-foreground">{esg.note}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">{retirement.note}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">{ssf.note}</p>
      </section>
      <section className="space-y-2">
        <h2 className="font-heading text-2xl">{t("portfolio.estateTitle")}</h2>
        <p className="text-sm leading-relaxed">
          {report.estate.exceeds
            ? t("portfolio.estateOver", { amount: formatMoney(report.usSitusUsd, "USD"), excess: formatMoney(report.estate.excess, "USD") })
            : t("portfolio.estateUnder", { amount: formatMoney(report.usSitusUsd, "USD"), excess: formatMoney(0, "USD") })}
        </p>
        <ul className="text-sm text-muted-foreground">
          {report.lines
            .filter((line) => line.usSitus)
            .map((line) => (
              <li key={line.symbol}>
                {line.symbol} · {t("portfolio.usSitus")} · {formatMoney(line.marketValue, report.currency)}
              </li>
            ))}
        </ul>
      </section>
      <details className="text-xs leading-relaxed text-muted-foreground">
        <summary>{t("portfolio.sources")}</summary>
        {Object.values(TAX_SOURCES).map((sourceText) => (
          <p key={sourceText.slice(0, 24)} className="mt-2">
            {sourceText}
          </p>
        ))}
      </details>
    </div>
  );
}

function Currency({ report }: { report: PortfolioReport }) {
  const t = useT();
  const quoteTotal = report.quote.thb + report.quote.usd || 1;
  const hedgeTotal = report.hedged.thb + report.hedged.usd + report.hedged.other || 1;
  return (
    <div className="space-y-6">
      <p className="text-sm leading-relaxed text-muted-foreground">{t("portfolio.currencyNote")}</p>
      <section className="grid gap-4 md:grid-cols-2">
        <BarBlock
          title={t("portfolio.quoteTitle")}
          rows={[
            [t("portfolio.thb"), report.quote.thb / quoteTotal, report.quote.thb],
            [t("portfolio.usd"), report.quote.usd / quoteTotal, report.quote.usd],
          ]}
          currency={report.currency}
        />
        <BarBlock
          title={t("portfolio.afterHedge")}
          rows={[
            [t("portfolio.thb"), report.hedged.thb / hedgeTotal, report.hedged.thb],
            [t("portfolio.usd"), report.hedged.usd / hedgeTotal, report.hedged.usd],
            [t("portfolio.other"), report.hedged.other / hedgeTotal, report.hedged.other],
          ]}
          currency={report.currency}
        />
      </section>
      <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
        {report.lines.map((line) => (
          <li key={line.symbol} className="flex flex-wrap items-baseline justify-between gap-2 p-4 text-sm">
            <span>
              <span className="font-medium">{line.symbol}</span>
              <span className="block text-muted-foreground">{line.name}</span>
            </span>
            <span className="text-right text-muted-foreground">
              {line.quote} · {t(`portfolio.hedges.${line.hedge}`)}
              {line.hedge === "dynamic" ? ` ${formatPct(line.hedgeRatio, 2)}` : ""}
              <span className="block tabular-nums text-foreground">{formatMoney(line.marketValue, report.currency)}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BarBlock({
  title,
  rows,
  currency,
}: {
  title: string;
  rows: [string, number, number][];
  currency: PortfolioReport["currency"];
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h2 className="font-heading text-2xl">{title}</h2>
      <ul className="mt-3 space-y-3">
        {rows.map(([label, weight, amount]) => (
          <li key={label}>
            <div className="mb-1 flex justify-between text-sm">
              <span>{label}</span>
              <span className="tabular-nums text-muted-foreground">
                {formatPct(weight)} · {formatMoney(amount, currency)}
              </span>
            </div>
            <div className="h-2 rounded-full bg-muted">
              <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.min(100, weight * 100)}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <p className="mt-2 font-heading text-2xl tabular-nums">{value}</p>
    </div>
  );
}

function Num({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-xs uppercase tracking-[0.14em] text-muted-foreground">{label}</span>
      <Input className="h-10" type="number" value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}
