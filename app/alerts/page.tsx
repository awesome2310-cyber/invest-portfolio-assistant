"use client";

import Link from "next/link";
import { AlertCard, DeskFiles, ThresholdForm } from "@/components/desk-actions";
import { NewsList } from "@/components/news-list";
import { useState } from "react";
import { useDesk } from "@/components/use-desk";
import { useT } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dueReviews } from "@/lib/journal/journal";
import type { JournalEntry } from "@/lib/journal/journal";
import { writeDesk } from "@/lib/storage";

export default function AlertsPage() {
  const t = useT();
  const { phase, book, snapshot } = useDesk();
  if (phase === "loading") return <p className="text-sm text-muted-foreground">{t("common.loading")}</p>;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-4xl">{t("alerts.title")}</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{t("disclaimer.short")}</p>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t("alerts.deliveryNote")}</p>
        </div>
        <Link href="/dashboard" className="text-sm text-muted-foreground underline underline-offset-4">
          {t("holding.back")}
        </Link>
      </div>
      {book ? <ThresholdForm /> : null}
      {book && book.alerts.length > 0 ? (
        book.alerts.map((alert) => <AlertCard key={alert.dedupeKey} alert={alert} />)
      ) : (
        <p className="text-sm text-muted-foreground">{t("alerts.empty")}</p>
      )}
      {book ? <Journal book={book} today={snapshot?.generatedAt.slice(0, 10) ?? new Date().toISOString().slice(0, 10)} /> : null}
      {snapshot ? <NewsList news={snapshot.news} generatedAt={snapshot.generatedAt} /> : null}
      <DeskFiles />
    </div>
  );
}

function Journal({ book, today }: { book: NonNullable<ReturnType<typeof useDesk>["book"]>; today: string }) {
  const t = useT();
  const entries = book.record.journal ?? [];
  const due = dueReviews(entries, today);
  const [reason, setReason] = useState("");
  const [expectation, setExpectation] = useState("");
  const [symbol, setSymbol] = useState("");
  const [reviewDate, setReviewDate] = useState(today);
  const [kind, setKind] = useState<JournalEntry["kind"]>("buy");
  return (
    <section className="space-y-3">
      <h2 className="font-heading text-2xl">{t("journal.title")}</h2>
      <p className="text-sm leading-relaxed text-muted-foreground">{t("journal.note")}</p>
      {due.length > 0 ? (
        <p className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm">
          {t("journal.due", { count: due.length })}
        </p>
      ) : null}
      <ul className="space-y-2">
        {entries.map((entry) => (
          <li key={entry.id} className="rounded-2xl border border-border bg-card p-4 text-sm">
            <p className="font-medium">
              {entry.date} · {entry.kind} {entry.symbol}
            </p>
            <p className="mt-1">{entry.reason}</p>
            <p className="text-muted-foreground">{entry.expectation}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("journal.review")} {entry.reviewDate}
              {entry.reviewed ? ` · ${t("journal.done")}` : ""}
            </p>
            {!entry.reviewed ? (
              <Button
                variant="ghost"
                className="mt-2 h-8"
                onClick={() =>
                  writeDesk({
                    ...book.record,
                    journal: entries.map((item) => (item.id === entry.id ? { ...item, reviewed: true } : item)),
                  })
                }
              >
                {t("journal.mark")}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      <form
        className="grid gap-2 rounded-2xl border border-border bg-card p-4 md:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (reason.trim().length < 3) return;
          const entry: JournalEntry = {
            id: `j-${Date.now()}`,
            date: today,
            kind,
            symbol,
            reason: reason.trim(),
            expectation: expectation.trim(),
            reviewDate,
            reviewed: false,
          };
          writeDesk({ ...book.record, journal: [entry, ...entries] });
          setReason("");
          setExpectation("");
        }}
      >
        <Input className="h-10" placeholder={t("journal.symbol")} value={symbol} onChange={(event) => setSymbol(event.target.value)} />
        <select className="h-10 rounded-lg border border-input bg-transparent px-2 text-sm" value={kind} onChange={(event) => setKind(event.target.value as JournalEntry["kind"])}>
          {(["buy", "sell", "rebalance", "hold"] as const).map((item) => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>
        <Input className="h-10 md:col-span-2" placeholder={t("journal.reason")} value={reason} onChange={(event) => setReason(event.target.value)} required />
        <Input className="h-10 md:col-span-2" placeholder={t("journal.expectation")} value={expectation} onChange={(event) => setExpectation(event.target.value)} />
        <Input className="h-10" type="date" value={reviewDate} onChange={(event) => setReviewDate(event.target.value)} />
        <Button type="submit" className="h-10">{t("journal.add")}</Button>
      </form>
    </section>
  );
}
