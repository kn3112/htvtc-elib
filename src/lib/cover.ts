import { escapeXml } from "./text";
import {
  DOC_TYPE_LABELS,
  LEVEL_LABELS,
  type CoverInput,
  type IconKey,
} from "./types";

const GENERAL_SUBJECT_COLOR = "#3B4D6B"; // Môn học chung (xám xanh đá trầm)
const FOUNDATIONAL_SUBJECT_COLOR = "#2F6668"; // Môn học cơ sở (xanh ngọc bích trầm)

function sanitizeHexColor(hex: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#2D3A8C";
}

function darkenHex(hex: string, amount = 0.3): string {
  const safe = sanitizeHexColor(hex).slice(1);
  const r = Math.max(0, Math.round(parseInt(safe.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(safe.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(safe.slice(4, 6), 16) * (1 - amount)));
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

function lightenHex(hex: string, amount = 0.1): string {
  const safe = sanitizeHexColor(hex).slice(1);
  const r = Math.min(255, Math.round(parseInt(safe.slice(0, 2), 16) + (255 - parseInt(safe.slice(0, 2), 16)) * amount));
  const g = Math.min(255, Math.round(parseInt(safe.slice(2, 4), 16) + (255 - parseInt(safe.slice(2, 4), 16)) * amount));
  const b = Math.min(255, Math.round(parseInt(safe.slice(4, 6), 16) + (255 - parseInt(safe.slice(4, 6), 16)) * amount));
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

export type CoverSubjectGroup = "general" | "foundational" | "trade";

export function detectCoverSubjectGroup(code?: string | null): CoverSubjectGroup {
  const upper = String(code ?? "").trim().toUpperCase();
  if (/^(MC|TC)-/.test(upper)) return "general";
  if (/^CS-/.test(upper) || /^[A-Z]{2,3}-S\d/.test(upper)) return "foundational";
  return "trade";
}

function resolveCoverPalette(input: CoverInput): {
  group: CoverSubjectGroup;
  baseColor: string;
  lightColor: string;
  deepColor: string;
  headerBg: string;
  footerBg: string;
  accentBar: string;
  footerLabel: string;
  iconKey: IconKey;
} {
  const group = detectCoverSubjectGroup(input.code);
  const baseColor =
    group === "general"
      ? GENERAL_SUBJECT_COLOR
      : group === "foundational"
        ? FOUNDATIONAL_SUBJECT_COLOR
        : sanitizeHexColor(input.colorHex);

  const accentBar =
    group === "general"
      ? "#93C5FD"
      : group === "foundational"
        ? "#5EEAD4"
        : "#F5C400";

  const footerLabel =
    group === "general"
      ? "NHÓM MÔN HỌC CHUNG"
      : group === "foundational"
        ? "MÔN HỌC / MÔ-ĐUN CƠ SỞ"
        : "NGÀNH / NGHỀ ĐÀO TẠO";

  return {
    group,
    baseColor,
    lightColor: lightenHex(baseColor, 0.09),
    deepColor: darkenHex(baseColor, 0.36),
    headerBg: darkenHex(baseColor, 0.44),
    footerBg: darkenHex(baseColor, 0.5),
    accentBar,
    footerLabel,
    iconKey: group === "general" ? "general" : input.iconKey,
  };
}

function wrapVietnameseTitle(text: string, maxChars = 20, maxLines = 4): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ["Tài liệu học tập"];

  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    if (!current) {
      current = word;
      continue;
    }
    if (`${current} ${word}`.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }

  if (lines.length < maxLines && current) {
    const consumedWords = lines.join(" ").split(/\s+/).filter(Boolean).length;
    const remaining = words.slice(consumedWords).join(" ");
    if (remaining.length > maxChars + 2) {
      lines.push(`${remaining.slice(0, maxChars - 1).trimEnd()}…`);
    } else {
      lines.push(remaining);
    }
  }

  return lines.slice(0, maxLines);
}

function renderMotif(iconKey: IconKey): string {
  switch (iconKey) {
    case "electrical":
      return `
        <g stroke="#FFFFFF" stroke-width="2" fill="none" opacity="0.28">
          <circle cx="330" cy="435" r="56"/>
          <path d="M334 394 L306 438 L328 438 L320 478 L354 430 L330 430 Z" fill="#F5C400" stroke="#F5C400" opacity="0.9"/>
          <path d="M40 435 H255 M75 460 H240 M100 410 H230" stroke-dasharray="6 6"/>
        </g>`;
    case "mechatronics":
      return `
        <g stroke="#FFFFFF" stroke-width="2.2" fill="none" opacity="0.28">
          <circle cx="322" cy="435" r="44"/>
          <circle cx="322" cy="435" r="18"/>
          <circle cx="255" cy="472" r="24"/>
          <circle cx="255" cy="472" r="9"/>
          <path d="M322 380 V392 M322 478 V490 M267 435 H279 M365 435 H377 M284 397 L293 406 M351 464 L360 473 M360 397 L351 406 M293 464 L284 473"/>
        </g>`;
    case "automotive":
      return `
        <g stroke="#FFFFFF" stroke-width="2.2" fill="none" opacity="0.28">
          <circle cx="325" cy="440" r="52"/>
          <circle cx="325" cy="440" r="28"/>
          <circle cx="325" cy="440" r="10" fill="#F5C400" stroke="none"/>
          <path d="M325 388 V412 M325 468 V492 M273 440 H297 M353 440 H377 M288 403 L305 420 M345 460 L362 477"/>
        </g>`;
    case "hvac":
      return `
        <g stroke="#E0F2FE" stroke-width="2.2" fill="none" opacity="0.34">
          <path d="M326 382 V492 M278 410 L374 464 M374 410 L278 464"/>
          <path d="M316 394 L326 404 L336 394 M316 480 L326 470 L336 480"/>
          <circle cx="326" cy="437" r="16"/>
        </g>`;
    case "welding":
      return `
        <g stroke="#FDE68A" stroke-width="2.2" fill="none" opacity="0.38">
          <path d="M275 475 L335 415 L368 415"/>
          <circle cx="272" cy="478" r="7" fill="#F5C400"/>
          <path d="M250 462 L262 470 M265 446 L270 462 M288 450 L279 464 M296 475 L283 477" stroke="#FFFFFF"/>
          <line x1="44" y1="482" x2="255" y2="482" stroke="#FFFFFF" stroke-dasharray="10 6" opacity="0.65"/>
        </g>`;
    case "automation":
      return `
        <g stroke="#FFFFFF" stroke-width="2" fill="none" opacity="0.3">
          <rect x="280" y="395" width="90" height="86" rx="10"/>
          <rect x="302" y="417" width="46" height="42" rx="4" fill="#F5C400" opacity="0.35"/>
          <path d="M262 414 H280 M262 438 H280 M262 462 H280 M370 414 H388 M370 438 H388 M370 462 H388 M305 378 V395 M325 378 V395 M345 378 V395"/>
        </g>`;
    case "mechanical":
      return `
        <g stroke="#FFFFFF" stroke-width="2" fill="none" opacity="0.28">
          <polygon points="325,386 372,413 372,467 325,494 278,467 278,413"/>
          <circle cx="325" cy="440" r="24"/>
          <path d="M262 440 H388 M325 376 V504" stroke-dasharray="5 5"/>
        </g>`;
    case "fashion":
      return `
        <g stroke="#FCE7F3" stroke-width="2.2" fill="none" opacity="0.36">
          <circle cx="294" cy="468" r="14"/>
          <circle cx="348" cy="468" r="14"/>
          <path d="M304 456 L354 392 M338 456 L288 392" stroke-linecap="round"/>
          <circle cx="321" cy="432" r="4" fill="#F5C400" stroke="none"/>
          <path d="M44 470 Q135 450 235 470" stroke="#FFFFFF" stroke-dasharray="6 6" opacity="0.6"/>
        </g>`;
    case "beauty":
      return `
        <g stroke="#FCE7F3" stroke-width="2" fill="none" opacity="0.36">
          <path d="M325 386 C344 410 344 442 325 466 C306 442 306 410 325 386 Z"/>
          <path d="M325 466 C296 456 276 436 276 414 C300 416 318 434 325 466 Z"/>
          <path d="M325 466 C354 456 374 436 374 414 C350 416 332 434 325 466 Z"/>
          <path d="M276 476 Q325 492 374 476" stroke="#F5C400"/>
          <circle cx="268" cy="396" r="3" fill="#F5C400" stroke="none"/>
          <circle cx="378" cy="398" r="4" fill="#FFFFFF" stroke="none"/>
        </g>`;
    case "culinary":
      return `
        <g stroke="#FEF3C7" stroke-width="2.2" fill="none" opacity="0.38">
          <path d="M286 436 C272 436 266 418 278 408 C280 392 302 384 316 394 C326 380 350 386 356 402 C372 404 378 426 364 436 Z"/>
          <rect x="288" y="436" width="74" height="32" rx="4"/>
          <line x1="288" y1="452" x2="362" y2="452" stroke="#F5C400"/>
          <path d="M44 468 H248" stroke="#FFFFFF" stroke-dasharray="8 6" opacity="0.6"/>
        </g>`;
    case "machinery":
      return `
        <g stroke="#FEF3C7" stroke-width="2.2" fill="none" opacity="0.36">
          <rect x="268" y="458" width="112" height="24" rx="12"/>
          <circle cx="286" cy="470" r="6" fill="#F5C400" stroke="none"/>
          <circle cx="324" cy="470" r="6" fill="#F5C400" stroke="none"/>
          <circle cx="362" cy="470" r="6" fill="#F5C400" stroke="none"/>
          <rect x="282" y="430" width="54" height="28" rx="4"/>
          <path d="M336 440 L362 402 L386 422 L374 444" stroke-linecap="round" stroke-linejoin="round"/>
        </g>`;
    case "general":
    default:
      return `
        <g stroke="#FFFFFF" stroke-width="2" fill="none" opacity="0.28">
          <path d="M274 404 C296 394 316 398 325 410 C334 398 354 394 376 404 V478 C354 468 334 472 325 484 C316 472 296 468 274 478 Z"/>
          <line x1="325" y1="410" x2="325" y2="484"/>
        </g>`;
  }
}

export function renderCoverSvg(input: CoverInput): string {
  const palette = resolveCoverPalette(input);
  const docTypeLabel = DOC_TYPE_LABELS[input.docType] ?? "Tài liệu đào tạo";
  const levelLabel = LEVEL_LABELS[input.level] ?? "Dùng chung";
  const badgeText = escapeXml(`${docTypeLabel.toUpperCase()} • ${levelLabel.toUpperCase()}`);
  const programText = escapeXml(
    input.programName.length > 36
      ? `${input.programName.slice(0, 35).trimEnd()}…`
      : input.programName
  );
  const codeText = input.code ? escapeXml(input.code.toUpperCase()) : "";
  const yearText = input.publishYear ? escapeXml(String(input.publishYear)) : "HTVTC";
  const lines = wrapVietnameseTitle(input.title, 20, 4);

  const titleYStart = lines.length <= 2 ? 236 : lines.length === 3 ? 216 : 200;
  const titleSvg = lines
    .map((line, idx) => {
      const y = titleYStart + idx * 36;
      return `<text x="44" y="${y}" font-family="'Be Vietnam Pro', 'Segoe UI', system-ui, -apple-system, sans-serif" font-size="27" font-weight="800" fill="#FFFFFF" letter-spacing="-0.3">${escapeXml(line)}</text>`;
    })
    .join("\n  ");

  const codePill = codeText
    ? `<rect x="44" y="380" width="${Math.max(72, codeText.length * 11 + 28)}" height="30" rx="6" fill="#F5C400"/>
  <text x="58" y="400" font-family="'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif" font-size="13" font-weight="800" fill="#1E293B">${codeText}</text>`
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 600" width="420" height="600" role="img" aria-label="${escapeXml(input.title)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${palette.lightColor}"/>
      <stop offset="55%" stop-color="${palette.baseColor}"/>
      <stop offset="100%" stop-color="${palette.deepColor}"/>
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

  <!-- Top HTVTC Header Band -->
  <rect x="24" y="0" width="396" height="86" fill="${palette.headerBg}" fill-opacity="0.62"/>
  <rect x="24" y="84" width="396" height="3" fill="#F5C400" fill-opacity="0.9"/>
  <circle cx="54" cy="43" r="14" fill="#FFFFFF" fill-opacity="0.14" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="1.5"/>
  <text x="54" y="47" text-anchor="middle" font-family="'Be Vietnam Pro', 'Segoe UI', sans-serif" font-size="10" font-weight="800" fill="#FFFFFF">HT</text>
  <text x="78" y="38" font-family="'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif" font-size="11" font-weight="800" fill="#FFFFFF" letter-spacing="0.5">TRƯỜNG CAO ĐẲNG CÔNG NGHỆ HÀ TĨNH</text>
  <text x="78" y="56" font-family="'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif" font-size="10" font-weight="600" fill="#FFFFFF" fill-opacity="0.78" letter-spacing="0.8">THƯ VIỆN ĐIỆN TỬ • ELIB.HTVTC.EDU.VN</text>

  <!-- Doc Type & Level Badge -->
  <rect x="44" y="114" width="332" height="28" rx="14" fill="#FFFFFF" fill-opacity="0.13" stroke="#FFFFFF" stroke-opacity="0.28"/>
  <text x="58" y="132" font-family="'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif" font-size="11" font-weight="700" fill="#FFFFFF" fill-opacity="0.94" letter-spacing="0.7">${badgeText}</text>

  <!-- Accent Bar -->
  <rect x="44" y="160" width="52" height="4" rx="2" fill="${palette.accentBar}"/>

  <!-- Title -->
  ${titleSvg}

  <!-- Subject Code Pill -->
  ${codePill}

  <!-- Industry Motif -->
  ${renderMotif(palette.iconKey)}

  <!-- Bottom Program Footer -->
  <rect x="24" y="514" width="396" height="86" fill="${palette.footerBg}" fill-opacity="0.58"/>
  <line x1="44" y1="514" x2="396" y2="514" stroke="#FFFFFF" stroke-opacity="0.24"/>
  <text x="44" y="544" font-family="'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif" font-size="10" font-weight="700" fill="#FFFFFF" fill-opacity="0.76" letter-spacing="0.8">${palette.footerLabel}</text>
  <text x="44" y="568" font-family="'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif" font-size="14" font-weight="700" fill="#FFFFFF">${programText}</text>
  <rect x="336" y="538" width="56" height="30" rx="6" fill="#FFFFFF" fill-opacity="0.14"/>
  <text x="364" y="558" text-anchor="middle" font-family="'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif" font-size="13" font-weight="800" fill="#F5C400">${yearText}</text>
</svg>`;
}
