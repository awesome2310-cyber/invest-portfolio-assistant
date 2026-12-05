"use client";

import { useMemo } from "react";
import { DemoButton } from "@/components/shell";
import { useDesk } from "@/components/use-desk";
import { useT } from "@/components/i18n-provider";
import { targetReturnFor } from "@/lib/allocation/engine";
import { formatMoney, formatPct } from "@/lib/format";
import { emergencyFund, paydownVsInvest } from "@/lib/life/household";
import { overallGoals, summarizeGoal } from "@/lib/life/money";
import { pvdAtRetirement, retirementIncome, ssoContribution, ssoPension } from "@/lib/life/retirement";
import { buildReport } from "@/lib/portfolio/report";
import { incomeCalendar } from "@/lib/income/calendar";
import { CATALOG } from "@/lib/allocation/instruments";
import fundamentals from "@/public/market/fundamentals.json";

const CASH_SYMBOLS = new Set(["K-CASH", "SGOV"]);

export function LifeView() {
  const t = useT();
  const { phase, record, snapshot } = useDesk();
  const life = record?.life;
  const rows = useMemo(() => (life ? life.goals.map((goal) => summarizeGoal(goal, 48)) : []), [life]);
  const report = useMemo(
    () => (snapshot && record?.ledger ? buildReport(record.ledger, snapshot, record.plan) : null),
    [snapshot, record],
  );

  if (phase === "loading") return <p className="text-sm text-muted-foreground">{t("common.loading")}</p>;
  if (!record || !life) {
    return (
      <div className="max-w-xl">
        <h1 className="font-heading text-4xl">{t("life.title")}</h1>
        <p className="mt-3 text-muted-foreground">{t("portfolio.emptyBody")}</p>
        <div className="mt-6"><DemoButton label={t("landing.demo")} /></div>
      </div>
    );
  }

  const overall = overallGoals(life.goals);
  const ledgerCash = (report?.positions ?? [])
    .filter((row) => row.quantity > 0 && CASH_SYMBOLS.has(row.symbol))
    .reduce((sum, row) => sum + row.marketValue, 0);
  const emergency = emergencyFund(life.household.monthlyEssentials, life.household.emergencyMonths, ledgerCash + life.household.extraCash);
  const investReturn = targetReturnFor(record.plan.riskScore);
  const retire = life.goals.find((goal) => goal.kind === "retirement");
  const years = retire?.timelineYears ?? record.plan.timelineYears;
  const pvd = pvdAtRetirement(
    life.household.pvdBalance,
    life.household.salary,
    life.household.pvdEmployeeRate,
    life.household.pvdEmployerRate,
    life.household.pvdReturn,
    years,
  );
  const pension = ssoPension(life.household.ssoAverageWage, life.household.ssoMonths + years * 12);
  const income = retirementIncome({
    spending: life.household.retirementSpending,
    ssoMonthly: pension.monthly,
    pvdLump: pvd.lump,
    portfolioLump: retire?.target ?? 0,
  });

  return (
    <div className="space-y-10">
      <div>
        <h1 className="font-heading text-4xl md:text-5xl">{t("life.title")}</h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">{t("life.lede")}</p>
      </div>
      <p className="rounded-2xl border border-border bg-accent/40 px-4 py-3 text-sm leading-relaxed">{t("life.educational")}</p>

      <section className="space-y-3">
        <h2 className="font-heading text-2xl">{t("life.overall")}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label={t("life.pledged")} value={formatMoney(overall.pledged, "THB")} />
          <Stat label={t("life.required")} value={formatMoney(overall.required, "THB")} />
          <Stat label={t("life.saved")} value={formatMoney(overall.saved, "THB")} />
          <Stat label={t("life.target")} value={formatMoney(overall.target, "THB")} />
        </div>
        <p className="text-sm">
          {overall.pledged + 1 < overall.required
            ? t("life.short", { amount: formatMoney(overall.required - overall.pledged, "THB") })
            : t("life.ahead")}
        </p>
        <ul className="grid gap-3 md:grid-cols-3">
          {rows.map((row) => (
            <li key={row.goal.id} className="rounded-2xl border border-border bg-card p-4">
              <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">{row.goal.kind}</p>
              <p className="font-heading text-2xl">{row.goal.name}</p>
              <p className="mt-2 text-sm tabular-nums">{formatMoney(row.goal.target, "THB")} · {row.goal.timelineYears}</p>
              <p className="text-sm text-muted-foreground">{t("life.onTrack")} {formatMoney(row.goal.monthlyContribution, "THB")}</p>
              <p className="text-sm text-muted-foreground">{t("life.needed")} {formatMoney(row.requiredMonthly, "THB")}</p>
              <p className="mt-2 text-sm">{t("life.miss")} {formatPct(row.miss ?? 0, 0)} · {formatPct(row.funded)} saved</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-2xl">{t("life.emergency")}</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">{t("life.emergencyNote")}</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label={t("life.target")} value={formatMoney(emergency.target, "THB")} />
          <Stat label={t("life.covered")} value={emergency.monthsCovered.toFixed(1)} />
          <Stat label={t("life.gap")} value={formatMoney(emergency.gap, "THB")} />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-2xl">{t("life.debts")}</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">{t("life.debtNote")}</p>
        <ul className="space-y-3">
          {life.debts.map((debt) => {
            const versus = paydownVsInvest(debt, 2_000, investReturn);
            return (
              <li key={debt.id} className="rounded-2xl border border-border bg-card p-4 text-sm">
                <p className="font-medium">{debt.name}</p>
                <p className="text-muted-foreground">
                  {t("life.balance")} {formatMoney(debt.balance, "THB")} · {t("life.rate")} {formatPct(debt.annualRate, 1)} · {t("life.payment")} {formatMoney(debt.monthlyPayment, "THB")}
                </p>
                <p className="mt-2">{versus.prefer === "paydown" ? t("life.preferPay") : t("life.preferInvest")}</p>
                <p className="text-muted-foreground">
                  {t("life.savedInterest", { amount: formatMoney(2000, "THB") })} {formatMoney(versus.interestSaved, "THB")} · {t("life.investGain")} {formatMoney(versus.expectedGain, "THB")}
                </p>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-2xl">{t("life.retirement")}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Stat label={t("life.ssoNow")} value={formatMoney(ssoContribution(life.household.salary), "THB")} />
          <Stat label={t("life.ssoPension")} value={pension.eligible ? formatMoney(pension.monthly, "THB") : "—"} hint={pension.eligible ? formatPct(pension.rate, 1) : t("life.ssoWait")} />
          <Stat label={t("life.pvdLump")} value={formatMoney(pvd.lump, "THB")} hint={`${formatMoney(pvd.monthlyIn, "THB")} / ${t("plan.monthly").toLowerCase()}`} />
        </div>
        <p className="text-sm">{t("life.incomeGap")} {formatMoney(income.gap, "THB")}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">{t("life.drawNote")}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">{t("life.sources")}</p>
      </section>

      <IncomeSection positions={report?.positions ?? []} w8ben={record.ledger?.accounts.some((account) => account.w8ben) ?? false} />
    </div>
  );
}

function IncomeSection({
  positions,
  w8ben,
}: {
  positions: { symbol: string; marketValue: number; quantity: number }[];
  w8ben: boolean;
}) {
  const t = useT();
  const yields: Record<string, number> = {};
  for (const [symbol, item] of Object.entries(fundamentals.items)) {
    if (item.dividendYield != null && item.dividendYield > 0) yields[symbol] = item.dividendYield;
  }
  const calendar = incomeCalendar(
    positions
      .filter((row) => row.quantity > 0)
      .map((row) => ({
        symbol: row.symbol,
        marketValue: row.marketValue,
        listing: CATALOG.find((item) => item.symbol === row.symbol)?.listing ?? "unlisted",
      })),
    yields,
    w8ben,
  );
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return (
    <section className="space-y-3">
      <h2 className="font-heading text-2xl">{t("life.incomeTitle")}</h2>
      <p className="text-sm leading-relaxed text-muted-foreground">{t("life.incomeNote")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Stat label={t("life.grossYear")} value={formatMoney(calendar.annualGross, "THB")} />
        <Stat label={t("life.netYear")} value={formatMoney(calendar.annualNet, "THB")} />
      </div>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {calendar.months.map((month) => (
          <li key={month.month} className="rounded-2xl border border-border bg-card p-3 text-sm">
            <p className="font-medium">{names[month.month - 1]}</p>
            <p className="tabular-nums text-muted-foreground">{formatMoney(month.net, "THB")}</p>
            <p className="text-xs text-muted-foreground">{month.lines.map((line) => line.symbol).join(", ") || "—"}</p>
          </li>
        ))}
      </ul>
    </section>
  );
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
