const ITERATIONS = 100_000;

export async function encryptJson(json: string, passphrase: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await derive(passphrase, salt);
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(json));
  return JSON.stringify({
    v: 1,
    kdf: "PBKDF2-SHA256",
    iterations: ITERATIONS,
    salt: toB64(salt),
    iv: toB64(iv),
    ciphertext: toB64(new Uint8Array(cipher)),
  });
}

export async function decryptJson(payload: string, passphrase: string): Promise<string> {
  const parsed = JSON.parse(payload) as { v?: number; salt?: string; iv?: string; ciphertext?: string };
  if (parsed.v !== 1 || !parsed.salt || !parsed.iv || !parsed.ciphertext) {
    throw new Error("This file is not an encrypted Sathorn desk.");
  }
  const salt = fromB64(parsed.salt);
  const iv = fromB64(parsed.iv);
  const key = await derive(passphrase, salt);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, fromB64(parsed.ciphertext));
  return new TextDecoder().decode(plain);
}

export function gistPayload(content: string) {
  return {
    description: "Sathorn desk backup. Private gist. Not a bank record.",
    public: false,
    files: { "sathorn-desk.enc.json": { content } },
  };
}

async function derive(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

function toB64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromB64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}
