"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FanChart } from "@/components/charts";
import { DemoButton } from "@/components/shell";
import { useDesk } from "@/components/use-desk";
import { useT } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { buildAllocation } from "@/lib/allocation/engine";
import { buildInstruments } from "@/lib/allocation/instruments";
import { CATALOG } from "@/lib/allocation/instruments";
import { ASSET_CLASSES } from "@/lib/allocation/types";
import type { Weights } from "@/lib/allocation/types";
import { assetUrl } from "@/lib/asset";
import { formatMoney, formatPct, formatRatio } from "@/lib/format";
import { lastPrices } from "@/lib/market/snapshot";
import { datedDrawdown } from "@/lib/risk/drawdown";
import { aggregateLookthrough } from "@/lib/risk/lookthrough";
import { whyThisPick } from "@/lib/risk/rationale";
import { STRESS_NOTES, replayStress } from "@/lib/risk/stress";
import type { StressId } from "@/lib/risk/stress";
import { runScenario } from "@/lib/risk/whatif";
import { buildReport, measurePerformance } from "@/lib/portfolio/report";
import stressWindows from "@/lib/risk/stress-windows.json";

interface FundamentalItem {
  kind: string;
  pe: number | null;
  dividendYield: number | null;
  earningsGrowth: number | null;
  aum: number | null;
  trackingError: number | null;
  asOf: string;
  source: string;
}

export function RiskView() {
  const t = useT();
  const { phase, snapshot, record, book } = useDesk();
  const [facts, setFacts] = useState<{ checked: string; items: Record<string, FundamentalItem> } | null>(null);
  const [monthly, setMonthly] = useState(record?.plan.monthlyContribution ?? 15000);
  const [years, setYears] = useState(record?.plan.timelineYears ?? 12);
  const [crashYear, setCrashYear] = useState(0);

  useEffect(() => {
    if (!record) return;
    setMonthly(record.plan.monthlyContribution);
    setYears(record.plan.timelineYears);
  }, [record]);

  useEffect(() => {
    fetch(assetUrl("/market/fundamentals.json"))
      .then((response) => response.json())
      .then((data) => setFacts(data))
      .catch(() => setFacts(null));
  }, []);

  const report = useMemo(
    () => (snapshot && record?.ledger ? buildReport(record.ledger, snapshot, record.plan) : null),
    [snapshot, record],
  );
  const base = useMemo(() => (record ? runScenario(record.plan, {}, 160) : null), [record]);
  const scenario = useMemo(
    () =>
      record
        ? runScenario(record.plan, { monthlyContribution: monthly, timelineYears: years, crashYear: crashYear || undefined }, 160)
        : null,
    [record, monthly, years, crashYear],
  );
  const ledgerDrawdown = useMemo(() => {
    if (!snapshot || !record?.ledger) return null;
    const measured = measurePerformance(record.ledger, snapshot, "INCEPTION");
    return datedDrawdown(measured.points.filter((point) => point.value > 0).map((point) => ({ date: point.date, value: point.value })));
  }, [snapshot, record]);
  const mixDrawdown = useMemo(
    () => (book ? datedDrawdown(book.series.map((point) => ({ date: point.date, value: point.portfolio }))) : null),
    [book],
  );

  if (phase === "loading") return <p className="text-sm text-muted-foreground">{t("common.loading")}</p>;
  if (!record || !snapshot || !base || !scenario) {
    return (
      <div className="max-w-xl">
        <h1 className="font-heading text-4xl">{t("risk.title")}</h1>
        <p className="mt-3 text-muted-foreground">{t("portfolio.emptyBody")}</p>
        <div className="mt-6">
          <DemoButton label={t("landing.demo")} />
        </div>
      </div>
    );
  }

  const allocation = buildAllocation(record.plan);
  const prices = lastPrices(snapshot);
  const suggested = buildInstruments(record.plan, allocation.weights, { fx: snapshot.fx, prices });
  const heldWeights = classWeights(report?.positions.filter((row) => row.quantity > 0).map((row) => ({ symbol: row.symbol, weight: row.weight })) ?? []);
  const look = aggregateLookthrough(
    (report?.positions ?? []).filter((row) => row.quantity > 0).map((row) => ({ symbol: row.symbol, weight: row.weight })),
  );

  return (
    <div className="space-y-10">
      <div>
        <h1 className="font-heading text-4xl md:text-5xl">{t("risk.title")}</h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">{t("risk.lede")}</p>
      </div>
      <p className="rounded-2xl border border-border bg-accent/40 px-4 py-3 text-sm leading-relaxed">{t("risk.educational")}</p>

      <section className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-4">
        <h2 className="font-heading text-2xl">{t("risk.goalTitle")}</h2>
        <p className="mt-2 text-3xl font-heading tabular-nums">{formatPct(base.projection.goalMiss ?? 0, 0)}</p>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed">
          {t("plan.goalMiss", { chance: formatPct(base.projection.goalMiss ?? 0, 0), goal: formatMoney(base.goal, record.plan.currency) })}
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="font-heading text-2xl">{t("risk.scenario")}</h2>
        <div className="grid gap-3 md:grid-cols-3">
          <label className="text-sm">
            <span className="mb-1 block text-xs uppercase tracking-[0.14em] text-muted-foreground">{t("risk.contribution")}</span>
            <Input className="h-10" type="number" value={monthly} onChange={(event) => setMonthly(Number(event.target.value))} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-xs uppercase tracking-[0.14em] text-muted-foreground">{t("risk.timeline")}</span>
            <Input className="h-10" type="number" min={1} max={40} value={years} onChange={(event) => setYears(Number(event.target.value))} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-xs uppercase tracking-[0.14em] text-muted-foreground">{t("risk.crash")}</span>
            <select className="h-10 w-full rounded-lg border border-input bg-transparent px-2 text-sm" value={crashYear} onChange={(event) => setCrashYear(Number(event.target.value))}>
              <option value={0}>{t("risk.noCrash")}</option>
              {Array.from({ length: Math.max(1, years) }, (_, index) => (
                <option key={index + 1} value={index + 1}>
                  {index + 1}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">{t("risk.crashNote")}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Stat label={t("risk.base")} value={formatPct(base.projection.goalMiss ?? 0, 0)} hint={`${t("risk.median")} ${formatMoney(base.projection.terminal.p50, record.plan.currency)}`} />
          <Stat label={t("risk.scenario")} value={formatPct(scenario.projection.goalMiss ?? 0, 0)} hint={`${t("risk.median")} ${formatMoney(scenario.projection.terminal.p50, record.plan.currency)}`} />
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <FanChart points={scenario.projection.points} currency={record.plan.currency} />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-2xl">{t("risk.drawdown")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Stat label={t("risk.portfolioDd")} value={formatPct(ledgerDrawdown?.maxDrawdown ?? 0)} hint={ledgerDrawdown ? t("risk.from", { peak: ledgerDrawdown.peakDate, trough: ledgerDrawdown.troughDate }) : ""} />
          <Stat label={t("risk.mixDd")} value={formatPct(mixDrawdown?.maxDrawdown ?? 0)} hint={mixDrawdown ? t("risk.from", { peak: mixDrawdown.peakDate, trough: mixDrawdown.troughDate }) : ""} />
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">{t("risk.tapeNote")}</p>
      </section>

      <section className="space-y-4">
        <h2 className="font-heading text-2xl">{t("risk.stress")}</h2>
        <p className="text-xs text-muted-foreground">{stressWindows.source}</p>
        <div className="grid gap-4 lg:grid-cols-2">
          {(["gfc", "covid"] as StressId[]).map((id) => {
            const held = replayStress(heldWeights, id);
            const mix = replayStress(allocation.weights, id);
            const notes = STRESS_NOTES[id];
            return (
              <article key={id} className="rounded-2xl border border-border bg-card p-4">
                <h3 className="font-heading text-xl">{notes.title}</h3>
                <p className="text-xs text-muted-foreground">{notes.window}</p>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <Stat label={`${t("risk.portfolioDd")} · ${t("risk.fall")}`} value={formatPct(held.maxDrawdown)} hint={`${t("risk.end")} ${held.endMultiple.toFixed(2)}×`} />
                  <Stat label={`${t("risk.mixDd")} · ${t("risk.fall")}`} value={formatPct(mix.maxDrawdown)} hint={`${t("risk.end")} ${mix.endMultiple.toFixed(2)}×`} />
                </div>
                <ul className="mt-3 space-y-1 text-xs leading-relaxed text-muted-foreground">
                  {ASSET_CLASSES.map((asset) => (
                    <li key={asset}>
                      {t(`asset.${asset}`)}: {notes.proxies[asset]}
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-2xl">{t("risk.look")}</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">{t("risk.lookNote")}</p>
        <p className="text-sm">{t("risk.checked", { date: "2026-12-05" })} · {formatPct(look.coverage)} covered</p>
        {look.warnings.length === 0 ? <p className="text-sm">{t("risk.none")}</p> : (
          <ul className="space-y-2">
            {look.warnings.map((warning) => (
              <li key={`${warning.kind}-${warning.symbol}`} className={`rounded-2xl border px-4 py-3 text-sm ${warning.level === "act" ? "border-destructive/40 bg-destructive/10" : "border-border bg-accent/40"}`}>
                {warning.kind} · {warning.symbol} · {formatPct(warning.weight)}
              </li>
            ))}
          </ul>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          <NameList title={t("risk.names")} rows={look.names.slice(0, 8).map((row) => [row.name, row.weight, row.sources.join(", ")])} />
          <NameList title={t("risk.sectors")} rows={look.sectors.slice(0, 8).map((row) => [row.sector, row.weight, ""])} />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-2xl">{t("risk.why")}</h2>
        <p className="text-sm text-muted-foreground">{t("risk.whyNote")}</p>
        <ul className="space-y-3">
          {suggested.instruments.map((line) => {
            const pick = whyThisPick(line);
            return (
              <li key={line.id} className="rounded-2xl border border-border bg-card p-4">
                <p className="font-medium">{line.name}</p>
                <p className="text-sm text-muted-foreground">{pick.because[0]}</p>
                <p className="mt-2 text-xs text-muted-foreground">{pick.alternatives.map((row) => `${row.symbol} ${formatRatio(row.expenseRatio)}`).join(" · ")}</p>
                <Link href={`/holdings/${line.id}`} className="mt-2 inline-block text-sm underline underline-offset-4">{line.symbol}</Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-2xl">{t("holding.fundamentals")}</h2>
        <p className="text-xs text-muted-foreground">{facts ? t("risk.checked", { date: facts.checked }) : t("common.loading")}</p>
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
          {(report?.positions ?? []).filter((row) => row.quantity > 0 && facts?.items[row.symbol]).map((row) => {
            const item = facts?.items[row.symbol];
            if (!item) return null;
            return (
              <li key={row.symbol} className="p-4 text-sm">
                <p className="font-medium">{row.symbol}</p>
                <p className="text-muted-foreground">
                  {item.pe != null ? `${t("holding.pe")} ${item.pe.toFixed(1)} · ` : ""}
                  {item.dividendYield != null ? `${t("holding.yield")} ${formatPct(item.dividendYield, 2)} · ` : ""}
                  {item.earningsGrowth != null ? `${t("holding.earnings")} ${formatPct(item.earningsGrowth, 1)} · ` : ""}
                  {item.aum != null ? `${t("holding.aum")} ${formatAum(item.aum)} · ` : ""}
                  {t("holding.tracking")}: {item.trackingError == null ? t("holding.trackingMissing") : formatPct(item.trackingError, 2)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{t("holding.asOf", { date: item.asOf })} · {item.source}</p>
              </li>
            );
          })}
        </ul>
      </section>
      <Button variant="outline" asChild className="h-10">
        <Link href="/plan">{t("desk.edit")}</Link>
      </Button>
    </div>
  );
}

function classWeights(rows: { symbol: string; weight: number }[]): Weights {
  const weights = Object.fromEntries(ASSET_CLASSES.map((asset) => [asset, 0])) as Weights;
  for (const row of rows) {
    const item = CATALOG.find((entry) => entry.symbol === row.symbol);
    if (!item) continue;
    weights[item.assetClass] += row.weight;
  }
  const total = ASSET_CLASSES.reduce((sum, asset) => sum + weights[asset], 0) || 1;
  for (const asset of ASSET_CLASSES) weights[asset] /= total;
  return weights;
}

function formatAum(value: number): string {
  if (value >= 1e12) return `${(value / 1e12).toFixed(2)}T`;
  if (value >= 1e9) return `${(value / 1e9).toFixed(1)}B`;
  return `${(value / 1e6).toFixed(0)}M`;
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <p className="mt-2 font-heading text-2xl tabular-nums">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function NameList({ title, rows }: { title: string; rows: [string, number, string][] }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <h3 className="font-heading text-xl">{title}</h3>
      <ul className="mt-2 space-y-2 text-sm">
        {rows.map(([label, weight, note]) => (
          <li key={label} className="flex justify-between gap-3">
            <span>
              {label}
              {note ? <span className="block text-xs text-muted-foreground">{note}</span> : null}
            </span>
            <span className="tabular-nums">{formatPct(weight)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
