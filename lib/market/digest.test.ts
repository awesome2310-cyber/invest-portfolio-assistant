import { describe, expect, it } from "vitest";
import { newsDigest } from "@/lib/market/digest";

describe("news digest", () => {
  it("keeps the newest headline for each symbol and averages the tone", () => {
    const digest = newsDigest({
      "PTT.BK": [
        { title: "Old", source: "A", publishedAt: "2026-01-01T00:00:00Z", sentiment: 0.2 },
        { title: "New", source: "B", publishedAt: "2026-06-01T00:00:00Z", sentiment: 0.4 },
      ],
      VOO: [{ title: "Tape", source: "C", publishedAt: "2026-05-01T00:00:00Z", sentiment: -0.2 }],
    });
    expect(digest.items.map((item) => item.title)).toEqual(["New", "Tape"]);
    expect(digest.average).toBeCloseTo(0.1, 6);
    expect(digest.newest).toBe("2026-06-01T00:00:00Z");
    expect(digest.items[0].source).toBe("B");
  });
});
