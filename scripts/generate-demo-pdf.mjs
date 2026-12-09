#!/usr/bin/env node
/**
 * Deterministically generates a compact, valid PDF 1.4 sample document
 * for HTVTC ELIB demo records (is_demo = 1).
 * Output: public/demo/sample-giao-trinh.pdf
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

function escapePdfText(str) {
  return str.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function buildSamplePdf() {
  const lines = [
    "TRUONG CAO DANG CONG NGHE HA TINH (HTVTC)",
    "THU VIEN DIEN TU - ELIB.HTVTC.EDU.VN",
    "------------------------------------------------------------",
    "TAI LIEU MAU KIEM THU HE THONG (DEMO PDF)",
    "",
    "Day la ban xem thu dung cho cac giao trinh mau (is_demo = 1)",
    "phuc vu kiem thu luong dang nhap sinh vien va trinh doc PDF.",
    "",
    "Khi nha truong dua file PDF giao trinh that vao thu muc",
    "Google Drive 'HTVTC ELIB' va dong bo (npm run sync:drive),",
    "trinh doc se nhung truc tiep giao trinh that tu Google Drive.",
    "",
    "Thong tin tai khoan kiem thu (kiem dinh):",
    "  - Ma sinh vien: HTVTC2026",
    "  - Ma PIN mac dinh: 123456",
    "",
    "Dia chi truy cap chinh thuc: https://elib.htvtc.edu.vn",
    "Cam on Quy thay co va cac ban sinh vien da su dung HTVTC ELIB.",
  ];

  const contentParts = [
    "BT",
    "/F2 15 Tf",
    "56 760 Td",
    `(${escapePdfText(lines[0])}) Tj`,
    "0 -22 Td",
    "/F1 11 Tf",
    `(${escapePdfText(lines[1])}) Tj`,
    "0 -24 Td",
  ];

  for (let i = 2; i < lines.length; i++) {
    const line = lines[i];
    if (i === 3) {
      contentParts.push("/F2 13 Tf");
      contentParts.push(`(${escapePdfText(line)}) Tj`);
      contentParts.push("/F1 11 Tf");
    } else {
      contentParts.push(`(${escapePdfText(line)}) Tj`);
    }
    contentParts.push("0 -20 Td");
  }
  contentParts.push("ET");
  const stream = contentParts.join("\n");

  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
    `6 0 obj\n<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}\nendstream\nendobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return pdf;
}

const outPath = resolve(process.cwd(), "public/demo/sample-giao-trinh.pdf");
mkdirSync(dirname(outPath), { recursive: true });
const pdfContent = buildSamplePdf();
writeFileSync(outPath, pdfContent, "utf8");
console.log(`Generated ${outPath} (${Buffer.byteLength(pdfContent, "utf8")} bytes)`);
