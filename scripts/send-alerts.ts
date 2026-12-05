import { readFileSync } from "node:fs";
import path from "node:path";
import { buildOutbound, deliveryMode } from "../lib/alerts/outbound.ts";
import type { OutboundMessage } from "../lib/alerts/outbound.ts";

async function main() {
  const root = process.cwd();
  const fundamentals = JSON.parse(readFileSync(path.join(root, "public/market/fundamentals.json"), "utf8"));
  let previous;
  try {
    const { execSync } = await import("node:child_process");
    const raw = execSync("git show HEAD~1:public/market/fundamentals.json", { encoding: "utf8" });
    previous = JSON.parse(raw);
  } catch {
    previous = undefined;
  }
  const today = new Date().toISOString().slice(0, 10);
  const messages = buildOutbound({ today, fundamentals, previous });
  const mode = deliveryMode(process.env);
  console.log(JSON.stringify({ mode, count: messages.length, messages }, null, 2));
  if (mode === "dry-run") {
    console.log("Dry run. Set RESEND_API_KEY and ALERT_EMAIL, or LINE_CHANNEL_ACCESS_TOKEN and LINE_USER_ID, to send.");
    return;
  }
  const text = messages.map((message) => `${message.title}\n${message.body}`).join("\n\n") || "No alerts.";
  if (process.env.RESEND_API_KEY && process.env.ALERT_EMAIL) {
    await sendResend(text, messages);
  }
  if (process.env.LINE_CHANNEL_ACCESS_TOKEN && process.env.LINE_USER_ID) {
    await sendLine(text);
  }
}

async function sendResend(text: string, messages: OutboundMessage[]) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.ALERT_FROM || "Sathorn <alerts@sathorn.desk>",
      to: [process.env.ALERT_EMAIL],
      subject: messages[0]?.title || "Sathorn alerts",
      text: `${text}\n\nEducational worksheet. Not licensed advice.`,
    }),
  });
  if (!response.ok) throw new Error(`Resend ${response.status}`);
  console.log("Email accepted by Resend.");
}

async function sendLine(text: string) {
  const response = await fetch("https://api.line.me/v2/bot/message/push", {
    method: "POST",
    headers: {
      authorization: `Bearer ${process.env.LINE_CHANNEL_ACCESS_TOKEN}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      to: process.env.LINE_USER_ID,
      messages: [{ type: "text", text: text.slice(0, 4900) }],
    }),
  });
  if (!response.ok) throw new Error(`LINE ${response.status}`);
  console.log("LINE push accepted.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
