import { describe, expect, it } from "vitest";
import { DEMO_JOURNAL, dueReviews } from "@/lib/journal/journal";

describe("decision journal", () => {
  it("reminds only open notes whose review date has arrived", () => {
    const due = dueReviews(DEMO_JOURNAL, "2026-12-05");
    expect(due.map((entry) => entry.id)).toEqual(["j-advanc"]);
    expect(dueReviews(DEMO_JOURNAL.map((entry) => ({ ...entry, reviewed: true })), "2026-12-05")).toHaveLength(0);
  });
});
