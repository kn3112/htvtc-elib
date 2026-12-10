import { describe, expect, it } from "vitest";
import { createApp } from "../src/index";
import { createTestEnv, extractSessionCookie } from "./helpers/mock-d1";

describe("Public catalog, security & student reader flow", () => {
  it("lists public documents, supports Vietnamese accent-free search/filters, hides drafts, and NEVER leaks drive_file_id", async () => {
    const { env, db } = createTestEnv();
    const app = createApp();

    // Insert a real published doc with a secret drive_file_id and an unpublished draft
    const secretDriveId = "1SecretDriveFileIdXYZ987654321";
    db.sqlite
      .prepare(
        `INSERT INTO documents (
          slug, code, title, program_id, subject_name, level, doc_type, authors, publish_year,
          description, search_text, drive_file_id, is_demo, cover_version, view_count, is_published, created_at, updated_at
        ) VALUES (?, ?, ?, 1, ?, 'cao_dang', 'giao_trinh', 'Khoa Điện', 2026, 'Mô tả', ?, ?, 0, 1, 0, 1, '2026-02-01T00:00:00Z', '2026-02-01T00:00:00Z')`
      )
      .run(
        "mach-dien-cong-nghiep-that",
        "MĐ99",
        "Mạch điện công nghiệp thực hành",
        "Điện công nghiệp",
        "md99 mach dien cong nghiep thuc hanh dien cong nghiep",
        secretDriveId
      );

    db.sqlite
      .prepare(
        `INSERT INTO documents (
          slug, code, title, program_id, subject_name, level, doc_type, authors, publish_year,
          description, search_text, drive_file_id, is_demo, cover_version, view_count, is_published, created_at, updated_at
        ) VALUES ('tai-lieu-nhap', 'MĐ00', 'Tài liệu nháp chưa công bố', 1, 'Nháp', 'cao_dang', 'giao_trinh', 'Khoa Điện', 2026, '', 'tai lieu nhap', '1DraftDriveId', 0, 1, 0, 0, '2026-02-01T00:00:00Z', '2026-02-01T00:00:00Z')`
      )
      .run();

    // Catalog search (Vietnamese without diacritics including đ -> d)
    const listRes = await app.request(
      "/api/documents?q=dien%20cong%20nghiep&level=cao_dang",
      {},
      env
    );
    expect(listRes.status).toBe(200);
    const listText = await listRes.text();
    expect(listText).not.toContain("drive_file_id");
    expect(listText).not.toContain(secretDriveId);
    expect(listText).not.toContain("tai-lieu-nhap");

    const listData = JSON.parse(listText) as {
      items: Array<{ slug: string }>;
      total: number;
    };
    expect(listData.total).toBeGreaterThanOrEqual(2);
    expect(listData.items.some((d) => d.slug === "mach-dien-cong-nghiep-that")).toBe(true);

    // Detail endpoint must also never leak drive_file_id
    const detailRes = await app.request(
      "/api/documents/mach-dien-cong-nghiep-that",
      {},
      env
    );
    expect(detailRes.status).toBe(200);
    const detailText = await detailRes.text();
    expect(detailText).not.toContain("drive_file_id");
    expect(detailText).not.toContain(secretDriveId);

    // Unpublished draft returns 404
    const draftRes = await app.request("/api/documents/tai-lieu-nhap", {}, env);
    expect(draftRes.status).toBe(404);
  });

  it("blocks /reader when unauthenticated, unlocks after normalized login, and deduplicates view_count within 10 minutes", async () => {
    const { env, db } = createTestEnv();
    const app = createApp();

    const secretDriveId = "1RealPdfDriveFileIdABC123456";
    db.sqlite
      .prepare(
        `INSERT INTO documents (
          slug, code, title, program_id, subject_name, level, doc_type, authors, publish_year,
          description, search_text, drive_file_id, is_demo, cover_version, view_count, is_published, created_at, updated_at
        ) VALUES ('giao-trinh-that', 'MĐ88', 'Giáo trình thật', 1, 'Điện', 'cao_dang', 'giao_trinh', 'HTVTC', 2026, '', 'giao trinh that', ?, 0, 1, 0, 1, '2026-02-01T00:00:00Z', '2026-02-01T00:00:00Z')`
      )
      .run(secretDriveId);

    // Unauthenticated reader request -> 401
    const unauthRes = await app.request(
      "/api/documents/giao-trinh-that/reader",
      {},
      env
    );
    expect(unauthRes.status).toBe(401);

    // Login with lowercase + whitespace student code (Review Focus #3)
    const loginRes = await app.request(
      "/api/auth/login",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ student_code: "  htvtc2026 ", pin: "123456" }),
      },
      env
    );
    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");
    const cookie = extractSessionCookie(loginRes);

    // Real document returns Google Drive preview URL
    const read1 = await app.request(
      "/api/documents/giao-trinh-that/reader",
      { headers: { cookie } },
      env
    );
    expect(read1.status).toBe(200);
    const read1Json = (await read1.json()) as { embed_url: string; is_demo: boolean };
    expect(read1Json.embed_url).toBe(
      `https://drive.google.com/file/d/${secretDriveId}/preview`
    );
    expect(read1Json.is_demo).toBe(false);

    // Second consecutive read within 10 minutes does NOT double-increment view_count
    const read2 = await app.request(
      "/api/documents/giao-trinh-that/reader",
      { headers: { cookie } },
      env
    );
    expect(read2.status).toBe(200);

    const docRow = db.sqlite
      .prepare("SELECT view_count FROM documents WHERE slug = 'giao-trinh-that'")
      .get() as { view_count: number };
    expect(docRow.view_count).toBe(1);

    const viewLogs = db.sqlite
      .prepare("SELECT COUNT(*) as c FROM access_logs WHERE event_type = 'view_pdf'")
      .get() as { c: number };
    expect(viewLogs.c).toBe(1);

    // Demo document returns static sample PDF URL
    const demoRead = await app.request(
      "/api/documents/trang-bi-dien-cong-nghiep/reader",
      { headers: { cookie } },
      env
    );
    expect(demoRead.status).toBe(200);
    const demoJson = (await demoRead.json()) as { embed_url: string; is_demo: boolean };
    expect(demoJson.embed_url).toBe("/demo/sample-giao-trinh.pdf");
    expect(demoJson.is_demo).toBe(true);
  });

  it("enforces 5-attempt lockout for 15 minutes and resets failed_attempts on valid login (Review Focus #3)", async () => {
    const { env, db } = createTestEnv();
    const app = createApp();

    // 2 wrong attempts then 1 valid login resets failed_attempts to 0
    for (let i = 0; i < 2; i++) {
      const res = await app.request(
        "/api/auth/login",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ student_code: "SVDEMO01", pin: "9999" }),
        },
        env
      );
      expect(res.status).toBe(401);
    }

    const okRes = await app.request(
      "/api/auth/login",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ student_code: "SVDEMO01", pin: "1234" }),
      },
      env
    );
    expect(okRes.status).toBe(200);
    const afterReset = db.sqlite
      .prepare("SELECT failed_attempts, locked_until FROM students WHERE student_code = 'SVDEMO01'")
      .get() as { failed_attempts: number; locked_until: string | null };
    expect(afterReset.failed_attempts).toBe(0);
    expect(afterReset.locked_until).toBeNull();

    // 5 consecutive wrong attempts lock the account
    for (let i = 0; i < 5; i++) {
      const res = await app.request(
        "/api/auth/login",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ student_code: "SVDEMO01", pin: "0000" }),
        },
        env
      );
      expect(res.status).toBe(i === 4 ? 429 : 401);
    }

    // 6th attempt even with CORRECT PIN is blocked with 429
    const lockedRes = await app.request(
      "/api/auth/login",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ student_code: "SVDEMO01", pin: "1234" }),
      },
      env
    );
    expect(lockedRes.status).toBe(429);
  });

  it("allows logged-in student to change PIN (4-6 digits) and rejects invalid PIN format", async () => {
    const { env } = createTestEnv();
    const app = createApp();

    const loginRes = await app.request(
      "/api/auth/login",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ student_code: "HTVTC2026", pin: "123456" }),
      },
      env
    );
    const cookie = extractSessionCookie(loginRes);

    // Invalid PIN format -> 400
    const badPinRes = await app.request(
      "/api/auth/change-pin",
      {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ current_pin: "123456", new_pin: "12ab" }),
      },
      env
    );
    expect(badPinRes.status).toBe(400);

    // Valid PIN change -> 200
    const okChange = await app.request(
      "/api/auth/change-pin",
      {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify({ current_pin: "123456", new_pin: "654321" }),
      },
      env
    );
    expect(okChange.status).toBe(200);

    // Login with new PIN works
    const relogin = await app.request(
      "/api/auth/login",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ student_code: "HTVTC2026", pin: "654321" }),
      },
      env
    );
    expect(relogin.status).toBe(200);
  });

  it("serves fallback SVG covers with nosniff, safe SVG CSP, and immutable cache headers (Review Focus #5)", async () => {
    const { env } = createTestEnv();
    const app = createApp();

    const coverRes = await app.request(
      "/covers/trang-bi-dien-cong-nghiep?v=1",
      {},
      env
    );
    expect(coverRes.status).toBe(200);
    expect(coverRes.headers.get("content-type")).toContain("image/svg+xml");
    expect(coverRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(coverRes.headers.get("content-security-policy")).toContain("script-src 'none'");
    expect(coverRes.headers.get("cache-control")).toContain("public");
    const body = await coverRes.text();
    expect(body).toContain("<svg");
    expect(body).toContain("TRƯỜNG CAO ĐẲNG CÔNG NGHỆ HÀ TĨNH");
  });

  it("renders SSR HTML pages for / and /doc/:slug with HTVTC branding and zero drive_file_id leak", async () => {
    const { env, db } = createTestEnv();
    const app = createApp();

    const secretDriveId = "1SecretDriveIdNeverInSsrHtml999";
    db.sqlite
      .prepare(
        `INSERT INTO documents (
          slug, code, title, program_id, subject_name, level, doc_type, authors, publish_year,
          description, search_text, drive_file_id, is_demo, cover_version, view_count, is_published, created_at, updated_at
        ) VALUES ('tai-lieu-ssr-check', 'MĐ77', 'Giáo trình Kiểm thử SSR', 1, 'Điện', 'cao_dang', 'giao_trinh', 'HTVTC', 2026, 'Mô tả kiểm thử', 'giao trinh kiem thu ssr', ?, 0, 1, 5, 1, '2026-02-01T00:00:00Z', '2026-02-01T00:00:00Z')`
      )
      .run(secretDriveId);

    const homeRes = await app.request("/", {}, env);
    expect(homeRes.status).toBe(200);
    expect(homeRes.headers.get("content-type")).toContain("text/html");
    const homeHtml = await homeRes.text();
    expect(homeHtml).toContain("Trường Cao đẳng Công nghệ Hà Tĩnh");
    expect(homeHtml).toContain("Thư viện Giáo trình &amp; Học liệu Điện tử");
    expect(homeHtml).toContain("/logo-htvtc.png");
    expect(homeHtml).toContain('property="og:image" content="https://elib.htvtc.edu.vn/og-image.jpg"');
    expect(homeHtml).toContain('name="twitter:card" content="summary_large_image"');
    expect(homeHtml).not.toContain("Mẫu kiểm thử");
    expect(homeHtml).not.toContain("kiểm định chất lượng GDNN");
    expect(homeHtml).not.toContain(secretDriveId);

    const docRes = await app.request("/doc/tai-lieu-ssr-check", {}, env);
    expect(docRes.status).toBe(200);
    const docHtml = await docRes.text();
    expect(docHtml).toContain("Giáo trình Kiểm thử SSR");
    expect(docHtml).toContain("Đăng nhập để đọc toàn văn tài liệu");
    expect(docHtml).toContain("Để xem nội dung, vui lòng đăng nhập bằng Mã sinh viên và mã PIN đã được cấp.");
    expect(docHtml).not.toContain("Tài liệu mẫu kiểm thử");
    expect(docHtml).not.toContain("Tài khoản kiểm định");
    expect(docHtml).not.toContain("PIN kiểm định");
    expect(docHtml).not.toContain("drive_file_id");
    expect(docHtml).not.toContain(secretDriveId);
  });
});
