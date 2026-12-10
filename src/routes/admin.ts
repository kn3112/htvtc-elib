import { Hono } from "hono";
import { hashPin, isValidPinHash } from "../lib/crypto";
import {
  buildDocumentSearchText,
  defaultPinFromDob,
  isValidPin,
  normalizeStudentCode,
  parseDobToIso,
  slugify,
} from "../lib/text";
import {
  ALLOWED_DOC_TYPES,
  ALLOWED_ICON_KEYS,
  ALLOWED_LEVELS,
  type DocTypeCode,
  type IconKey,
  type LevelCode,
} from "../lib/types";
import { requireAdmin } from "../middleware/admin";
import type { AppContextEnv } from "../middleware/auth";

const MAX_COVER_BYTES = 200 * 1024; // 200 KB
const ALLOWED_COVER_MIMES = new Set([
  "image/svg+xml",
  "image/webp",
  "image/png",
  "image/jpeg",
]);
const MAX_IMPORT_BATCH = 200;
const MAX_PLAINTEXT_PIN_BATCH = 25;

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function csvCell(value: string | number | null | undefined): string {
  const s = String(value ?? "");
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export const adminRoutes = new Hono<AppContextEnv>();

adminRoutes.use("/api/admin/*", requireAdmin);

// ==================== PROGRAMS ====================

adminRoutes.get("/api/admin/programs", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT p.*, COUNT(DISTINCT dp.document_id) AS document_count
     FROM programs p
     LEFT JOIN document_programs dp ON dp.program_id = p.id
     GROUP BY p.id
     ORDER BY p.sort_order ASC, p.name ASC`
  ).all();
  return c.json({ items: results });
});

adminRoutes.post("/api/admin/programs", async (c) => {
  const body = await c.req.json<{
    code?: string;
    slug?: string;
    name?: string;
    faculty?: string | null;
    color_hex?: string;
    icon_key?: IconKey;
    sort_order?: number;
    is_active?: number;
  }>();

  const name = String(body.name ?? "").trim();
  const code = String(body.code ?? "").trim();
  if (!name || !code) {
    return c.json({ error: "Thiếu tên ngành/nghề hoặc mã ngành." }, 400);
  }

  const slug = body.slug?.trim() || slugify(name);
  const colorHex = /^#[0-9a-fA-F]{6}$/.test(body.color_hex ?? "")
    ? body.color_hex!
    : "#272996";
  const iconKey: IconKey =
    body.icon_key && ALLOWED_ICON_KEYS.has(body.icon_key)
      ? body.icon_key
      : "general";
  const sortOrder = Number.isFinite(body.sort_order) ? Number(body.sort_order) : 99;
  const isActive = body.is_active === 0 ? 0 : 1;

  const res = await c.env.DB.prepare(
    `INSERT INTO programs (code, slug, name, faculty, color_hex, icon_key, sort_order, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(code, slug, name, body.faculty ?? null, colorHex, iconKey, sortOrder, isActive)
    .run();

  const created = await c.env.DB.prepare("SELECT * FROM programs WHERE id = ?")
    .bind(res.meta.last_row_id)
    .first();

  return c.json({ program: created }, 201);
});

adminRoutes.put("/api/admin/programs/:id", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: "ID ngành không hợp lệ." }, 400);
  }
  const existing = await c.env.DB.prepare("SELECT * FROM programs WHERE id = ?")
    .bind(id)
    .first<Record<string, unknown>>();
  if (!existing) {
    return c.json({ error: "Không tìm thấy ngành/nghề." }, 404);
  }

  const body = await c.req.json<Record<string, unknown>>();
  const name = typeof body.name === "string" && body.name.trim() ? body.name.trim() : String(existing.name);
  const code = typeof body.code === "string" && body.code.trim() ? body.code.trim() : String(existing.code);
  const slug = typeof body.slug === "string" && body.slug.trim() ? body.slug.trim() : String(existing.slug);
  const faculty = body.faculty !== undefined ? (body.faculty as string | null) : (existing.faculty as string | null);
  const colorHex =
    typeof body.color_hex === "string" && /^#[0-9a-fA-F]{6}$/.test(body.color_hex)
      ? body.color_hex
      : String(existing.color_hex);
  const iconKey =
    typeof body.icon_key === "string" && ALLOWED_ICON_KEYS.has(body.icon_key as IconKey)
      ? body.icon_key
      : String(existing.icon_key);
  const sortOrder =
    typeof body.sort_order === "number" ? body.sort_order : Number(existing.sort_order);
  const isActive =
    typeof body.is_active === "number" ? (body.is_active ? 1 : 0) : Number(existing.is_active);

  await c.env.DB.prepare(
    `UPDATE programs
     SET code = ?, slug = ?, name = ?, faculty = ?, color_hex = ?, icon_key = ?, sort_order = ?, is_active = ?
     WHERE id = ?`
  )
    .bind(code, slug, name, faculty, colorHex, iconKey, sortOrder, isActive, id)
    .run();

  const updated = await c.env.DB.prepare("SELECT * FROM programs WHERE id = ?")
    .bind(id)
    .first();
  return c.json({ program: updated });
});

adminRoutes.delete("/api/admin/programs/:id", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: "ID ngành không hợp lệ." }, 400);
  }
  const usage = await c.env.DB.prepare(
    "SELECT COUNT(*) AS c FROM documents WHERE program_id = ?"
  )
    .bind(id)
    .first<{ c: number }>();
  if (Number(usage?.c ?? 0) > 0) {
    return c.json(
      { error: "Không thể xóa ngành đang có tài liệu. Hãy chuyển tài liệu hoặc đặt is_active = 0." },
      409
    );
  }
  const res = await c.env.DB.prepare("DELETE FROM programs WHERE id = ?").bind(id).run();
  return c.json({ deleted: res.meta.changes ?? 0 });
});

// ==================== DOCUMENTS ====================

adminRoutes.get("/api/admin/documents", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT d.id, d.slug, d.code, d.title, d.program_id,
            p.name AS program_name, p.slug AS program_slug,
            p.color_hex AS program_color, p.icon_key AS program_icon,
            p.faculty AS program_faculty,
            d.subject_name, d.level, d.doc_type, d.authors,
            d.publish_year, d.pages, d.description, d.drive_file_id,
            d.is_demo, d.cover_version, d.view_count, d.is_published,
            (d.cover_data IS NOT NULL) AS has_custom_cover,
            GROUP_CONCAT(dp.program_id) AS linked_program_ids,
            d.created_at, d.updated_at
     FROM documents d
     JOIN programs p ON p.id = d.program_id
     LEFT JOIN document_programs dp ON dp.document_id = d.id
     GROUP BY d.id
     ORDER BY d.id ASC`
  ).all<Record<string, unknown>>();

  const items = results.map((r) => {
    const rawIds = String(r.linked_program_ids ?? "")
      .split(",")
      .map((s) => Number(s))
      .filter((n) => Number.isInteger(n) && n > 0);
    const programIds = Array.from(new Set([Number(r.program_id), ...rawIds]));
    const { linked_program_ids: _ignored, ...rest } = r;
    return {
      ...rest,
      program_ids: programIds,
      has_custom_cover: Boolean(r.has_custom_cover),
      cover_url: `/covers/${encodeURIComponent(String(r.slug))}?v=${r.cover_version}`,
    };
  });

  return c.json({ items });
});

adminRoutes.post("/api/admin/documents", async (c) => {
  const body = await c.req.json<{
    slug?: string;
    code?: string | null;
    title?: string;
    program_id?: number;
    program_ids?: number[];
    subject_name?: string | null;
    level?: LevelCode;
    doc_type?: DocTypeCode;
    authors?: string | null;
    publish_year?: number | null;
    pages?: number | null;
    description?: string | null;
    drive_file_id?: string | null;
    is_demo?: number;
    is_published?: number;
  }>();

  const title = String(body.title ?? "").trim();
  const programId = Number(body.program_id);
  const level = (body.level ?? "dung_chung") as LevelCode;
  const docType = (body.doc_type ?? "tai_lieu_dao_tao") as DocTypeCode;
  const isDemo = body.is_demo === 1 ? 1 : 0;
  const isPublished = body.is_published === 0 ? 0 : 1;
  const driveFileId = body.drive_file_id?.trim() || null;

  if (!title || !Number.isInteger(programId) || programId <= 0) {
    return c.json({ error: "Thiếu tiêu đề hoặc program_id hợp lệ." }, 400);
  }
  if (!ALLOWED_LEVELS.has(level) || !ALLOWED_DOC_TYPES.has(docType)) {
    return c.json({ error: "Giá trị level hoặc doc_type không hợp lệ." }, 400);
  }
  if (isDemo === 0 && !driveFileId) {
    return c.json(
      { error: "Tài liệu thật (is_demo = 0) bắt buộc phải có drive_file_id." },
      400
    );
  }

  const requestedProgramIds = Array.from(
    new Set([
      programId,
      ...(Array.isArray(body.program_ids)
        ? body.program_ids.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0)
        : []),
    ])
  );

  const placeholders = requestedProgramIds.map(() => "?").join(", ");
  const { results: linkedProgs } = await c.env.DB.prepare(
    `SELECT id, name, faculty FROM programs WHERE id IN (${placeholders})`
  )
    .bind(...requestedProgramIds)
    .all<{ id: number; name: string; faculty: string | null }>();

  const primaryProg = linkedProgs.find((p) => p.id === programId);
  if (!primaryProg) {
    return c.json({ error: "Không tìm thấy ngành/nghề tương ứng." }, 400);
  }

  let baseSlug = body.slug?.trim() ? slugify(body.slug) : slugify(title);
  if (!baseSlug) baseSlug = `tai-lieu-${Date.now()}`;
  let slug = baseSlug;
  let suffix = 2;
  while (
    await c.env.DB.prepare("SELECT id FROM documents WHERE slug = ?").bind(slug).first()
  ) {
    slug = `${baseSlug}-${suffix++}`;
  }

  const searchText = buildDocumentSearchText([
    body.code,
    title,
    body.subject_name,
    ...linkedProgs.map((p) => p.name),
    ...linkedProgs.map((p) => p.faculty),
    body.authors,
  ]);
  const nowIso = new Date().toISOString();

  const res = await c.env.DB.prepare(
    `INSERT INTO documents (
      slug, code, title, program_id, subject_name, level, doc_type, authors,
      publish_year, pages, description, search_text, drive_file_id, is_demo,
      cover_version, view_count, is_published, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?, ?)`
  )
    .bind(
      slug,
      body.code?.trim() || null,
      title,
      programId,
      body.subject_name?.trim() || null,
      level,
      docType,
      body.authors?.trim() || null,
      body.publish_year ?? null,
      body.pages ?? null,
      body.description?.trim() || null,
      searchText,
      driveFileId,
      isDemo,
      isPublished,
      nowIso,
      nowIso
    )
    .run();

  const docId = Number(res.meta.last_row_id);
  const linkStmts = linkedProgs.map((p) =>
    c.env.DB.prepare(
      "INSERT OR IGNORE INTO document_programs (document_id, program_id) VALUES (?, ?)"
    ).bind(docId, p.id)
  );
  if (linkStmts.length > 0) {
    await c.env.DB.batch(linkStmts);
  }

  const created = await c.env.DB.prepare(
    `SELECT d.id, d.slug, d.code, d.title, d.program_id, d.subject_name, d.level, d.doc_type,
            d.authors, d.publish_year, d.pages, d.description, d.drive_file_id, d.is_demo,
            d.cover_version, d.view_count, d.is_published, d.created_at, d.updated_at
     FROM documents d WHERE d.id = ?`
  )
    .bind(docId)
    .first<Record<string, unknown>>();

  return c.json(
    {
      document: created
        ? { ...created, program_ids: linkedProgs.map((p) => p.id) }
        : null,
    },
    201
  );
});

adminRoutes.put("/api/admin/documents/:id", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: "ID tài liệu không hợp lệ." }, 400);
  }
  const existing = await c.env.DB.prepare("SELECT * FROM documents WHERE id = ?")
    .bind(id)
    .first<Record<string, unknown>>();
  if (!existing) {
    return c.json({ error: "Không tìm thấy tài liệu." }, 404);
  }

  const body = await c.req.json<Record<string, unknown>>();
  const title =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim()
      : String(existing.title);
  const code =
    body.code !== undefined ? (body.code as string | null) : (existing.code as string | null);
  const programId =
    typeof body.program_id === "number" ? body.program_id : Number(existing.program_id);
  const subjectName =
    body.subject_name !== undefined
      ? (body.subject_name as string | null)
      : (existing.subject_name as string | null);
  const level =
    typeof body.level === "string" && ALLOWED_LEVELS.has(body.level as LevelCode)
      ? body.level
      : String(existing.level);
  const docType =
    typeof body.doc_type === "string" && ALLOWED_DOC_TYPES.has(body.doc_type as DocTypeCode)
      ? body.doc_type
      : String(existing.doc_type);
  const authors =
    body.authors !== undefined
      ? (body.authors as string | null)
      : (existing.authors as string | null);
  const publishYear =
    body.publish_year !== undefined
      ? (body.publish_year as number | null)
      : (existing.publish_year as number | null);
  const pages =
    body.pages !== undefined
      ? (body.pages as number | null)
      : (existing.pages as number | null);
  const description =
    body.description !== undefined
      ? (body.description as string | null)
      : (existing.description as string | null);
  const driveFileId =
    body.drive_file_id !== undefined
      ? (body.drive_file_id as string | null)
      : (existing.drive_file_id as string | null);
  const isDemo =
    typeof body.is_demo === "number" ? (body.is_demo ? 1 : 0) : Number(existing.is_demo);
  const isPublished =
    typeof body.is_published === "number"
      ? body.is_published
        ? 1
        : 0
      : Number(existing.is_published);

  if (isDemo === 0 && !driveFileId) {
    return c.json(
      { error: "Tài liệu thật (is_demo = 0) bắt buộc phải có drive_file_id." },
      400
    );
  }

  let requestedProgramIds: number[];
  if (Array.isArray(body.program_ids)) {
    requestedProgramIds = Array.from(
      new Set([
        programId,
        ...body.program_ids.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0),
      ])
    );
  } else {
    const { results: currentLinks } = await c.env.DB.prepare(
      "SELECT program_id FROM document_programs WHERE document_id = ?"
    )
      .bind(id)
      .all<{ program_id: number }>();
    requestedProgramIds = Array.from(
      new Set([programId, ...currentLinks.map((r) => Number(r.program_id))])
    );
  }

  const placeholders = requestedProgramIds.map(() => "?").join(", ");
  const { results: linkedProgs } = await c.env.DB.prepare(
    `SELECT id, name, faculty FROM programs WHERE id IN (${placeholders})`
  )
    .bind(...requestedProgramIds)
    .all<{ id: number; name: string; faculty: string | null }>();

  const primaryProg = linkedProgs.find((p) => p.id === programId);
  if (!primaryProg) {
    return c.json({ error: "Không tìm thấy ngành/nghề." }, 400);
  }

  const searchText = buildDocumentSearchText([
    code,
    title,
    subjectName,
    ...linkedProgs.map((p) => p.name),
    ...linkedProgs.map((p) => p.faculty),
    authors,
  ]);
  const nowIso = new Date().toISOString();

  await c.env.DB.prepare(
    `UPDATE documents
     SET code = ?, title = ?, program_id = ?, subject_name = ?, level = ?, doc_type = ?,
         authors = ?, publish_year = ?, pages = ?, description = ?, search_text = ?,
         drive_file_id = ?, is_demo = ?, is_published = ?, updated_at = ?
     WHERE id = ?`
  )
    .bind(
      code,
      title,
      programId,
      subjectName,
      level,
      docType,
      authors,
      publishYear,
      pages,
      description,
      searchText,
      driveFileId,
      isDemo,
      isPublished,
      nowIso,
      id
    )
    .run();

  if (Array.isArray(body.program_ids)) {
    await c.env.DB.prepare("DELETE FROM document_programs WHERE document_id = ?")
      .bind(id)
      .run();
  }
  const linkStmts = linkedProgs.map((p) =>
    c.env.DB.prepare(
      "INSERT OR IGNORE INTO document_programs (document_id, program_id) VALUES (?, ?)"
    ).bind(id, p.id)
  );
  if (linkStmts.length > 0) {
    await c.env.DB.batch(linkStmts);
  }

  const updated = await c.env.DB.prepare(
    `SELECT id, slug, code, title, program_id, subject_name, level, doc_type,
            authors, publish_year, pages, description, drive_file_id, is_demo,
            cover_version, view_count, is_published, created_at, updated_at
     FROM documents WHERE id = ?`
  )
    .bind(id)
    .first<Record<string, unknown>>();

  return c.json({
    document: updated
      ? { ...updated, program_ids: linkedProgs.map((p) => p.id) }
      : null,
  });
});

adminRoutes.delete("/api/admin/documents", async (c) => {
  if (c.req.query("demo") !== "true") {
    return c.json(
      { error: "Chỉ hỗ trợ xóa hàng loạt với tham số ?demo=true." },
      400
    );
  }
  const res = await c.env.DB.prepare("DELETE FROM documents WHERE is_demo = 1").run();
  return c.json({ deleted: res.meta.changes ?? 0 });
});

adminRoutes.delete("/api/admin/documents/:id", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: "ID tài liệu không hợp lệ." }, 400);
  }
  const res = await c.env.DB.prepare("DELETE FROM documents WHERE id = ?").bind(id).run();
  return c.json({ deleted: res.meta.changes ?? 0 });
});

// ==================== COVER UPLOAD ====================

adminRoutes.put("/api/admin/documents/:id/cover", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return c.json({ error: "ID tài liệu không hợp lệ." }, 400);
  }

  const doc = await c.env.DB.prepare(
    "SELECT id, slug, cover_version FROM documents WHERE id = ?"
  )
    .bind(id)
    .first<{ id: number; slug: string; cover_version: number }>();
  if (!doc) {
    return c.json({ error: "Không tìm thấy tài liệu." }, 404);
  }

  const rawContentType = (c.req.header("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
  let mime: string;
  let storedData: string;
  let byteLength: number;

  if (rawContentType === "application/json") {
    const body = await c.req.json<{ mime?: string; data?: string }>();
    mime = String(body.mime ?? "").trim().toLowerCase();
    if (!ALLOWED_COVER_MIMES.has(mime)) {
      return c.json(
        { error: "Định dạng ảnh bìa không hợp lệ. Chỉ chấp nhận SVG, WebP, PNG, JPEG." },
        400
      );
    }
    const rawData = String(body.data ?? "");
    if (!rawData) {
      return c.json({ error: "Thiếu dữ liệu ảnh bìa." }, 400);
    }
    if (mime === "image/svg+xml") {
      byteLength = new TextEncoder().encode(rawData).byteLength;
      storedData = rawData;
    } else {
      // Base64 size estimation
      byteLength = Math.floor((rawData.length * 3) / 4);
      storedData = rawData;
    }
  } else {
    mime = rawContentType;
    if (!ALLOWED_COVER_MIMES.has(mime)) {
      return c.json(
        { error: "Định dạng ảnh bìa không hợp lệ. Chỉ chấp nhận SVG, WebP, PNG, JPEG." },
        400
      );
    }
    const buf = new Uint8Array(await c.req.arrayBuffer());
    byteLength = buf.byteLength;
    if (byteLength === 0) {
      return c.json({ error: "Dữ liệu ảnh bìa rỗng." }, 400);
    }
    storedData =
      mime === "image/svg+xml"
        ? new TextDecoder().decode(buf)
        : toBase64(buf);
  }

  if (byteLength > MAX_COVER_BYTES) {
    return c.json(
      { error: `Ảnh bìa vượt quá giới hạn ${MAX_COVER_BYTES / 1024} KB.` },
      413
    );
  }

  if (mime === "image/svg+xml" && !storedData.includes("<svg")) {
    return c.json({ error: "Nội dung SVG không hợp lệ." }, 400);
  }

  const nextVersion = Number(doc.cover_version ?? 1) + 1;
  const nowIso = new Date().toISOString();

  await c.env.DB.prepare(
    `UPDATE documents
     SET cover_mime = ?, cover_data = ?, cover_version = ?, updated_at = ?
     WHERE id = ?`
  )
    .bind(mime, storedData, nextVersion, nowIso, id)
    .run();

  return c.json({
    ok: true,
    document_id: id,
    cover_mime: mime,
    cover_version: nextVersion,
    cover_url: `/covers/${encodeURIComponent(doc.slug)}?v=${nextVersion}`,
  });
});

// ==================== STUDENTS ====================

adminRoutes.get("/api/admin/students", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT student_code, full_name, dob, class_name, failed_attempts,
            locked_until, is_active, last_login_at, created_at, updated_at
     FROM students
     ORDER BY student_code ASC`
  ).all();
  return c.json({ items: results });
});

adminRoutes.post("/api/admin/students/import", async (c) => {
  const body = await c.req.json<{
    students?: Array<{
      student_code?: string;
      full_name?: string;
      dob?: string;
      class_name?: string;
      pin?: string;
      pin_hash?: string;
    }>;
    overwrite_pin?: boolean;
  }>();

  const rows = Array.isArray(body.students) ? body.students : [];
  if (rows.length === 0) {
    return c.json({ error: "Danh sách sinh viên trống." }, 400);
  }
  if (rows.length > MAX_IMPORT_BATCH) {
    return c.json(
      { error: `Tối đa ${MAX_IMPORT_BATCH} sinh viên mỗi lần import.` },
      400
    );
  }

  // Count rows needing server-side PBKDF2 hashing (CPU guard for Workers Free 10ms)
  const plaintextCount = rows.filter((r) => !r.pin_hash).length;
  if (plaintextCount > MAX_PLAINTEXT_PIN_BATCH) {
    return c.json(
      {
        error: `Tối đa ${MAX_PLAINTEXT_PIN_BATCH} sinh viên dùng PIN plaintext mỗi request để đảm bảo giới hạn CPU Workers Free. Hãy băm PBKDF2 cục bộ (truyền pin_hash) cho batch lớn.`,
      },
      400
    );
  }

  const overwritePin = body.overwrite_pin === true;
  const nowIso = new Date().toISOString();
  const statements: D1PreparedStatement[] = [];
  const errors: Array<{ index: number; student_code: string; reason: string }> = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    const studentCode = normalizeStudentCode(String(row.student_code ?? ""));
    const fullName = String(row.full_name ?? "").trim();
    const className = String(row.class_name ?? "").trim();
    const isoDob = parseDobToIso(String(row.dob ?? ""));

    if (!studentCode || !fullName || !className || !isoDob) {
      errors.push({
        index: i,
        student_code: studentCode || `#${i + 1}`,
        reason: "Thiếu thông tin bắt buộc hoặc ngày sinh không hợp lệ.",
      });
      continue;
    }

    let pinHash: string;
    if (row.pin_hash) {
      if (!isValidPinHash(row.pin_hash)) {
        errors.push({
          index: i,
          student_code: studentCode,
          reason: "Định dạng pin_hash không hợp lệ.",
        });
        continue;
      }
      pinHash = row.pin_hash;
    } else {
      const rawPin = row.pin?.trim() || defaultPinFromDob(isoDob);
      if (!isValidPin(rawPin)) {
        errors.push({
          index: i,
          student_code: studentCode,
          reason: "Mã PIN phải gồm 4–6 chữ số.",
        });
        continue;
      }
      pinHash = await hashPin(rawPin);
    }

    const sql = overwritePin
      ? `INSERT INTO students (student_code, full_name, dob, class_name, pin_hash, failed_attempts, locked_until, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, NULL, 1, ?, ?)
         ON CONFLICT(student_code) DO UPDATE SET
           full_name = excluded.full_name,
           dob = excluded.dob,
           class_name = excluded.class_name,
           pin_hash = excluded.pin_hash,
           failed_attempts = 0,
           locked_until = NULL,
           is_active = 1,
           updated_at = excluded.updated_at`
      : `INSERT INTO students (student_code, full_name, dob, class_name, pin_hash, failed_attempts, locked_until, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, NULL, 1, ?, ?)
         ON CONFLICT(student_code) DO UPDATE SET
           full_name = excluded.full_name,
           dob = excluded.dob,
           class_name = excluded.class_name,
           is_active = 1,
           updated_at = excluded.updated_at`;

    statements.push(
      c.env.DB.prepare(sql).bind(
        studentCode,
        fullName,
        isoDob,
        className,
        pinHash,
        nowIso,
        nowIso
      )
    );
  }

  if (statements.length > 0) {
    await c.env.DB.batch(statements);
  }

  return c.json({
    ok: true,
    processed: statements.length,
    errors,
  });
});

adminRoutes.post("/api/admin/students/:code/reset-pin", async (c) => {
  const code = normalizeStudentCode(c.req.param("code"));
  const body = await c.req.json<{ pin?: string; pin_hash?: string }>();

  let pinHash: string;
  if (body.pin_hash) {
    if (!isValidPinHash(body.pin_hash)) {
      return c.json({ error: "Định dạng pin_hash không hợp lệ." }, 400);
    }
    pinHash = body.pin_hash;
  } else {
    const pin = String(body.pin ?? "").trim();
    if (!isValidPin(pin)) {
      return c.json({ error: "Mã PIN phải gồm 4–6 chữ số." }, 400);
    }
    pinHash = await hashPin(pin);
  }

  const nowIso = new Date().toISOString();
  const res = await c.env.DB.prepare(
    `UPDATE students
     SET pin_hash = ?, failed_attempts = 0, locked_until = NULL, updated_at = ?
     WHERE student_code = ?`
  )
    .bind(pinHash, nowIso, code)
    .run();

  if ((res.meta.changes ?? 0) === 0) {
    return c.json({ error: "Không tìm thấy sinh viên." }, 404);
  }

  return c.json({ ok: true, student_code: code });
});

// ==================== USAGE REPORTS ====================

adminRoutes.get("/api/admin/reports/usage", async (c) => {
  const fromRaw = c.req.query("from")?.trim() ?? "";
  const toRaw = c.req.query("to")?.trim() ?? "";
  const format = (c.req.query("format") ?? "json").toLowerCase();

  const where: string[] = [];
  const params: string[] = [];

  if (/^\d{4}-\d{2}-\d{2}$/.test(fromRaw)) {
    where.push("l.created_at >= ?");
    params.push(`${fromRaw}T00:00:00.000Z`);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(toRaw)) {
    where.push("l.created_at <= ?");
    params.push(`${toRaw}T23:59:59.999Z`);
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const viewWhereSql = where.length
    ? `WHERE l.event_type = 'view_pdf' AND ${where.join(" AND ")}`
    : `WHERE l.event_type = 'view_pdf'`;

  const [totals, byProgram, topDocs] = await Promise.all([
    c.env.DB.prepare(
      `SELECT
         SUM(CASE WHEN l.event_type = 'login' THEN 1 ELSE 0 END) AS total_logins,
         SUM(CASE WHEN l.event_type = 'view_pdf' THEN 1 ELSE 0 END) AS total_views,
         COUNT(DISTINCT l.student_code) AS unique_students
       FROM access_logs l
       ${whereSql}`
    )
      .bind(...params)
      .first<{
        total_logins: number | null;
        total_views: number | null;
        unique_students: number | null;
      }>(),
    c.env.DB.prepare(
      `SELECT p.id, p.code, p.name, COUNT(l.id) AS views
       FROM access_logs l
       JOIN documents d ON d.id = l.document_id
       JOIN programs p ON p.id = d.program_id
       ${viewWhereSql}
       GROUP BY p.id
       ORDER BY views DESC, p.name ASC`
    )
      .bind(...params)
      .all<{ id: number; code: string; name: string; views: number }>(),
    c.env.DB.prepare(
      `SELECT d.id, d.slug, d.code, d.title, p.name AS program_name, COUNT(l.id) AS views
       FROM access_logs l
       JOIN documents d ON d.id = l.document_id
       JOIN programs p ON p.id = d.program_id
       ${viewWhereSql}
       GROUP BY d.id
       ORDER BY views DESC, d.title ASC
       LIMIT 50`
    )
      .bind(...params)
      .all<{
        id: number;
        slug: string;
        code: string | null;
        title: string;
        program_name: string;
        views: number;
      }>(),
  ]);

  const payload = {
    period: { from: fromRaw || null, to: toRaw || null },
    total_logins: Number(totals?.total_logins ?? 0),
    total_views: Number(totals?.total_views ?? 0),
    unique_students: Number(totals?.unique_students ?? 0),
    by_program: byProgram.results,
    top_documents: topDocs.results,
  };

  if (format === "csv") {
    const lines: string[] = [
      "ID,Ma mon,Ten giao trinh,Nganh nghe,Luot doc",
      ...payload.top_documents.map((d) =>
        [
          csvCell(d.id),
          csvCell(d.code ?? ""),
          csvCell(d.title),
          csvCell(d.program_name),
          csvCell(d.views),
        ].join(",")
      ),
    ];
    return new Response(`\uFEFF${lines.join("\r\n")}\r\n`, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="htvtc-elib-usage-report.csv"`,
      },
    });
  }

  return c.json(payload);
});
