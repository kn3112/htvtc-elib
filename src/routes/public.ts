import { Hono } from "hono";
import { renderCoverSvg } from "../lib/cover";
import { normalizeSearchText } from "../lib/text";
import {
  ALLOWED_DOC_TYPES,
  ALLOWED_LEVELS,
  type DocTypeCode,
  type DocumentPublic,
  type IconKey,
  type LevelCode,
  type ProgramRow,
} from "../lib/types";
import type { AppContextEnv } from "../middleware/auth";

const SVG_CSP = "default-src 'none'; style-src 'unsafe-inline'; script-src 'none'; sandbox";

interface RawPublicDocRow {
  id: number;
  slug: string;
  code: string | null;
  title: string;
  program_id: number;
  program_name: string;
  program_slug: string;
  program_color: string;
  program_icon: IconKey;
  program_faculty?: string | null;
  subject_name: string | null;
  level: LevelCode;
  doc_type: DocTypeCode;
  authors: string | null;
  publish_year: number | null;
  pages: number | null;
  description: string | null;
  is_demo: number;
  cover_version: number;
  view_count: number;
  updated_at: string;
}

export function mapPublicDoc(row: RawPublicDocRow): DocumentPublic {
  return {
    id: row.id,
    slug: row.slug,
    code: row.code,
    title: row.title,
    program_id: row.program_id,
    program_name: row.program_name,
    program_slug: row.program_slug,
    program_color: row.program_color,
    program_icon: row.program_icon,
    program_faculty: row.program_faculty ?? null,
    subject_name: row.subject_name,
    level: row.level,
    doc_type: row.doc_type,
    authors: row.authors,
    publish_year: row.publish_year,
    pages: row.pages,
    description: row.description,
    is_demo: row.is_demo,
    cover_version: row.cover_version,
    cover_url: `/covers/${encodeURIComponent(row.slug)}?v=${row.cover_version}`,
    view_count: row.view_count,
    updated_at: row.updated_at,
  };
}

function decodeBase64(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export const publicRoutes = new Hono<AppContextEnv>();

// GET /api/programs
publicRoutes.get("/api/programs", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT p.id, p.code, p.slug, p.name, p.faculty, p.color_hex, p.icon_key, p.sort_order, p.is_active,
            COUNT(DISTINCT d.id) AS document_count
     FROM programs p
     LEFT JOIN document_programs dp ON dp.program_id = p.id
     LEFT JOIN documents d ON d.id = dp.document_id AND d.is_published = 1
     WHERE p.is_active = 1
     GROUP BY p.id
     ORDER BY p.sort_order ASC, p.name ASC`
  ).all<ProgramRow>();

  return c.json({ items: results });
});

// GET /api/stats
publicRoutes.get("/api/stats", async (c) => {
  const [docStats, progStats] = await Promise.all([
    c.env.DB.prepare(
      `SELECT COUNT(*) AS total_documents, COALESCE(SUM(view_count), 0) AS total_views
       FROM documents WHERE is_published = 1`
    ).first<{ total_documents: number; total_views: number }>(),
    c.env.DB.prepare(
      `SELECT COUNT(*) AS total_programs FROM programs WHERE is_active = 1`
    ).first<{ total_programs: number }>(),
  ]);

  return c.json({
    total_documents: Number(docStats?.total_documents ?? 0),
    total_programs: Number(progStats?.total_programs ?? 0),
    total_views: Number(docStats?.total_views ?? 0),
  });
});

// GET /api/documents
publicRoutes.get("/api/documents", async (c) => {
  const q = c.req.query("q")?.trim() ?? "";
  const faculty = c.req.query("faculty")?.trim() ?? "";
  const program = c.req.query("program")?.trim() ?? "";
  const level = c.req.query("level")?.trim() ?? "";
  const docType = c.req.query("doc_type")?.trim() ?? "";
  const sort = c.req.query("sort")?.trim() ?? "updated";
  const page = Math.max(1, Number.parseInt(c.req.query("page") ?? "1", 10) || 1);
  const limit = Math.min(
    48,
    Math.max(1, Number.parseInt(c.req.query("limit") ?? "12", 10) || 12)
  );
  const offset = (page - 1) * limit;

  const where: string[] = ["d.is_published = 1", "p.is_active = 1"];
  const params: Array<string | number> = [];

  if (faculty) {
    where.push(
      `EXISTS (
        SELECT 1 FROM document_programs dp
        JOIN programs pp ON pp.id = dp.program_id
        WHERE dp.document_id = d.id AND pp.faculty = ? AND pp.is_active = 1
      )`
    );
    params.push(faculty);
  }

  if (program) {
    if (/^\d+$/.test(program)) {
      where.push(
        `EXISTS (
          SELECT 1 FROM document_programs dp
          JOIN programs pp ON pp.id = dp.program_id
          WHERE dp.document_id = d.id AND pp.id = ? AND pp.is_active = 1
        )`
      );
      params.push(Number(program));
    } else {
      where.push(
        `EXISTS (
          SELECT 1 FROM document_programs dp
          JOIN programs pp ON pp.id = dp.program_id
          WHERE dp.document_id = d.id AND pp.slug = ? AND pp.is_active = 1
        )`
      );
      params.push(program);
    }
  }

  if (level && ALLOWED_LEVELS.has(level as LevelCode)) {
    where.push("d.level = ?");
    params.push(level);
  }

  if (docType && ALLOWED_DOC_TYPES.has(docType as DocTypeCode)) {
    where.push("d.doc_type = ?");
    params.push(docType);
  }

  if (q) {
    const normalized = normalizeSearchText(q);
    if (normalized) {
      const tokens = normalized.split(/\s+/).slice(0, 6);
      for (const token of tokens) {
        where.push("d.search_text LIKE ?");
        params.push(`%${token}%`);
      }
    }
  }

  const whereSql = where.join(" AND ");
  const orderSql =
    sort === "views"
      ? "d.view_count DESC, d.updated_at DESC"
      : sort === "title"
        ? "d.title ASC"
        : sort === "code"
          ? "COALESCE(d.code, '') ASC, d.title ASC"
          : "d.updated_at DESC, d.id DESC";

  const countRow = await c.env.DB.prepare(
    `SELECT COUNT(*) AS total
     FROM documents d
     JOIN programs p ON p.id = d.program_id
     WHERE ${whereSql}`
  )
    .bind(...params)
    .first<{ total: number }>();

  // Explicit projection: NEVER select drive_file_id or cover_data
  const { results } = await c.env.DB.prepare(
    `SELECT d.id, d.slug, d.code, d.title, d.program_id,
            p.name AS program_name, p.slug AS program_slug,
            p.color_hex AS program_color, p.icon_key AS program_icon,
            p.faculty AS program_faculty,
            d.subject_name, d.level, d.doc_type, d.authors,
            d.publish_year, d.pages, d.description, d.is_demo,
            d.cover_version, d.view_count, d.updated_at
     FROM documents d
     JOIN programs p ON p.id = d.program_id
     WHERE ${whereSql}
     ORDER BY ${orderSql}
     LIMIT ? OFFSET ?`
  )
    .bind(...params, limit, offset)
    .all<RawPublicDocRow>();

  const total = Number(countRow?.total ?? 0);
  return c.json({
    items: results.map(mapPublicDoc),
    total,
    page,
    limit,
    total_pages: Math.max(1, Math.ceil(total / limit)),
  });
});

// GET /api/documents/:slug
publicRoutes.get("/api/documents/:slug", async (c) => {
  const slug = c.req.param("slug");
  // Explicit projection: NEVER select drive_file_id or cover_data
  const row = await c.env.DB.prepare(
    `SELECT d.id, d.slug, d.code, d.title, d.program_id,
            p.name AS program_name, p.slug AS program_slug,
            p.color_hex AS program_color, p.icon_key AS program_icon,
            p.faculty AS program_faculty,
            d.subject_name, d.level, d.doc_type, d.authors,
            d.publish_year, d.pages, d.description, d.is_demo,
            d.cover_version, d.view_count, d.updated_at
     FROM documents d
     JOIN programs p ON p.id = d.program_id
     WHERE d.slug = ? AND d.is_published = 1`
  )
    .bind(slug)
    .first<RawPublicDocRow>();

  if (!row) {
    return c.json({ error: "Không tìm thấy tài liệu." }, 404);
  }

  const [{ results: linkedPrograms }, { results: related }] = await Promise.all([
    c.env.DB.prepare(
      `SELECT p.id, p.slug, p.name, p.faculty, p.color_hex
       FROM document_programs dp
       JOIN programs p ON p.id = dp.program_id
       WHERE dp.document_id = ? AND p.is_active = 1
       ORDER BY p.sort_order ASC, p.name ASC`
    )
      .bind(row.id)
      .all<{
        id: number;
        slug: string;
        name: string;
        faculty: string | null;
        color_hex: string;
      }>(),
    c.env.DB.prepare(
      `SELECT d.id, d.slug, d.code, d.title, d.program_id,
              p.name AS program_name, p.slug AS program_slug,
              p.color_hex AS program_color, p.icon_key AS program_icon,
              p.faculty AS program_faculty,
              d.subject_name, d.level, d.doc_type, d.authors,
              d.publish_year, d.pages, d.description, d.is_demo,
              d.cover_version, d.view_count, d.updated_at
       FROM documents d
       JOIN programs p ON p.id = d.program_id
       WHERE d.id != ? AND d.is_published = 1
         AND EXISTS (
           SELECT 1 FROM document_programs dp
           WHERE dp.document_id = d.id AND dp.program_id = ?
         )
       ORDER BY d.view_count DESC, d.updated_at DESC
       LIMIT 4`
    )
      .bind(row.id, row.program_id)
      .all<RawPublicDocRow>(),
  ]);

  const doc = mapPublicDoc(row);
  doc.programs = linkedPrograms;

  return c.json({
    document: doc,
    related: related.map(mapPublicDoc),
  });
});

// GET /covers/:slug
publicRoutes.get("/covers/:slug", async (c) => {
  const slug = c.req.param("slug");
  const row = await c.env.DB.prepare(
    `SELECT d.title, d.code, d.subject_name, d.level, d.doc_type, d.publish_year,
            d.cover_mime, d.cover_data, d.cover_version,
            p.name AS program_name, p.color_hex, p.icon_key
     FROM documents d
     JOIN programs p ON p.id = d.program_id
     WHERE d.slug = ? AND d.is_published = 1`
  )
    .bind(slug)
    .first<{
      title: string;
      code: string | null;
      subject_name: string | null;
      level: LevelCode;
      doc_type: DocTypeCode;
      publish_year: number | null;
      cover_mime: string | null;
      cover_data: string | null;
      cover_version: number;
      program_name: string;
      color_hex: string;
      icon_key: IconKey;
    }>();

  if (!row) {
    return c.text("Not Found", 404);
  }

  const etag = `"cover-${slug}-v${row.cover_version}"`;
  if (c.req.header("if-none-match") === etag) {
    return new Response(null, { status: 304, headers: { ETag: etag } });
  }

  const baseHeaders: Record<string, string> = {
    "Cache-Control": "public, max-age=604800, immutable",
    "X-Content-Type-Options": "nosniff",
    ETag: etag,
  };

  if (row.cover_data && row.cover_mime) {
    if (row.cover_mime === "image/svg+xml") {
      return new Response(row.cover_data, {
        status: 200,
        headers: {
          ...baseHeaders,
          "Content-Type": "image/svg+xml; charset=utf-8",
          "Content-Security-Policy": SVG_CSP,
        },
      });
    }
    const bytes = decodeBase64(row.cover_data);
    return new Response(bytes, {
      status: 200,
      headers: {
        ...baseHeaders,
        "Content-Type": row.cover_mime,
      },
    });
  }

  const fallbackSvg = renderCoverSvg({
    title: row.title,
    code: row.code,
    programName: row.program_name,
    subjectName: row.subject_name,
    level: row.level,
    docType: row.doc_type,
    publishYear: row.publish_year,
    colorHex: row.color_hex,
    iconKey: row.icon_key,
  });

  return new Response(fallbackSvg, {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Content-Security-Policy": SVG_CSP,
    },
  });
});
