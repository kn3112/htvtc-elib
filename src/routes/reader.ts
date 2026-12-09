import { Hono } from "hono";
import { requireStudent, type AppContextEnv } from "../middleware/auth";

const DEDUPE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes

export const readerRoutes = new Hono<AppContextEnv>();

// GET /api/documents/:slug/reader
readerRoutes.get("/api/documents/:slug/reader", requireStudent, async (c) => {
  const session = c.get("student")!;
  const slug = c.req.param("slug");

  const doc = await c.env.DB.prepare(
    `SELECT id, slug, title, drive_file_id, is_demo
     FROM documents
     WHERE slug = ? AND is_published = 1`
  )
    .bind(slug)
    .first<{
      id: number;
      slug: string;
      title: string;
      drive_file_id: string | null;
      is_demo: number;
    }>();

  if (!doc) {
    return c.json({ error: "Không tìm thấy tài liệu." }, 404);
  }

  const isDemo = doc.is_demo === 1;
  if (!isDemo && !doc.drive_file_id) {
    return c.json(
      { error: "Tài liệu chưa được liên kết file PDF trên Google Drive." },
      404
    );
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const thresholdIso = new Date(now.getTime() - DEDUPE_WINDOW_MS).toISOString();

  const recentLog = await c.env.DB.prepare(
    `SELECT id FROM access_logs
     WHERE student_code = ? AND document_id = ? AND event_type = 'view_pdf' AND created_at >= ?
     LIMIT 1`
  )
    .bind(session.sub, doc.id, thresholdIso)
    .first<{ id: number }>();

  if (!recentLog) {
    await c.env.DB.batch([
      c.env.DB.prepare(
        `INSERT INTO access_logs (student_code, document_id, event_type, created_at)
         VALUES (?, ?, 'view_pdf', ?)`
      ).bind(session.sub, doc.id, nowIso),
      c.env.DB.prepare(
        `UPDATE documents SET view_count = view_count + 1 WHERE id = ?`
      ).bind(doc.id),
    ]);
  }

  const embedUrl = isDemo
    ? "/demo/sample-giao-trinh.pdf"
    : `https://drive.google.com/file/d/${encodeURIComponent(doc.drive_file_id!)}/preview`;

  return c.json({
    document_id: doc.id,
    slug: doc.slug,
    title: doc.title,
    is_demo: isDemo,
    embed_url: embedUrl,
  });
});
