import { Hono } from "hono";
import { escapeHtml } from "../lib/text";
import {
  DOC_TYPE_LABELS,
  LEVEL_LABELS,
  type DocTypeCode,
  type DocumentPublic,
  type IconKey,
  type LevelCode,
  type ProgramRow,
} from "../lib/types";
import type { AppContextEnv } from "../middleware/auth";
import { mapPublicDoc } from "./public";

const SITE_ORIGIN = "https://elib.htvtc.edu.vn";
const OG_IMAGE_URL = `${SITE_ORIGIN}/og-image.jpg`;

function renderLayout(opts: {
  title: string;
  description: string;
  pageType: "catalog" | "detail";
  docSlug?: string;
  bodyHtml: string;
}): string {
  const safeTitle = escapeHtml(opts.title);
  const safeDesc = escapeHtml(opts.description);
  const docAttr = opts.docSlug ? ` data-doc-slug="${escapeHtml(opts.docSlug)}"` : "";
  const canonicalUrl = opts.docSlug
    ? `${SITE_ORIGIN}/doc/${encodeURIComponent(opts.docSlug)}`
    : `${SITE_ORIGIN}/`;
  const ogType = opts.pageType === "detail" ? "article" : "website";

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${safeTitle}</title>
  <meta name="description" content="${safeDesc}">
  <meta name="theme-color" content="#272996">
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
  <link rel="icon" href="/logo-htvtc.png" type="image/png">

  <!-- Open Graph / Social Sharing (Zalo, Facebook, Messenger, Telegram) -->
  <meta property="og:type" content="${ogType}">
  <meta property="og:site_name" content="Thư viện điện tử — Trường Cao đẳng Công nghệ Hà Tĩnh">
  <meta property="og:locale" content="vi_VN">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta property="og:title" content="${safeTitle}">
  <meta property="og:description" content="${safeDesc}">
  <meta property="og:image" content="${OG_IMAGE_URL}">
  <meta property="og:image:secure_url" content="${OG_IMAGE_URL}">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Thư viện Giáo trình &amp; Học liệu Điện tử — Trường Cao đẳng Công nghệ Hà Tĩnh">

  <!-- Twitter / X Card -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${safeTitle}">
  <meta name="twitter:description" content="${safeDesc}">
  <meta name="twitter:image" content="${OG_IMAGE_URL}">

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/app.css?v=6">
</head>
<body data-page="${opts.pageType}"${docAttr}>
  <a class="skip-link" href="#main-content">Bỏ qua đến nội dung chính</a>

  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="/" aria-label="Trang chủ Thư viện điện tử Trường Cao đẳng Công nghệ Hà Tĩnh">
        <img
          src="/logo-htvtc.png"
          alt="Logo Trường Cao đẳng Công nghệ Hà Tĩnh"
          class="brand-logo"
          width="46"
          height="46"
          fetchpriority="high"
        >
        <div class="brand-text">
          <span class="brand-school">Trường Cao đẳng Công nghệ Hà Tĩnh</span>
          <span class="brand-sub">Thư viện điện tử • HTVTC ELIB</span>
        </div>
      </a>

      <nav class="header-actions" aria-label="Điều hướng và tài khoản">
        <a class="nav-link nav-catalog-link" href="/"${opts.pageType === "catalog" ? ' aria-current="page"' : ""}>Danh mục</a>
        <div id="auth-nav-slot">
          <button type="button" class="btn btn-primary btn-sm" data-open-login>
            Đăng nhập
          </button>
        </div>
      </nav>
    </div>
  </header>

  <main id="main-content">
    ${opts.bodyHtml}
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <div class="footer-brand">
        <img src="/logo-htvtc.png" alt="Logo HTVTC" width="40" height="40" loading="lazy">
        <div>
          <strong>Trường Cao đẳng Công nghệ Hà Tĩnh</strong>
          <p>Thư viện Giáo trình &amp; Học liệu Điện tử</p>
        </div>
      </div>
      <div class="footer-meta">
        <span>Cổng chính thức: <a href="https://elib.htvtc.edu.vn">elib.htvtc.edu.vn</a></span>
        <span>Website trường: <a href="https://htvtc.edu.vn" target="_blank" rel="noopener">htvtc.edu.vn</a></span>
      </div>
    </div>
  </footer>

  <!-- Login Modal Dialog (Native <dialog closedby="any">) -->
  <dialog id="login-dialog" class="modal-dialog" closedby="any" aria-labelledby="login-dialog-title">
    <div class="modal-card">
      <div class="modal-header">
        <div>
          <h2 id="login-dialog-title">Đăng nhập tài khoản sinh viên</h2>
          <p class="modal-subtitle">Để xem nội dung, vui lòng đăng nhập bằng Mã sinh viên và mã PIN đã được cấp.</p>
        </div>
        <button type="button" class="icon-close" data-close-dialog="login-dialog" aria-label="Đóng hộp thoại">✕</button>
      </div>
      <form id="modal-login-form" class="auth-form" novalidate>
        <div class="field">
          <label for="modal-student-code">Mã sinh viên</label>
          <span id="modal-code-hint" class="field-hint">Không phân biệt chữ hoa/thường</span>
          <input
            id="modal-student-code"
            name="student_code"
            type="text"
            required
            autocomplete="username"
            placeholder="Nhập mã sinh viên..."
            aria-describedby="modal-code-hint"
            data-error="modal-code-error"
          >
          <div id="modal-code-error" class="field-error">
            <span role="img" aria-label="Lỗi">⚠</span> Vui lòng nhập Mã sinh viên.
          </div>
        </div>
        <div class="field">
          <label for="modal-pin">Mã PIN</label>
          <span id="modal-pin-hint" class="field-hint">Gồm 4 đến 6 chữ số (mặc định là ngày sinh DDMMYY)</span>
          <input
            id="modal-pin"
            name="pin"
            type="password"
            inputmode="numeric"
            required
            pattern="[0-9]{4,6}"
            minlength="4"
            maxlength="6"
            autocomplete="current-password"
            placeholder="••••••"
            aria-describedby="modal-pin-hint"
            data-error="modal-pin-error"
          >
          <div id="modal-pin-error" class="field-error">
            <span role="img" aria-label="Lỗi">⚠</span> Mã PIN phải gồm 4 đến 6 chữ số.
          </div>
        </div>
        <div class="form-alert" data-form-alert role="alert" hidden></div>
        <button type="submit" class="btn btn-primary btn-block">Đăng nhập</button>
      </form>
    </div>
  </dialog>

  <!-- Student Profile & Change PIN Modal Dialog -->
  <dialog id="profile-dialog" class="modal-dialog" closedby="any" aria-labelledby="profile-dialog-title">
    <div class="modal-card">
      <div class="modal-header">
        <div>
          <h2 id="profile-dialog-title">Hồ sơ sinh viên</h2>
          <p class="modal-subtitle">Thông tin tài khoản thư viện điện tử HTVTC</p>
        </div>
        <button type="button" class="icon-close" data-close-dialog="profile-dialog" aria-label="Đóng hộp thoại">✕</button>
      </div>
      <dl class="profile-grid" id="profile-info"></dl>
      <hr class="modal-divider">
      <h3 class="modal-section-title">Đổi mã PIN</h3>
      <form id="change-pin-form" class="auth-form" novalidate>
        <div class="field">
          <label for="current-pin">Mã PIN hiện tại</label>
          <input
            id="current-pin"
            name="current_pin"
            type="password"
            inputmode="numeric"
            required
            pattern="[0-9]{4,6}"
            minlength="4"
            maxlength="6"
            autocomplete="current-password"
            placeholder="Nhập PIN hiện tại"
            data-error="current-pin-error"
          >
          <div id="current-pin-error" class="field-error">
            <span role="img" aria-label="Lỗi">⚠</span> Nhập mã PIN hiện tại (4–6 chữ số).
          </div>
        </div>
        <div class="field">
          <label for="new-pin">Mã PIN mới</label>
          <span id="new-pin-hint" class="field-hint">Chọn mã PIN mới gồm 4 đến 6 chữ số</span>
          <input
            id="new-pin"
            name="new_pin"
            type="password"
            inputmode="numeric"
            required
            pattern="[0-9]{4,6}"
            minlength="4"
            maxlength="6"
            autocomplete="new-password"
            placeholder="Nhập PIN mới"
            aria-describedby="new-pin-hint"
            data-error="new-pin-error"
          >
          <div id="new-pin-error" class="field-error">
            <span role="img" aria-label="Lỗi">⚠</span> Mã PIN mới phải gồm 4 đến 6 chữ số.
          </div>
        </div>
        <div class="form-alert" data-form-alert role="alert" hidden></div>
        <div class="modal-actions">
          <button type="submit" class="btn btn-primary">Cập nhật PIN</button>
          <button type="button" class="btn btn-ghost-danger" id="btn-logout">Đăng xuất</button>
        </div>
      </form>
    </div>
  </dialog>

  <script src="/app.js?v=6" defer></script>
</body>
</html>`;
}

function renderBookCard(doc: DocumentPublic, eager = false): string {
  const docTypeLabel = DOC_TYPE_LABELS[doc.doc_type] ?? doc.doc_type;
  const levelLabel = LEVEL_LABELS[doc.level] ?? doc.level;
  const imgAttrs = eager
    ? `width="420" height="600"`
    : `width="420" height="600" loading="lazy"`;

  return `<article class="book-card">
    <a class="book-card-link" href="/doc/${encodeURIComponent(doc.slug)}">
      <div class="book-cover-frame">
        <img src="${escapeHtml(doc.cover_url)}" alt="Bìa ${escapeHtml(doc.title)}" class="book-cover-img" ${imgAttrs}>
      </div>
      <div class="book-card-body">
        <div class="book-badges">
          <span class="badge-program" style="--prog-color:${escapeHtml(doc.program_color)}">${escapeHtml(doc.program_name)}</span>
          <span class="badge-type">${escapeHtml(docTypeLabel)}</span>
        </div>
        <h3 class="book-title">${escapeHtml(doc.title)}</h3>
        <div class="book-meta-row">
          <span>${escapeHtml(doc.code ? `${doc.code} • ` : "")}${escapeHtml(levelLabel)}</span>
          <span class="book-views" title="Lượt đọc">${doc.view_count} lượt đọc</span>
        </div>
      </div>
    </a>
  </article>`;
}

export const pageRoutes = new Hono<AppContextEnv>();

// GET / — SSR Catalog Home
pageRoutes.get("/", async (c) => {
  const [programsRes, facultiesRes, docsRes, statsDoc, statsProg] = await Promise.all([
    c.env.DB.prepare(
      `SELECT p.id, p.code, p.slug, p.name, p.faculty, p.color_hex, p.icon_key, p.sort_order, p.is_active,
              COUNT(DISTINCT d.id) AS document_count
       FROM programs p
       LEFT JOIN document_programs dp ON dp.program_id = p.id
       LEFT JOIN documents d ON d.id = dp.document_id AND d.is_published = 1
       WHERE p.is_active = 1
       GROUP BY p.id
       ORDER BY p.sort_order ASC, p.name ASC`
    ).all<ProgramRow>(),
    c.env.DB.prepare(
      `SELECT p.faculty AS faculty, MIN(p.sort_order) AS sort_order,
              COUNT(DISTINCT d.id) AS document_count
       FROM programs p
       LEFT JOIN document_programs dp ON dp.program_id = p.id
       LEFT JOIN documents d ON d.id = dp.document_id AND d.is_published = 1
       WHERE p.is_active = 1 AND p.faculty IS NOT NULL AND p.faculty != ''
       GROUP BY p.faculty
       ORDER BY sort_order ASC, p.faculty ASC`
    ).all<{ faculty: string; sort_order: number; document_count: number }>(),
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
       WHERE d.is_published = 1 AND p.is_active = 1
       ORDER BY d.updated_at DESC, d.id DESC
       LIMIT 12`
    ).all<{
      id: number;
      slug: string;
      code: string | null;
      title: string;
      program_id: number;
      program_name: string;
      program_slug: string;
      program_color: string;
      program_icon: IconKey;
      program_faculty: string | null;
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
    }>(),
    c.env.DB.prepare(
      `SELECT COUNT(*) AS total_documents, COALESCE(SUM(view_count), 0) AS total_views
       FROM documents WHERE is_published = 1`
    ).first<{ total_documents: number; total_views: number }>(),
    c.env.DB.prepare(
      `SELECT COUNT(*) AS total_programs FROM programs WHERE is_active = 1 AND code != 'COMMON'`
    ).first<{ total_programs: number }>(),
  ]);

  const programs = programsRes.results;
  const faculties = facultiesRes.results;
  const docs = docsRes.results.map(mapPublicDoc);
  const totalDocs = Number(statsDoc?.total_documents ?? 0);
  const totalPrograms = Number(statsProg?.total_programs ?? 0);
  const totalViews = Number(statsDoc?.total_views ?? 0);
  const totalPages = Math.max(1, Math.ceil(totalDocs / 12));

  const facultyPillsHtml = faculties
    .map(
      (f) => `<button type="button" class="faculty-pill" data-faculty="${escapeHtml(f.faculty)}" aria-pressed="false">
        <span>${escapeHtml(f.faculty)}</span>
        <span class="pill-count">${Number(f.document_count ?? 0)}</span>
      </button>`
    )
    .join("");

  const programPillsHtml = programs
    .map(
      (p) => `<button type="button" class="pill" data-program="${escapeHtml(p.slug)}" data-faculty="${escapeHtml(p.faculty ?? "")}" aria-pressed="false">
        <span class="pill-dot" style="background:${escapeHtml(p.color_hex)}"></span>
        <span>${escapeHtml(p.name)}</span>
        <span class="pill-count">${Number(p.document_count ?? 0)}</span>
      </button>`
    )
    .join("");

  const cardsHtml =
    docs.length > 0
      ? docs.map((d, idx) => renderBookCard(d, idx < 4)).join("")
      : `<div class="empty-state"><h3>Chưa có tài liệu nào</h3><p>Kho tài liệu đang được cập nhật.</p></div>`;

  const bodyHtml = `
  <section class="hero">
    <div class="container hero-inner">
      <div class="hero-copy">
        <span class="hero-kicker">Cổng học liệu số chính thức • HTVTC</span>
        <h1>Thư viện Tài liệu Đào tạo &amp; Học liệu Điện tử</h1>
        <p class="hero-lead">Tra cứu tài liệu đào tạo, giáo trình, bài giảng và chương trình đào tạo theo từng Khoa, Ngành/Nghề của Trường Cao đẳng Công nghệ Hà Tĩnh.</p>
      </div>

      <form id="catalog-search-form" class="search-bar" role="search">
        <label for="search-input" class="visually-hidden">Tìm kiếm tài liệu đào tạo</label>
        <svg class="search-bar-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="8"></circle>
          <path d="m21 21-4.3-4.3"></path>
        </svg>
        <input
          id="search-input"
          type="search"
          name="q"
          placeholder="Tìm tên môn, mã môn (VD: DN-M10), khoa, nghề..."
          autocomplete="off"
        >
        <button type="submit" class="btn btn-accent">Tìm kiếm</button>
      </form>

      <div class="stats-strip" aria-label="Thống kê thư viện">
        <div class="stat-item">
          <strong id="stat-docs">${totalDocs}</strong>
          <span>Tài liệu</span>
        </div>
        <div class="stat-item">
          <strong id="stat-faculties">${faculties.length}</strong>
          <span>Khoa</span>
        </div>
        <div class="stat-item">
          <strong id="stat-programs">${totalPrograms}</strong>
          <span>Ngành / Nghề</span>
        </div>
        <div class="stat-item">
          <strong id="stat-views">${totalViews}</strong>
          <span>Lượt đọc</span>
        </div>
      </div>
    </div>
  </section>

  <section class="container catalog-section" data-total-pages="${totalPages}">
    <div class="taxonomy-filters">
      <div class="chip-rail-wrap">
        <span class="chip-rail-label">Khoa</span>
        <div class="chip-rail-box" data-rail-box>
          <button type="button" class="rail-nav-btn rail-nav-prev" data-rail-nav="prev" aria-label="Cuộn danh sách khoa sang trái" hidden>‹</button>
          <div class="chip-rail faculty-pills" id="faculty-pills" role="group" aria-label="Lọc theo khoa">
            <button type="button" class="faculty-pill is-active" data-faculty="" aria-pressed="true">
              <span>Tất cả Khoa</span>
              <span class="pill-count">${totalDocs}</span>
            </button>
            ${facultyPillsHtml}
          </div>
          <button type="button" class="rail-nav-btn rail-nav-next" data-rail-nav="next" aria-label="Cuộn danh sách khoa sang phải" hidden>›</button>
        </div>
      </div>

      <div class="chip-rail-wrap">
        <span class="chip-rail-label">Ngành / Nghề</span>
        <div class="chip-rail-box" data-rail-box>
          <button type="button" class="rail-nav-btn rail-nav-prev" data-rail-nav="prev" aria-label="Cuộn danh sách ngành nghề sang trái" hidden>‹</button>
          <div class="chip-rail program-pills" id="program-pills" role="group" aria-label="Lọc theo ngành nghề">
            <button type="button" class="pill is-active" data-program="" data-faculty="" aria-pressed="true">
              <span>Tất cả ngành/nghề</span>
              <span class="pill-count">${totalDocs}</span>
            </button>
            ${programPillsHtml}
          </div>
          <button type="button" class="rail-nav-btn rail-nav-next" data-rail-nav="next" aria-label="Cuộn danh sách ngành nghề sang phải" hidden>›</button>
        </div>
      </div>
    </div>

    <div class="filter-toolbar">
      <div class="toolbar-left">
        <div class="result-summary" id="result-summary" aria-live="polite">
          <strong>${totalDocs}</strong> tài liệu
        </div>
        <button type="button" class="btn-clear-filters" id="btn-clear-filters" hidden>
          ✕ Xóa lọc
        </button>
      </div>

      <div class="toolbar-right">
        <button
          type="button"
          class="filter-toggle-btn"
          id="btn-toggle-filters"
          aria-expanded="false"
          aria-controls="advanced-filters"
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
          </svg>
          <span>Bộ lọc</span>
          <span class="filter-badge" id="filter-active-badge" hidden>0</span>
        </button>

        <div class="filter-select-wrap sort-select-wrap">
          <label for="filter-sort" class="visually-hidden">Sắp xếp</label>
          <select id="filter-sort" aria-label="Sắp xếp tài liệu">
            <option value="updated">Mới cập nhật</option>
            <option value="code">Mã môn (A–Z)</option>
            <option value="title">Tên môn (A–Z)</option>
            <option value="views">Đọc nhiều nhất</option>
          </select>
        </div>

        <div class="advanced-filters" id="advanced-filters">
          <div class="filter-select-wrap">
            <label for="filter-level">Trình độ</label>
            <select id="filter-level">
              <option value="">Tất cả trình độ</option>
              <option value="dung_chung">Dùng chung (CĐ / CĐLT / TC)</option>
              <option value="cao_dang">Cao đẳng</option>
              <option value="trung_cap">Trung cấp</option>
              <option value="so_cap">Sơ cấp</option>
            </select>
          </div>
          <div class="filter-select-wrap">
            <label for="filter-doctype">Loại</label>
            <select id="filter-doctype">
              <option value="">Tất cả loại</option>
              <option value="tai_lieu_dao_tao">Tài liệu đào tạo</option>
              <option value="giao_trinh">Giáo trình</option>
              <option value="chuong_trinh">Chương trình đào tạo</option>
              <option value="bai_giang">Bài giảng</option>
              <option value="tham_khao">Tài liệu tham khảo</option>
            </select>
          </div>
        </div>
      </div>
    </div>

    <div class="book-grid" id="book-grid">
      ${cardsHtml}
    </div>

    <nav class="pagination" id="pagination" aria-label="Phân trang danh mục" ${totalPages <= 1 ? "hidden" : ""}></nav>
  </section>`;

  return c.html(
    renderLayout({
      title: "Thư viện điện tử — Trường Cao đẳng Công nghệ Hà Tĩnh (HTVTC ELIB)",
      description:
        "Thư viện điện tử tài liệu đào tạo, giáo trình, bài giảng và chương trình đào tạo Trường Cao đẳng Công nghệ Hà Tĩnh.",
      pageType: "catalog",
      bodyHtml,
    })
  );
});

// GET /doc/:slug — SSR Document Detail & PDF Reader Gate
pageRoutes.get("/doc/:slug", async (c) => {
  const slug = c.req.param("slug");
  // Explicit projection: NEVER select drive_file_id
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
    .first<{
      id: number;
      slug: string;
      code: string | null;
      title: string;
      program_id: number;
      program_name: string;
      program_slug: string;
      program_color: string;
      program_icon: IconKey;
      program_faculty: string | null;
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
    }>();

  if (!row) {
    return c.html(
      renderLayout({
        title: "Không tìm thấy tài liệu — HTVTC ELIB",
        description: "Tài liệu không tồn tại hoặc chưa được xuất bản.",
        pageType: "detail",
        bodyHtml: `<section class="container not-found-box">
          <h1>Không tìm thấy tài liệu</h1>
          <p>Tài liệu bạn tìm kiếm không tồn tại hoặc đang ở trạng thái tạm ẩn.</p>
          <a href="/" class="btn btn-primary">Quay về danh mục thư viện</a>
        </section>`,
      }),
      404
    );
  }

  const doc = mapPublicDoc(row);
  const [{ results: linkedPrograms }, { results: relatedRows }] = await Promise.all([
    c.env.DB.prepare(
      `SELECT p.id, p.slug, p.name, p.faculty, p.color_hex
       FROM document_programs dp
       JOIN programs p ON p.id = dp.program_id
       WHERE dp.document_id = ? AND p.is_active = 1
       ORDER BY p.sort_order ASC, p.name ASC`
    )
      .bind(doc.id)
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
      .bind(doc.id, doc.program_id)
      .all<typeof row>(),
  ]);

  const related = relatedRows.map(mapPublicDoc);
  const levelLabel = LEVEL_LABELS[doc.level] ?? doc.level;
  const docTypeLabel = DOC_TYPE_LABELS[doc.doc_type] ?? doc.doc_type;

  const sharedProgramsHtml =
    linkedPrograms.length > 0
      ? `<div class="shared-programs-block">
          <span class="shared-programs-label">Áp dụng cho ngành / nghề (${linkedPrograms.length}):</span>
          <div class="shared-programs-list">
            ${linkedPrograms
              .map(
                (p) =>
                  `<a class="badge-program badge-program-link" href="/?program=${encodeURIComponent(p.slug)}" style="--prog-color:${escapeHtml(p.color_hex)}">${escapeHtml(p.name)}</a>`
              )
              .join("")}
          </div>
        </div>`
      : "";

  const bodyHtml = `
  <section class="container detail-section">
    <nav class="breadcrumb" aria-label="Điều hướng">
      <a href="/">Danh mục thư viện</a>
      ${
        doc.program_faculty
          ? `<span aria-hidden="true">/</span>
             <a href="/?faculty=${encodeURIComponent(doc.program_faculty)}">${escapeHtml(doc.program_faculty)}</a>`
          : ""
      }
      <span aria-hidden="true">/</span>
      <a href="/?program=${encodeURIComponent(doc.program_slug)}">${escapeHtml(doc.program_name)}</a>
      <span aria-hidden="true">/</span>
      <span aria-current="page">${escapeHtml(doc.code ?? doc.title)}</span>
    </nav>

    <div class="detail-hero">
      <div class="detail-cover-wrap">
        <img
          src="${escapeHtml(doc.cover_url)}"
          alt="Bìa ${escapeHtml(doc.title)}"
          class="detail-cover-img"
          width="420"
          height="600"
          fetchpriority="high"
        >
      </div>

      <div class="detail-info">
        <div class="book-badges">
          <span class="badge-program" style="--prog-color:${escapeHtml(doc.program_color)}">${escapeHtml(doc.program_name)}</span>
          <span class="badge-type">${escapeHtml(docTypeLabel)}</span>
          <span class="badge-level">${escapeHtml(levelLabel)}</span>
        </div>

        <h1>${escapeHtml(doc.title)}</h1>

        ${doc.description ? `<p class="detail-desc">${escapeHtml(doc.description)}</p>` : ""}

        ${sharedProgramsHtml}

        <dl class="meta-grid">
          <div><dt>Mã môn / Mô-đun</dt><dd>${escapeHtml(doc.code ?? "Đang cập nhật")}</dd></div>
          <div><dt>Môn học</dt><dd>${escapeHtml(doc.subject_name ?? "Đang cập nhật")}</dd></div>
          <div><dt>Khoa phụ trách</dt><dd>${escapeHtml(doc.program_faculty ?? "Trường CĐ Công nghệ Hà Tĩnh")}</dd></div>
          <div><dt>Đơn vị biên soạn</dt><dd>${escapeHtml(doc.authors ?? "Trường CĐ Công nghệ Hà Tĩnh")}</dd></div>
          <div><dt>Năm ban hành</dt><dd>${escapeHtml(doc.publish_year ? String(doc.publish_year) : "Đang cập nhật")}</dd></div>
          <div><dt>Lượt đọc</dt><dd id="detail-view-count">${doc.view_count} lượt</dd></div>
        </dl>
      </div>
    </div>

    <section class="reader-panel" id="reader-panel" aria-label="Trình đọc toàn văn PDF">
      <div class="reader-locked" id="reader-locked">
        <div class="reader-lock-copy">
          <span class="lock-icon" aria-hidden="true">🔒</span>
          <div>
            <h2>Đăng nhập để đọc toàn văn tài liệu</h2>
            <p>Để xem nội dung, vui lòng đăng nhập bằng Mã sinh viên và mã PIN đã được cấp.</p>
          </div>
        </div>
        <form id="inline-login-form" class="auth-form inline-auth-form" novalidate>
          <div class="inline-fields">
            <div class="field">
              <label for="inline-student-code">Mã sinh viên</label>
              <input
                id="inline-student-code"
                name="student_code"
                type="text"
                required
                autocomplete="username"
                placeholder="Nhập mã sinh viên..."
                data-error="inline-code-error"
              >
              <div id="inline-code-error" class="field-error">
                <span role="img" aria-label="Lỗi">⚠</span> Vui lòng nhập Mã sinh viên.
              </div>
            </div>
            <div class="field">
              <label for="inline-pin">Mã PIN (4–6 số)</label>
              <input
                id="inline-pin"
                name="pin"
                type="password"
                inputmode="numeric"
                required
                pattern="[0-9]{4,6}"
                minlength="4"
                maxlength="6"
                autocomplete="current-password"
                placeholder="••••••"
                data-error="inline-pin-error"
              >
              <div id="inline-pin-error" class="field-error">
                <span role="img" aria-label="Lỗi">⚠</span> Mã PIN phải gồm 4 đến 6 chữ số.
              </div>
            </div>
            <div class="inline-submit">
              <button type="submit" class="btn btn-primary">Mở đọc PDF</button>
            </div>
          </div>
          <div class="form-alert" data-form-alert role="alert" hidden></div>
        </form>
      </div>

      <div class="reader-active" id="reader-active" hidden>
        <div class="reader-toolbar">
          <div class="reader-title-group">
            <strong>Đang đọc toàn văn</strong>
          </div>
          <button type="button" class="btn btn-outline btn-sm" id="btn-fullscreen">Toàn màn hình</button>
        </div>
        <div class="reader-frame-wrap" id="reader-frame-wrap">
          <iframe
            id="pdf-iframe"
            title="Trình đọc PDF ${escapeHtml(doc.title)}"
            allow="autoplay; fullscreen"
            loading="lazy"
          ></iframe>
        </div>
      </div>
    </section>

    ${
      related.length > 0
        ? `<section class="related-section">
            <h2>Tài liệu cùng ngành ${escapeHtml(doc.program_name)}</h2>
            <div class="book-grid">
              ${related.map((r) => renderBookCard(r, false)).join("")}
            </div>
          </section>`
        : ""
    }
  </section>`;

  return c.html(
    renderLayout({
      title: `${doc.title} — HTVTC ELIB`,
      description: doc.description || `${doc.title} - ${doc.program_name} - Trường Cao đẳng Công nghệ Hà Tĩnh.`,
      pageType: "detail",
      docSlug: doc.slug,
      bodyHtml,
    })
  );
});
