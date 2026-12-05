import { describe, expect, it } from "vitest";
import { decryptJson, encryptJson, gistPayload } from "@/lib/backup/crypto";

describe("encrypted backup", () => {
  it("round-trips a desk and refuses the wrong passphrase", async () => {
    const secret = await encryptJson('{"version":1}', "correct horse");
    expect(JSON.parse(secret).v).toBe(1);
    expect(await decryptJson(secret, "correct horse")).toBe('{"version":1}');
    await expect(decryptJson(secret, "nope")).rejects.toThrow();
  });

  it("builds a private gist payload and does not mark it public", () => {
    const body = gistPayload("cipher");
    expect(body.public).toBe(false);
    expect(body.files["sathorn-desk.enc.json"].content).toBe("cipher");
  });
});
