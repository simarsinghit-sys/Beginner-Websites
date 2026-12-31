import { join } from "node:path";

function loadDotEnv(path = ".env"): void {
  try {
    const raw = Deno.readTextFileSync(path);
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
      if (key && !Deno.env.get(key)) {
        Deno.env.set(key, val);
      }
    }
  } catch {
    // .env is optional
  }
}

loadDotEnv();

const ROOT_DIR = Deno.cwd();
export const PORT = Number(Deno.env.get("PORT") || "8000");
export const HOST = Deno.env.get("HOST") || "127.0.0.1";
export const ENV = Deno.env.get("SKILLSWAP_ENV") || "development";
export const IS_PROD = ENV === "production";
export const DB_PATH = Deno.env.get("SKILLSWAP_DB_PATH") || join(ROOT_DIR, "data", "skillswap.db");
export const UPLOAD_DIR = Deno.env.get("SKILLSWAP_UPLOAD_DIR") || join(ROOT_DIR, "data", "uploads");
export const PUBLIC_DIR = join(ROOT_DIR, "public");
export const DATA_DIR = join(ROOT_DIR, "data");

function resolveJwtSecret(): string {
  const fromEnv = Deno.env.get("SKILLSWAP_JWT_SECRET")?.trim();
  if (fromEnv && fromEnv.length >= 32) return fromEnv;

  const secretPath = join(DATA_DIR, ".jwt_secret");
  try {
    Deno.mkdirSync(DATA_DIR, { recursive: true });
    const existing = Deno.readTextFileSync(secretPath).trim();
    if (existing.length >= 32) return existing;
  } catch {
    // Will generate below
  }
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const generated = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  try {
    Deno.writeTextFileSync(secretPath, generated, { mode: 0o600 });
  } catch {
    // In-memory fallback if read-only
  }
  return generated;
}

export const JWT_SECRET = resolveJwtSecret();
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB
export const ALLOWED_IMAGE_TYPES = new Map<string, string>([
  ["image/png", ".png"],
  ["image/jpeg", ".jpg"],
  ["image/webp", ".webp"],
  ["image/gif", ".gif"],
]);
export const ALLOWED_DOC_TYPES = new Map<string, string>([
  ["application/pdf", ".pdf"],
]);
