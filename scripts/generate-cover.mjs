#!/usr/bin/env node
/**
 * Generate or upload 2:3 book covers for HTVTC ELIB documents.
 * Usage:
 *   node scripts/generate-cover.mjs --all
 *   node scripts/generate-cover.mjs --id <docId>
 *   node scripts/generate-cover.mjs --id <docId> --file <path/to/cover.webp|png|jpg|svg>
 */
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import { pathToFileURL } from "node:url";
import { adminJson, adminRequest, escapeXml } from "./lib/api-client.mjs";

const MAX_BYTES = 200 * 1024;
const EXT_TO_MIME = {
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};

const LEVEL_LABELS = {
  cao_dang: "Cao đẳng",
  trung_cap: "Trung cấp",
  so_cap: "Sơ cấp",
  dung_chung: "Dùng chung",
};

const DOC_TYPE_LABELS = {
  tai_lieu_dao_tao: "Tài liệu đào tạo",
  giao_trinh: "Giáo trình",
  chuong_trinh: "Chương trình đào tạo",
  bai_giang: "Bài giảng",
  tham_khao: "Tài liệu tham khảo",
};

function sanitizeHex(hex) {
  return /^#[0-9a-fA-F]{6}$/.test(hex || "") ? hex : "#272996";
}

function darkenHex(hex, amount = 0.38) {
  const safe = sanitizeHex(hex).slice(1);
  const r = Math.max(0, Math.round(parseInt(safe.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(safe.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(safe.slice(4, 6), 16) * (1 - amount)));
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

function wrapTitle(text, maxChars = 20, maxLines = 4) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return ["Tài liệu học tập"];
  const lines = [];
  let cur = "";
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if (`${cur} ${w}`.length <= maxChars) {
      cur = `${cur} ${w}`;
    } else {
      lines.push(cur);
      cur = w;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (lines.length < maxLines && cur) {
    const used = lines.join(" ").split(/\s+/).filter(Boolean).length;
    const rem = words.slice(used).join(" ");
    lines.push(rem.length > maxChars + 2 ? `${rem.slice(0, maxChars - 1).trimEnd()}…` : rem);
  }
  return lines.slice(0, maxLines);
}

function renderMotif(iconKey) {
  switch (iconKey) {
    case "electrical":
      return `<g stroke="#8CD7F9" stroke-width="2" fill="none" opacity="0.34"><circle cx="330" cy="435" r="56"/><path d="M334 394 L306 438 L328 438 L320 478 L354 430 L330 430 Z" fill="#F5C400" stroke="#F5C400" opacity="0.85"/><path d="M40 435 H255 M75 460 H240 M100 410 H230" stroke-dasharray="6 6"/></g>`;
    case "mechatronics":
      return `<g stroke="#8CD7F9" stroke-width="2.2" fill="none" opacity="0.36"><circle cx="322" cy="435" r="44"/><circle cx="322" cy="435" r="18"/><circle cx="255" cy="472" r="24"/><circle cx="255" cy="472" r="9"/></g>`;
    case "automotive":
      return `<g stroke="#8CD7F9" stroke-width="2.2" fill="none" opacity="0.36"><circle cx="325" cy="440" r="52"/><circle cx="325" cy="440" r="28"/><circle cx="325" cy="440" r="10" fill="#F5C400" stroke="none"/></g>`;
    case "hvac":
      return `<g stroke="#8CD7F9" stroke-width="2.2" fill="none" opacity="0.42"><path d="M326 382 V492 M278 410 L374 464 M374 410 L278 464"/><circle cx="326" cy="437" r="16"/></g>`;
    case "welding":
      return `<g stroke="#F5C400" stroke-width="2.2" fill="none" opacity="0.45"><path d="M275 475 L335 415 L368 415"/><circle cx="272" cy="478" r="7" fill="#F5C400"/><line x1="44" y1="482" x2="255" y2="482" stroke="#8CD7F9" stroke-dasharray="10 6"/></g>`;
    case "automation":
      return `<g stroke="#8CD7F9" stroke-width="2" fill="none" opacity="0.38"><rect x="280" y="395" width="90" height="86" rx="10"/><rect x="302" y="417" width="46" height="42" rx="4" fill="#F5C400" opacity="0.35"/></g>`;
    case "mechanical":
      return `<g stroke="#8CD7F9" stroke-width="2" fill="none" opacity="0.36"><polygon points="325,386 372,413 372,467 325,494 278,467 278,413"/><circle cx="325" cy="440" r="24"/></g>`;
    case "fashion":
      return `<g stroke="#F9A8D4" stroke-width="2.2" fill="none" opacity="0.44"><circle cx="294" cy="468" r="14"/><circle cx="348" cy="468" r="14"/><path d="M304 456 L354 392 M338 456 L288 392" stroke-linecap="round"/><circle cx="321" cy="432" r="4" fill="#F5C400" stroke="none"/></g>`;
    case "beauty":
      return `<g stroke="#F9A8D4" stroke-width="2" fill="none" opacity="0.45"><path d="M325 386 C344 410 344 442 325 466 C306 442 306 410 325 386 Z"/><path d="M325 466 C296 456 276 436 276 414 C300 416 318 434 325 466 Z"/><path d="M325 466 C354 456 374 436 374 414 C350 416 332 434 325 466 Z"/></g>`;
    case "culinary":
      return `<g stroke="#FDE68A" stroke-width="2.2" fill="none" opacity="0.44"><path d="M286 436 C272 436 266 418 278 408 C280 392 302 384 316 394 C326 380 350 386 356 402 C372 404 378 426 364 436 Z"/><rect x="288" y="436" width="74" height="32" rx="4"/></g>`;
    case "machinery":
      return `<g stroke="#FDE68A" stroke-width="2.2" fill="none" opacity="0.42"><rect x="268" y="458" width="112" height="24" rx="12"/><circle cx="286" cy="470" r="6" fill="#F5C400" stroke="none"/><circle cx="324" cy="470" r="6" fill="#F5C400" stroke="none"/><circle cx="362" cy="470" r="6" fill="#F5C400" stroke="none"/><rect x="282" y="430" width="54" height="28" rx="4"/><path d="M336 440 L362 402 L386 422 L374 444" stroke-linecap="round" stroke-linejoin="round"/></g>`;
    default:
      return `<g stroke="#8CD7F9" stroke-width="2" fill="none" opacity="0.36"><path d="M274 404 C296 394 316 398 325 410 C334 398 354 394 376 404 V478 C354 468 334 472 325 484 C316 472 296 468 274 478 Z"/><line x1="325" y1="410" x2="325" y2="484"/></g>`;
  }
}

export function buildCoverSvg(doc) {
  const upperCode = String(doc.code || "").trim().toUpperCase();
  const group = /^(MC|TC)-/.test(upperCode)
    ? "general"
    : /^CS-/.test(upperCode) || /^[A-Z]{2,3}-S\d/.test(upperCode)
      ? "foundational"
      : "trade";
  const baseColor =
    group === "general"
      ? "#3B4D6B"
      : group === "foundational"
        ? "#2F6668"
        : sanitizeHex(doc.program_color);
  const lightenHex = (hex, amt = 0.09) => {
    const s = sanitizeHex(hex).slice(1);
    const ch = (i) =>
      Math.min(255, Math.round(parseInt(s.slice(i, i + 2), 16) + (255 - parseInt(s.slice(i, i + 2), 16)) * amt))
        .toString(16)
        .padStart(2, "0");
    return `#${ch(0)}${ch(2)}${ch(4)}`;
  };
  const lightColor = lightenHex(baseColor, 0.09);
  const deepColor = darkenHex(baseColor, 0.36);
  const headerBg = darkenHex(baseColor, 0.44);
  const footerBg = darkenHex(baseColor, 0.5);
  const accentBar =
    group === "general" ? "#93C5FD" : group === "foundational" ? "#5EEAD4" : "#F5C400";
  const footerLabel =
    group === "general"
      ? "NHÓM MÔN HỌC CHUNG"
      : group === "foundational"
        ? "MÔN HỌC / MÔ-ĐUN CƠ SỞ"
        : "NGÀNH / NGHỀ ĐÀO TẠO";
  const badge = escapeXml(
    `${(DOC_TYPE_LABELS[doc.doc_type] || "Tài liệu đào tạo").toUpperCase()} • ${(LEVEL_LABELS[doc.level] || "Dùng chung").toUpperCase()}`
  );
  const progName = String(doc.program_name || "Trường CĐ Công nghệ Hà Tĩnh");
  const programText = escapeXml(
    progName.length > 36 ? `${progName.slice(0, 35).trimEnd()}…` : progName
  );
  const codeText = doc.code ? escapeXml(String(doc.code).toUpperCase()) : "";
  const yearText = doc.publish_year ? escapeXml(String(doc.publish_year)) : "HTVTC";
  const lines = wrapTitle(doc.title, 20, 4);
  const yStart = lines.length <= 2 ? 236 : lines.length === 3 ? 216 : 200;

  const titleSvg = lines
    .map(
      (line, idx) =>
        `<text x="44" y="${yStart + idx * 36}" font-family="'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif" font-size="27" font-weight="800" fill="#FFFFFF" letter-spacing="-0.3">${escapeXml(line)}</text>`
    )
    .join("\n  ");

  const codePill = codeText
    ? `<rect x="44" y="380" width="${Math.max(72, codeText.length * 11 + 28)}" height="30" rx="6" fill="#F5C400"/>
  <text x="58" y="400" font-family="'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif" font-size="13" font-weight="800" fill="#1E293B">${codeText}</text>`
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 600" width="420" height="600" role="img" aria-label="${escapeXml(doc.title)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${lightColor}"/>
      <stop offset="55%" stop-color="${baseColor}"/>
      <stop offset="100%" stop-color="${deepColor}"/>
    </linearGradient>
    <linearGradient id="spine" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#0F172A" stop-opacity="0.42"/>
      <stop offset="100%" stop-color="#0F172A" stop-opacity="0"/>
    </linearGradient>
    <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#FFFFFF" stroke-opacity="0.065" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="420" height="600" rx="14" fill="url(#bg)"/>
  <rect width="420" height="600" rx="14" fill="url(#grid)"/>
  <rect x="0" y="0" width="22" height="600" fill="url(#spine)"/>
  <rect x="22" y="0" width="2" height="600" fill="#FFFFFF" fill-opacity="0.14"/>
  <rect x="24" y="0" width="396" height="86" fill="${headerBg}" fill-opacity="0.62"/>
  <rect x="24" y="84" width="396" height="3" fill="#F5C400" fill-opacity="0.9"/>
  <circle cx="54" cy="43" r="14" fill="#FFFFFF" fill-opacity="0.14" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="1.5"/>
  <text x="54" y="47" text-anchor="middle" font-family="'Be Vietnam Pro', 'Segoe UI', sans-serif" font-size="10" font-weight="800" fill="#FFFFFF">HT</text>
  <text x="78" y="38" font-family="'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif" font-size="11" font-weight="800" fill="#FFFFFF" letter-spacing="0.5">TRƯỜNG CAO ĐẲNG CÔNG NGHỆ HÀ TĨNH</text>
  <text x="78" y="56" font-family="'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif" font-size="10" font-weight="600" fill="#FFFFFF" fill-opacity="0.78" letter-spacing="0.8">THƯ VIỆN ĐIỆN TỬ • ELIB.HTVTC.EDU.VN</text>
  <rect x="44" y="114" width="332" height="28" rx="14" fill="#FFFFFF" fill-opacity="0.13" stroke="#FFFFFF" stroke-opacity="0.28"/>
  <text x="58" y="132" font-family="'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif" font-size="11" font-weight="700" fill="#FFFFFF" fill-opacity="0.94" letter-spacing="0.7">${badge}</text>
  <rect x="44" y="160" width="52" height="4" rx="2" fill="${accentBar}"/>
  ${titleSvg}
  ${codePill}
  ${renderMotif(group === "general" ? "general" : doc.program_icon)}
  <rect x="24" y="514" width="396" height="86" fill="${footerBg}" fill-opacity="0.58"/>
  <line x1="44" y1="514" x2="396" y2="514" stroke="#FFFFFF" stroke-opacity="0.24"/>
  <text x="44" y="544" font-family="'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif" font-size="10" font-weight="700" fill="#FFFFFF" fill-opacity="0.76" letter-spacing="0.8">${footerLabel}</text>
  <text x="44" y="568" font-family="'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif" font-size="14" font-weight="700" fill="#FFFFFF">${programText}</text>
  <rect x="336" y="538" width="56" height="30" rx="6" fill="#FFFFFF" fill-opacity="0.14"/>
  <text x="364" y="558" text-anchor="middle" font-family="'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif" font-size="13" font-weight="800" fill="#F5C400">${yearText}</text>
</svg>`;
}

function parseArgs(argv) {
  const args = { all: false, id: null, file: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--all") args.all = true;
    else if (argv[i] === "--id") args.id = Number(argv[++i]);
    else if (argv[i] === "--file") args.file = argv[++i];
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.all && !args.id) {
    console.error("Cách dùng: node scripts/generate-cover.mjs --all | --id <docId> [--file <path>]");
    process.exit(1);
  }

  if (args.id && args.file) {
    const ext = extname(args.file).toLowerCase();
    const mime = EXT_TO_MIME[ext];
    if (!mime) {
      throw new Error(`Định dạng không hỗ trợ: ${ext}. Chỉ nhận .svg, .webp, .png, .jpg, .jpeg`);
    }
    const buf = readFileSync(args.file);
    if (buf.byteLength > MAX_BYTES) {
      throw new Error(`File ảnh vượt quá 200 KB (${Math.round(buf.byteLength / 1024)} KB).`);
    }
    const res = await adminRequest(`/api/admin/documents/${args.id}/cover`, {
      method: "PUT",
      headers: { "Content-Type": mime },
      body: buf,
    });
    const out = await res.json();
    console.log(`Đã tải lên ảnh bìa cho tài liệu #${args.id}: ${out.cover_url} (v${out.cover_version})`);
    return;
  }

  const { items } = await adminJson("/api/admin/documents");
  const targets = args.all ? items : items.filter((d) => d.id === args.id);
  if (!targets.length) {
    console.log("Không tìm thấy tài liệu cần tạo bìa.");
    return;
  }

  for (const doc of targets) {
    const svg = buildCoverSvg(doc);
    const res = await adminRequest(`/api/admin/documents/${doc.id}/cover`, {
      method: "PUT",
      headers: { "Content-Type": "image/svg+xml" },
      body: svg,
    });
    const out = await res.json();
    console.log(`[OK] #${doc.id} ${doc.title} -> ${out.cover_url}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  });
}
