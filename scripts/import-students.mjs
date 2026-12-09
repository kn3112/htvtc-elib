#!/usr/bin/env node
/**
 * Incremental bulk student import from CSV.
 * Hashes PBKDF2-SHA256 locally in Node.js to respect Cloudflare Workers Free 10ms CPU limit.
 * Usage:
 *   node scripts/import-students.mjs --file <students.csv> [--overwrite-pin] [--dry-run]
 */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { adminJson, hashPinLocal } from "./lib/api-client.mjs";

const BATCH_SIZE = 100;

function parseCsvLine(line) {
  const cells = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function parseDobIso(raw) {
  const s = String(raw || "").trim();
  let y, m, d;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (iso) {
    y = Number(iso[1]);
    m = Number(iso[2]);
    d = Number(iso[3]);
  } else {
    const vn = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);
    if (!vn) return null;
    d = Number(vn[1]);
    m = Number(vn[2]);
    y = Number(vn[3]);
  }
  if (y < 1940 || y > 2025 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function defaultPinFromIso(isoDob) {
  const [y, m, d] = isoDob.split("-");
  return `${d}${m}${y.slice(2)}`;
}

/**
 * Pure CSV parser for student list.
 * Supports headers: student_code, full_name, dob, class_name, pin (optional).
 */
export function parseStudentsCsv(csvText) {
  const clean = String(csvText || "").replace(/^\uFEFF/, "");
  const rawLines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (rawLines.length < 2) {
    return { valid: [], errors: [{ line: 1, reason: "File CSV không có dữ liệu." }] };
  }

  const headers = parseCsvLine(rawLines[0]).map((h) => h.toLowerCase());
  const idxCode = headers.indexOf("student_code");
  const idxName = headers.indexOf("full_name");
  const idxDob = headers.indexOf("dob");
  const idxClass = headers.indexOf("class_name");
  const idxPin = headers.indexOf("pin");

  if (idxCode < 0 || idxName < 0 || idxDob < 0 || idxClass < 0) {
    return {
      valid: [],
      errors: [
        {
          line: 1,
          reason: "Thiếu cột bắt buộc (student_code, full_name, dob, class_name).",
        },
      ],
    };
  }

  const valid = [];
  const errors = [];

  for (let i = 1; i < rawLines.length; i++) {
    const lineNum = i + 1;
    const cols = parseCsvLine(rawLines[i]);
    const student_code = (cols[idxCode] || "").trim().replace(/\s+/g, "").toUpperCase();
    const full_name = (cols[idxName] || "").trim();
    const dob = parseDobIso(cols[idxDob] || "");
    const class_name = (cols[idxClass] || "").trim();
    const rawPin = idxPin >= 0 ? (cols[idxPin] || "").trim() : "";

    if (!student_code || !full_name || !dob || !class_name) {
      errors.push({
        line: lineNum,
        student_code,
        reason: "Thiếu dữ liệu bắt buộc hoặc ngày sinh không hợp lệ.",
      });
      continue;
    }

    const pin = rawPin || defaultPinFromIso(dob);
    if (!/^\d{4,6}$/.test(pin)) {
      errors.push({
        line: lineNum,
        student_code,
        reason: `Mã PIN không hợp lệ (${pin}); cần 4–6 chữ số.`,
      });
      continue;
    }

    valid.push({ student_code, full_name, dob, class_name, pin });
  }

  return { valid, errors };
}

function parseArgs(argv) {
  const args = { file: "", overwritePin: false, dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--file") args.file = argv[++i];
    else if (argv[i] === "--overwrite-pin") args.overwritePin = true;
    else if (argv[i] === "--dry-run") args.dryRun = true;
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.file) {
    console.error("Cách dùng: node scripts/import-students.mjs --file <students.csv> [--overwrite-pin] [--dry-run]");
    process.exit(1);
  }

  const csvText = readFileSync(args.file, "utf8");
  const { valid, errors } = parseStudentsCsv(csvText);
  console.log(`Đọc CSV: ${valid.length} dòng hợp lệ, ${errors.length} dòng lỗi.`);
  for (const err of errors) {
    console.warn(`  - Dòng ${err.line} (${err.student_code || "N/A"}): ${err.reason}`);
  }

  if (args.dryRun || valid.length === 0) return;

  // Hash PINs locally in Node.js so Workers CPU stays minimal
  const prepared = [];
  for (const row of valid) {
    const pin_hash = await hashPinLocal(row.pin);
    prepared.push({
      student_code: row.student_code,
      full_name: row.full_name,
      dob: row.dob,
      class_name: row.class_name,
      pin_hash,
    });
  }

  let totalProcessed = 0;
  for (let i = 0; i < prepared.length; i += BATCH_SIZE) {
    const batch = prepared.slice(i, i + BATCH_SIZE);
    const res = await adminJson("/api/admin/students/import", {
      method: "POST",
      body: JSON.stringify({
        students: batch,
        overwrite_pin: args.overwritePin,
      }),
    });
    totalProcessed += res.processed || 0;
    console.log(`Batch ${Math.floor(i / BATCH_SIZE) + 1}: đã nạp ${res.processed} sinh viên.`);
  }
  console.log(`Hoàn tất! Tổng số sinh viên đã xử lý: ${totalProcessed}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  });
}
