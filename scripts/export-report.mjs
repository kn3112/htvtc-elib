#!/usr/bin/env node
/**
 * Export accreditation usage report from HTVTC ELIB Admin API.
 * Usage:
 *   node scripts/export-report.mjs [--from YYYY-MM-DD] [--to YYYY-MM-DD] [--format md|csv] [--out <file>]
 */
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { adminJson, adminRequest } from "./lib/api-client.mjs";

function parseArgs(argv) {
  const args = { from: "", to: "", format: "md", out: "" };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--from") args.from = argv[++i];
    else if (argv[i] === "--to") args.to = argv[++i];
    else if (argv[i] === "--format") args.format = (argv[++i] || "md").toLowerCase();
    else if (argv[i] === "--out") args.out = argv[++i];
  }
  return args;
}

function renderMarkdownReport(data) {
  const range =
    data.period?.from || data.period?.to
      ? `${data.period.from || "Đầu kỳ"} → ${data.period.to || "Hiện tại"}`
      : "Toàn bộ thời gian";

  const progRows = (data.by_program || [])
    .map((p, i) => `| ${i + 1} | ${p.code} | ${p.name} | ${p.views} |`)
    .join("\n");

  const docRows = (data.top_documents || [])
    .map((d, i) => `| ${i + 1} | ${d.code || "—"} | ${d.title} | ${d.program_name} | ${d.views} |`)
    .join("\n");

  return `# Báo cáo Minh chứng Sử dụng Thư viện Điện tử HTVTC

- **Đơn vị:** Trường Cao đẳng Công nghệ Hà Tĩnh (HTVTC)
- **Hệ thống:** https://elib.htvtc.edu.vn
- **Kỳ báo cáo:** ${range}
- **Ngày xuất:** ${new Date().toISOString().slice(0, 10)}

## 1. Tổng hợp lượt sử dụng

| Chỉ tiêu | Số liệu |
| :--- | ---: |
| Tổng lượt đăng nhập sinh viên | ${data.total_logins} |
| Tổng lượt đọc toàn văn PDF | ${data.total_views} |
| Số sinh viên duy nhất truy cập | ${data.unique_students} |

## 2. Lượt đọc theo Ngành / Nghề đào tạo

| STT | Mã ngành | Ngành / Nghề | Lượt đọc |
| ---: | :--- | :--- | ---: |
${progRows || "| — | — | Chưa có dữ liệu | 0 |"}

## 3. Tài liệu được đọc nhiều nhất

| STT | Mã môn | Tên giáo trình / tài liệu | Ngành / Nghề | Lượt đọc |
| ---: | :--- | :--- | :--- | ---: |
${docRows || "| — | — | Chưa có dữ liệu | — | 0 |"}
`;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const qs = new URLSearchParams();
  if (args.from) qs.set("from", args.from);
  if (args.to) qs.set("to", args.to);

  let output;
  if (args.format === "csv") {
    qs.set("format", "csv");
    const res = await adminRequest(`/api/admin/reports/usage?${qs.toString()}`);
    output = Buffer.from(await res.arrayBuffer());
  } else {
    qs.set("format", "json");
    const data = await adminJson(`/api/admin/reports/usage?${qs.toString()}`);
    output = renderMarkdownReport(data);
  }

  if (args.out) {
    writeFileSync(args.out, output);
    console.log(`Đã xuất báo cáo tới ${args.out}`);
  } else {
    process.stdout.write(output);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  });
}
