#!/usr/bin/env node
/**
 * Sync PDF documents from Google Drive folder "HTVTC ELIB" into D1 via Admin API.
 * Usage:
 *   node scripts/sync-drive.mjs [--folder <id>] [--dry-run] [--unpublish-missing] [--share-public]
 */
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { adminJson, adminRequest, normalizeText } from "./lib/api-client.mjs";
import { buildCoverSvg } from "./generate-cover.mjs";

const DEFAULT_FOLDER_ID = "1lee191CKHuIp1DonwsFQOUWslufCP1g8";

const TAG_LEVEL = {
  CD: "cao_dang",
  TC: "trung_cap",
  SC: "so_cap",
  DC: "dung_chung",
};

const TAG_DOCTYPE = {
  TLDT: "tai_lieu_dao_tao",
  GT: "giao_trinh",
  CTDT: "chuong_trinh",
  BG: "bai_giang",
  TK: "tham_khao",
};

function stripOrderPrefix(seg) {
  return String(seg || "").replace(/^\d+\.\s*/, "").trim();
}

/**
 * Pure parser for Drive relative folder path + PDF filename.
 * Supports both legacy "<Nghề>/<Trình độ>" and new "<01. Khoa ...>/<Nghề>" trees.
 * Examples:
 *   parseDriveEntry("Điện công nghiệp", "[TC] Trang bị điện.pdf")
 *   parseDriveEntry("02. Khoa Điện/Điện công nghiệp", "DN-M10 - PLC cơ bản.pdf")
 */
export function parseDriveEntry(relativePath, fileName) {
  const segments = String(relativePath || "")
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean);

  const firstClean = stripOrderPrefix(segments[0] || "");
  const isFacultyTree = /^khoa\s+/i.test(normalizeText(firstClean));

  let programHint = firstClean || "Môn học chung";
  let extraSegments = segments.slice(1);
  if (isFacultyTree && segments.length >= 2) {
    programHint = stripOrderPrefix(segments[1]);
    extraSegments = segments.slice(2);
  }

  let level = isFacultyTree ? "dung_chung" : "cao_dang";
  let docType = isFacultyTree ? "tai_lieu_dao_tao" : "giao_trinh";

  // Infer level from subfolder names if present
  for (const seg of extraSegments) {
    const norm = normalizeText(seg);
    if (norm.includes("trung cap")) level = "trung_cap";
    else if (norm.includes("so cap")) level = "so_cap";
    else if (norm.includes("dung chung")) level = "dung_chung";
    else if (norm.includes("cao dang")) level = "cao_dang";
  }

  let stem = String(fileName || "").replace(/\.pdf$/i, "").trim();

  // Extract leading [TAG] prefixes
  const tagRegex = /^\[([A-Za-z0-9_-]+)\]\s*/;
  let match;
  while ((match = tagRegex.exec(stem))) {
    const tag = match[1].toUpperCase();
    if (TAG_LEVEL[tag]) level = TAG_LEVEL[tag];
    if (TAG_DOCTYPE[tag]) docType = TAG_DOCTYPE[tag];
    stem = stem.slice(match[0].length).trim();
  }

  // Extract optional leading subject/module code (e.g. "MĐ12 - Title", "DN-M10 - Title", "CS-ATD: Title")
  let code = null;
  const codeMatch = /^((?:MĐ|MD|MH)[0-9]{1,3}|[A-Z]{2,3}-[A-Z0-9]{2,4})\s*[-:_]\s*(.+)$/i.exec(stem);
  if (codeMatch) {
    code = codeMatch[1].toUpperCase();
    stem = codeMatch[2].trim();
  }

  return {
    programHint,
    level,
    docType,
    code,
    title: stem || fileName,
  };
}

function runGdriveJson(args) {
  const out = execFileSync("gdrive", [...args, "--json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return JSON.parse(out);
}

function listDrivePdfsRecursive(folderId, prefix = "") {
  const entries = runGdriveJson(["readonly", "ls", folderId]);
  const list = Array.isArray(entries) ? entries : entries.files || [];
  const pdfs = [];

  for (const item of list) {
    const mime = item.mimeType || item.mime_type || "";
    const name = item.name || "";
    const id = item.id || "";
    if (!id || !name) continue;

    if (mime === "application/vnd.google-apps.folder") {
      const nextPrefix = prefix ? `${prefix}/${name}` : name;
      pdfs.push(...listDrivePdfsRecursive(id, nextPrefix));
    } else if (mime === "application/pdf" || name.toLowerCase().endsWith(".pdf")) {
      pdfs.push({ id, name, relativePath: prefix });
    }
  }
  return pdfs;
}

function isFilePublicReadable(fileId) {
  try {
    const perms = runGdriveJson(["readonly", "permissions", fileId]);
    const list = Array.isArray(perms) ? perms : perms.permissions || [];
    return list.some(
      (p) => p.type === "anyone" && ["reader", "commenter", "writer"].includes(p.role)
    );
  } catch {
    return false;
  }
}

function matchProgram(programHint, programs) {
  const normHint = normalizeText(programHint);
  const exact = programs.find(
    (p) => normalizeText(p.name) === normHint || normalizeText(p.slug) === normHint
  );
  if (exact) return exact;
  const partial = programs.find(
    (p) =>
      normalizeText(p.name).includes(normHint) ||
      normHint.includes(normalizeText(p.name))
  );
  return partial || programs.find((p) => p.code === "COMMON") || programs[0];
}

function parseArgs(argv) {
  const args = {
    folder: DEFAULT_FOLDER_ID,
    dryRun: false,
    unpublishMissing: false,
    sharePublic: false,
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--folder") args.folder = argv[++i];
    else if (argv[i] === "--dry-run") args.dryRun = true;
    else if (argv[i] === "--unpublish-missing") args.unpublishMissing = true;
    else if (argv[i] === "--share-public") args.sharePublic = true;
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  // Verify gdrive CLI is authenticated
  execFileSync("gdrive", ["auth", "status"], { stdio: "inherit" });

  const [{ items: programs }, { items: existingDocs }] = await Promise.all([
    adminJson("/api/admin/programs"),
    adminJson("/api/admin/documents"),
  ]);

  const byDriveId = new Map(
    existingDocs.filter((d) => d.drive_file_id).map((d) => [d.drive_file_id, d])
  );
  const placeholderByCode = new Map(
    existingDocs
      .filter((d) => !d.drive_file_id && d.code)
      .map((d) => [String(d.code).toUpperCase(), d])
  );

  const drivePdfs = listDrivePdfsRecursive(args.folder);
  console.log(`Tìm thấy ${drivePdfs.length} file PDF trong thư mục Drive ${args.folder}.`);

  const seenDriveIds = new Set();
  for (const file of drivePdfs) {
    seenDriveIds.add(file.id);
    if (byDriveId.has(file.id)) {
      console.log(`[SKIP] Đã tồn tại (giữ nguyên metadata thủ công): ${file.name}`);
      continue;
    }

    let isPublic = isFilePublicReadable(file.id);
    if (!isPublic && args.sharePublic && !args.dryRun) {
      execFileSync("gdrive", ["mutate", "share", file.id, "--type", "anyone", "--role", "reader"], {
        stdio: "inherit",
      });
      isPublic = true;
    }

    const parsed = parseDriveEntry(file.relativePath, file.name);
    const prog = matchProgram(parsed.programHint, programs);
    const isPublished = isPublic ? 1 : 0;

    if (!isPublic) {
      console.warn(
        `[WARN] File "${file.name}" (${file.id}) CHƯA mở quyền "Ai có link đều xem được" -> nhập trạng thái nháp (is_published = 0).`
      );
    }

    const matchedPlaceholder = parsed.code ? placeholderByCode.get(parsed.code) : null;
    if (matchedPlaceholder) {
      if (args.dryRun) {
        console.log(
          `[DRY-RUN] Sẽ gắn PDF vào môn có sẵn #${matchedPlaceholder.id} (${parsed.code} - "${matchedPlaceholder.title}") | published=${isPublished}`
        );
        continue;
      }
      await adminJson(`/api/admin/documents/${matchedPlaceholder.id}`, {
        method: "PUT",
        body: JSON.stringify({
          drive_file_id: file.id,
          is_demo: 0,
          is_published: isPublished,
        }),
      });
      placeholderByCode.delete(parsed.code);
      console.log(
        `[ATTACHED] #${matchedPlaceholder.id} (${parsed.code}) "${matchedPlaceholder.title}" <- ${file.name} (published=${isPublished})`
      );
      continue;
    }

    if (args.dryRun) {
      console.log(
        `[DRY-RUN] Sẽ thêm: "${parsed.title}" | Ngành: ${prog.name} | ${parsed.level} | ${parsed.docType} | published=${isPublished}`
      );
      continue;
    }

    const { document: created } = await adminJson("/api/admin/documents", {
      method: "POST",
      body: JSON.stringify({
        title: parsed.title,
        code: parsed.code,
        program_id: prog.id,
        level: parsed.level,
        doc_type: parsed.docType,
        drive_file_id: file.id,
        is_demo: 0,
        is_published: isPublished,
      }),
    });

    // Auto-generate SVG cover for the newly synced document
    const svg = buildCoverSvg({
      ...created,
      program_name: prog.name,
      program_color: prog.color_hex,
      program_icon: prog.icon_key,
    });
    await adminRequest(`/api/admin/documents/${created.id}/cover`, {
      method: "PUT",
      headers: { "Content-Type": "image/svg+xml" },
      body: svg,
    });
    console.log(`[ADDED] #${created.id} "${created.title}" (published=${isPublished}) + SVG cover`);
  }

  // Warn or unpublish missing Drive files
  for (const [driveId, doc] of byDriveId.entries()) {
    if (!seenDriveIds.has(driveId) && doc.is_published === 1) {
      if (args.unpublishMissing && !args.dryRun) {
        await adminJson(`/api/admin/documents/${doc.id}`, {
          method: "PUT",
          body: JSON.stringify({ is_published: 0 }),
        });
        console.warn(`[UNPUBLISHED] File không còn trên Drive: #${doc.id} "${doc.title}"`);
      } else {
        console.warn(
          `[WARN] Tài liệu #${doc.id} "${doc.title}" (${driveId}) không còn thấy trên Drive. Truyền --unpublish-missing để ẩn.`
        );
      }
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  });
}
