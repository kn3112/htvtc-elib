import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const encoder = new TextEncoder();

export function loadLocalEnv() {
  const envPath = resolve(process.cwd(), ".env");
  if (!existsSync(envPath)) return;
  const content = readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

export function getApiConfig() {
  loadLocalEnv();
  const baseUrl = (process.env.ELIB_BASE_URL || "https://elib.htvtc.edu.vn").replace(
    /\/+$/,
    ""
  );
  const token = process.env.ADMIN_API_TOKEN || "";
  if (!token) {
    throw new Error(
      "Thiếu biến môi trường ADMIN_API_TOKEN. Hãy đặt trong .env cục bộ hoặc export ADMIN_API_TOKEN."
    );
  }
  return { baseUrl, token };
}

export async function adminRequest(path, options = {}) {
  const { baseUrl, token } = getApiConfig();
  const url = `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
  const headers = {
    Authorization: `Bearer ${token}`,
    ...(options.headers || {}),
  };
  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Admin API ${res.status} ${path}: ${errText}`);
  }
  return res;
}

export async function adminJson(path, options = {}) {
  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(options.headers || {}),
  };
  const res = await adminRequest(path, { ...options, headers });
  return res.json();
}

export async function hashPinLocal(pin, iterations = 100_000) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    256
  );
  const toHex = (arr) =>
    Array.from(arr)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  return `pbkdf2_sha256$${iterations}$${toHex(salt)}$${toHex(new Uint8Array(bits))}`;
}

export function normalizeText(input) {
  return String(input ?? "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function escapeXml(input) {
  return String(input ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
