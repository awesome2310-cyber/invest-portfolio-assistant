"use client";

import { useT } from "@/components/i18n-provider";
import { newsDigest } from "@/lib/market/digest";

export function NewsList({
  news,
  generatedAt,
}: {
  news: Record<string, { title: string; source: string; publishedAt: string; sentiment: number }[]>;
  generatedAt: string;
}) {
  const t = useT();
  const digest = newsDigest(news);
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-heading text-2xl">{t("desk.news")}</h2>
        <p className="text-xs text-muted-foreground">{t("desk.asOf", { when: generatedAt.slice(0, 16).replace("T", " ") })}</p>
      </div>
      {digest.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("desk.newsEmpty")}</p>
      ) : (
        <>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {t("desk.newsSummary", {
              count: digest.items.length,
              tone: digest.average?.toFixed(2) ?? "—",
            })}
          </p>
          <ul className="space-y-2">
            {digest.items.slice(0, 6).map((item) => (
              <li key={item.symbol + item.publishedAt} className="rounded-2xl border border-border bg-card p-3 text-sm">
                <p className="font-medium">{item.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {item.symbol} · {item.source} · {item.publishedAt.slice(0, 16).replace("T", " ")} · {item.sentiment.toFixed(2)}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
