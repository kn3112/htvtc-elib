/**
 * Text normalization, Vietnamese search helpers, student code / DOB / PIN utilities,
 * and XML/HTML escaping.
 */

export function normalizeSearchText(input: string): string {
  return input
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function slugify(input: string): string {
  return normalizeSearchText(input).replace(/\s+/g, "-");
}

export function normalizeStudentCode(code: string): string {
  return code.trim().replace(/\s+/g, "").toUpperCase();
}

export function isValidPin(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}

/**
 * Parses either YYYY-MM-DD or DD/MM/YYYY (or DD-MM-YYYY) into YYYY-MM-DD.
 * Returns null if invalid.
 */
export function parseDobToIso(dob: string): string | null {
  const trimmed = dob.trim();
  let year: number;
  let month: number;
  let day: number;

  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else {
    const vnMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed);
    if (!vnMatch) return null;
    day = Number(vnMatch[1]);
    month = Number(vnMatch[2]);
    year = Number(vnMatch[3]);
  }

  if (year < 1940 || year > 2025 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  const y = String(year).padStart(4, "0");
  const m = String(month).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDobDisplay(isoDob: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDob.trim());
  if (!m) return isoDob;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function defaultPinFromDob(isoDob: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDob.trim());
  if (!m) return "123456";
  return `${m[3]}${m[2]}${m[1]!.slice(2)}`;
}

export function escapeXml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildDocumentSearchText(parts: Array<string | null | undefined>): string {
  return normalizeSearchText(parts.filter(Boolean).join(" "));
}
