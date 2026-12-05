import { describe, expect, it } from "vitest";
import { buildOutbound, deliveryMode } from "@/lib/alerts/outbound";

describe("outbound alerts", () => {
  const fundamentals = {
    checked: "2026-12-01",
    items: {
      "PTT.BK": { kind: "stock", dividendYield: 0.07, earningsGrowth: 0.3 },
      VOO: { kind: "fund", dividendYield: 0.011, earningsGrowth: null },
    },
  };

  it("raises earnings and an estimated dividend month, and stays quiet on a fresh file", () => {
    const messages = buildOutbound({ today: "2026-05-06", fundamentals, held: ["PTT.BK"] });
    expect(messages.some((message) => message.kind === "earnings" && message.title.includes("PTT"))).toBe(true);
    expect(messages.some((message) => message.kind === "dividend" && message.title.includes("PTT"))).toBe(true);
    expect(messages.some((message) => message.kind === "dividend" && message.title.includes("VOO"))).toBe(false);
    expect(messages.some((message) => message.kind === "freshness")).toBe(false);
  });

  it("flags a stale check and a yield change", () => {
    const messages = buildOutbound({
      today: "2026-12-20",
      fundamentals,
      previous: { checked: "2026-11-01", items: { VOO: { dividendYield: 0.02 } } },
      held: ["VOO"],
    });
    expect(messages.some((message) => message.kind === "freshness")).toBe(true);
    expect(messages.some((message) => message.kind === "fund")).toBe(true);
  });

  it("dry-runs when the send secrets are missing", () => {
    expect(deliveryMode({})).toBe("dry-run");
    expect(deliveryMode({ RESEND_API_KEY: "re_test", ALERT_EMAIL: "a@b.c" })).toBe("send");
    expect(deliveryMode({ LINE_CHANNEL_ACCESS_TOKEN: "token" })).toBe("dry-run");
    expect(deliveryMode({ LINE_CHANNEL_ACCESS_TOKEN: "token", LINE_USER_ID: "U1" })).toBe("send");
  });
});
