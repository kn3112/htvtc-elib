# HTVTC ELIB Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and deploy the Trường Cao đẳng Công nghệ Hà Tĩnh Electronic Library (`elib.htvtc.edu.vn` / `htvtc-elib.tiepht.workers.dev`) on Cloudflare Workers Free + D1 with public catalog/covers, student MSV+PIN login gate for Google Drive PDF embeds, Agent-generated covers, and Agent CLI/API operations.

**Architecture:** A single TypeScript Cloudflare Worker powered by Hono + Workers Static Assets + Cloudflare D1 (zero KV, zero R2). Public pages and catalog APIs expose metadata and SVG/raster covers served from D1 with strong edge caching, while `drive_file_id` is strictly withheld until a stateless HMAC-SHA256 `HttpOnly` session cookie authenticates a student; Agent scripts (`sync-drive`, `generate-cover`, `import-students`, `export-report`) manage D1 live through a Bearer-protected `/api/admin/*` API without redeploying the Worker.

**Tech Stack:** TypeScript, Hono, Cloudflare Workers + Workers Static Assets, Cloudflare D1 (SQLite), Web Crypto API (PBKDF2-SHA256 + HMAC-SHA256 + timingSafeEqual), Wrangler (local dev/bundle/types), Cloudflare MCP API (remote D1 + deploy + custom domain), Vitest (lean core test suite), Node.js 22 CLI scripts (`scripts/*.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-09-htvtc-elib-design.md`

## Global Constraints

- **Cloudflare Free only:** Workers Free (100k req/day, 10ms CPU/request), Workers Static Assets, D1 Free (5M rows read/day, 100k rows written/day, 500 MB/DB). **Zero KV, zero R2.**
- **Target deployment:** Worker name `htvtc-elib` (`htvtc-elib.tiepht.workers.dev`) + Workers Custom Domain `elib.htvtc.edu.vn` on Cloudflare account `Tiepht@gmail.com's Account` (`d991697d6cddbd3e8d0c36515087f35c`, zone `htvtc.edu.vn` ID `9c70e920559ce1f5539347e15dc4ce2b`).
- **Workers standards:** Current supported `compatibility_date`, `compatibility_flags: ["nodejs_compat"]`, `observability.enabled = true`, `observability.logs.enabled = true`, `observability.traces.enabled = true`, structured JSON logging (`console.log(JSON.stringify(...))`), no hand-written duplicate `Env` (generated via `wrangler types`), no module-level mutable request state.
- **Security:** `drive_file_id` NEVER appears in any unauthenticated HTML or JSON response; PINs are 4–6 digits (`^\d{4,6}$`) hashed with salted PBKDF2-SHA256; session cookie is `HttpOnly; Secure; SameSite=Lax` HMAC-SHA256 signed (7-day TTL); login locks `student_code` for 15 minutes after 5 consecutive failures; Admin API uses constant-time `timingSafeEqual` Bearer check; cover uploads limited to ≤ 200 KB and allowed image MIME types.
- **Google Drive folder:** `HTVTC ELIB` (`1DmKyFjv3ThXey7BFmyIk2HOPqZ6WotDC`). Never auto-share Drive files publicly without explicit `--share-public` flag.
- **Brand Identity & UI/UX:** MUST invoke the **`modern-web-guidance`** skill before designing/building Task 4 UI/UX (fall back to `web-app-development` only if `modern-web-guidance` is unavailable in the session). Base the visual system on HTVTC's official logo (`public/logo-htvtc.png`, sourced from `https://htvtc.edu.vn/uploads/logotruong_1.png`): primary royal indigo **`#272996`** / **`#2D3093`** (dark `#1B1D6E`), sky-blue secondary **`#8CD7F9`** (soft tint `#EEF8FE`), gold accent **`#F5C400`** (refined from logo `#FEF702` for WCAG contrast), and crimson accent **`#D91E2A`** on crisp light surfaces (`#F8FAFC` / `#FFFFFF`, ink `#0F172A`).
- **Repository & workflow (`kn3112/htvtc-elib`):** Maintain `README.md`, `AGENTS.md`, `CHANGELOG.md`, `docs/`; record every meaningful change in `CHANGELOG.md`; work via feature branch + focused commits + self-checked PR; keep testing lean and high-signal (no redundant boilerplate tests).

## Review Focus

The 5 highest-risk failure modes implied by the spec, each pinned by a test in its owning task:

1. **Vietnamese `đ`/`Đ` search normalization:** Unicode NFD leaves `đ`/`Đ` intact; searching `dien cong nghiep` must still match `Điện công nghiệp` (pinned in Task 1).
2. **XML injection / broken SVG covers from titles containing `&`, `<`, `>`, `"`:** Titles like `Kỹ thuật máy lạnh & ĐHKK` must render valid XML SVG with escaped entities (pinned in Task 1).
3. **Student login whitespace/casing & lockout reset:** `" htvtc2026 "` must normalize to `HTVTC2026`, fail lockout must engage on attempt 5 and block attempt 6 for 15 minutes, and a valid login after < 5 failures must reset `failed_attempts = 0` (pinned in Task 2).
4. **Workers Free 10ms CPU limit during bulk student import:** `POST /api/admin/students/import` must accept pre-hashed `pin_hash` for large batches (up to 200 rows) and reject oversized plaintext-PIN batches (> 25 rows) with `400`, while `scripts/import-students.mjs` hashes locally in Node.js (pinned in Task 3 & Task 5).
5. **Cover upload abuse & unsafe SVG serving:** `PUT /api/admin/documents/:id/cover` must reject payloads > 200 KB (`413`) and invalid MIME types (`400`), and `GET /covers/:slug` must emit `X-Content-Type-Options: nosniff` plus safe CSP for SVG (pinned in Task 2 & Task 3).

---

## File Structure Map

- `package.json`, `tsconfig.json`, `wrangler.jsonc`, `vitest.config.ts`, `.gitignore`: Build, typegen, Workers config, and lean Vitest runner.
- `migrations/0001_init.sql`: D1 tables (`programs`, `documents`, `students`, `access_logs`) + indexes.
- `seeds/0001_htvtc_demo.sql`: 8 real HTVTC programs + 8 demo documents (`is_demo = 1`) + 2 demo student accounts (`HTVTC2026` / `123456`, `SVDEMO01` / `1234`).
- `src/lib/types.ts`: Domain & API DTO types (`Program`, `DocumentPublic`, `DocumentAdmin`, `StudentProfile`, `SessionPayload`, `CoverInput`).
- `src/lib/crypto.ts`: `hashPin`, `verifyPin`, `signSession`, `verifySession`, `verifyBearerToken`.
- `src/lib/text.ts`: `normalizeSearchText`, `slugify`, `normalizeStudentCode`, `isValidPin`, `formatDobDisplay`, `parseDobToIso`, `defaultPinFromDob`.
- `src/lib/cover.ts`: `renderCoverSvg(input: CoverInput): string` — crisp 2:3 (`420x600`) Vietnamese academic book cover generator with 8 industry motifs and XML escaping.
- `src/middleware/auth.ts`: `optionalStudent`, `requireStudent` cookie middleware + cookie builders.
- `src/middleware/admin.ts`: `requireAdmin` Bearer token middleware.
- `src/routes/public.ts`: `GET /api/programs`, `GET /api/documents`, `GET /api/documents/:slug`, `GET /api/stats`, `GET /covers/:slug`.
- `src/routes/auth.ts`: `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/change-pin`.
- `src/routes/reader.ts`: `GET /api/documents/:slug/reader` (auth-gated embed URL + 10-minute deduped `view_pdf` logging).
- `src/routes/admin.ts`: Full `/api/admin/*` management API (programs, documents, cover upload, students import/reset, usage reports).
- `src/routes/pages.ts`: Lightweight SSR HTML shell for `/` and `/doc/:slug` with HTVTC branding.
- `src/index.ts`: Hono app composition, structured JSON request/error logging, static assets fallback, `ExportedHandler<Env>`.
- `public/app.css`, `public/app.js`, `public/demo/sample-giao-trinh.pdf`: Responsive academic UI + minimal valid sample PDF for demo records.
- `scripts/lib/api-client.mjs`, `scripts/generate-cover.mjs`, `scripts/sync-drive.mjs`, `scripts/import-students.mjs`, `scripts/export-report.mjs`, `scripts/generate-demo-pdf.mjs`: Agent CLI toolchain.
- `tests/core-crypto-cover.test.ts`, `tests/api-security-flow.test.ts`, `tests/admin-and-scripts.test.ts`: Lean 3-file core test suite.
- `docs/architecture.md`, `docs/operations.md`, `AGENTS.md`, `README.md`, `CHANGELOG.md`: Operational & project documentation.

---

### Task 1: Project Scaffold, D1 Schema, Seed Data & Core Utilities

**Files:**
- Create: `package.json`, `tsconfig.json`, `wrangler.jsonc`, `vitest.config.ts`, `.gitignore`
- Create: `migrations/0001_init.sql`, `seeds/0001_htvtc_demo.sql`
- Create: `src/lib/types.ts`, `src/lib/crypto.ts`, `src/lib/text.ts`, `src/lib/cover.ts`
- Test: `tests/core-crypto-cover.test.ts`

**Interfaces:**
- Consumes: Web Crypto API (`crypto.subtle`, `crypto.getRandomValues`)
- Produces:
  - `src/lib/types.ts`: `LevelCode`, `DocTypeCode`, `IconKey`, `ProgramRow`, `DocumentPublic`, `StudentProfile`, `SessionPayload`, `CoverInput`
  - `src/lib/crypto.ts`:
    - `hashPin(pin: string, iterations?: number): Promise<string>` -> `pbkdf2_sha256$<iter>$<saltHex>$<hashHex>`
    - `verifyPin(pin: string, storedHash: string): Promise<boolean>`
    - `isValidPinHash(hash: string): boolean`
    - `signSession(payload: SessionPayload, secret: string): Promise<string>`
    - `verifySession(token: string, secret: string): Promise<SessionPayload | null>`
    - `verifyBearerToken(provided: string | undefined, expected: string): Promise<boolean>`
  - `src/lib/text.ts`:
    - `normalizeSearchText(input: string): string`
    - `slugify(input: string): string`
    - `normalizeStudentCode(code: string): string`
    - `isValidPin(pin: string): boolean`
    - `parseDobToIso(dob: string): string | null`
    - `formatDobDisplay(isoDob: string): string`
    - `defaultPinFromDob(isoDob: string): string`
    - `escapeXml(input: string): string`
  - `src/lib/cover.ts`:
    - `renderCoverSvg(input: CoverInput): string`

- [ ] **Step 1: Create branch `feat/htvtc-elib-mvp`, project config files, D1 migration & demo seed**
  - Create `package.json` with dependencies `hono` and devDependencies `wrangler`, `typescript`, `vitest`, `@cloudflare/workers-types`, `better-sqlite3` (or `sql.js` / lightweight in-memory D1 test shim wrapping Node's built-in `node:sqlite` in Node 22 — check `node:sqlite` `DatabaseSync` availability for zero native-build friction!).
  - Create `wrangler.jsonc` with `name: "htvtc-elib"`, `main: "src/index.ts"`, current `compatibility_date`, `compatibility_flags: ["nodejs_compat"]`, `assets: { directory: "./public", binding: "ASSETS" }`, `d1_databases: [{ binding: "DB", database_name: "htvtc-elib-db", database_id: "TBD_AT_DEPLOY", migrations_dir: "migrations" }]`, and `observability: { enabled: true, logs: { enabled: true, head_sampling_rate: 1 }, traces: { enabled: true, head_sampling_rate: 0.1 } }`.
  - Run `npm install` and `npx wrangler types` to generate `worker-configuration.d.ts` (never hand-write `Env`).
  - Write `migrations/0001_init.sql` (all 4 tables + indexes from spec Section 5.1) and `seeds/0001_htvtc_demo.sql` (8 real HTVTC programs, 8 demo documents with `is_demo = 1`, 2 demo students `HTVTC2026` / PIN `123456` and `SVDEMO01` / PIN `1234`).

- [ ] **Step 2: Write failing tests in `tests/core-crypto-cover.test.ts`**
  - Test `normalizeSearchText("Điện công nghiệp - ĐHKK")` equals `"dien cong nghiep dhkk"` (Review Focus #1).
  - Test `hashPin("123456")` produces `pbkdf2_sha256$...` format, `verifyPin("123456", h)` is `true`, `verifyPin("654321", h)` is `false`.
  - Test `signSession` / `verifySession` round-trip returns payload, rejects tampered token and expired token.
  - Test `verifyBearerToken` returns `true` for exact match and `false` for wrong length / wrong token.
  - Test `renderCoverSvg` returns valid SVG (`viewBox="0 0 420 600"`), includes school name `TRƯỜNG CAO ĐẲNG CÔNG NGHỆ HÀ TĨNH`, properly escapes `&` and `<` in `"Kỹ thuật máy lạnh & ĐHKK <2026>"` (Review Focus #2).

- [ ] **Step 3: Run test to verify it fails**
  - Run: `npx vitest run tests/core-crypto-cover.test.ts`
  - Expected: FAIL (modules not created yet).

- [ ] **Step 4: Implement `src/lib/types.ts`, `src/lib/text.ts`, `src/lib/crypto.ts`, `src/lib/cover.ts`**
  - Implement PBKDF2-SHA256 (`100_000` default iterations, 16-byte random salt) and HMAC-SHA256 session tokens using Web Crypto API; use SHA-256 + `crypto.subtle.timingSafeEqual` in `verifyBearerToken`.
  - Implement Vietnamese accent + `đ`/`Đ` stripping in `normalizeSearchText`.
  - Implement `renderCoverSvg` with 8 tailored technical vector motifs (`electrical`, `mechatronics`, `automotive`, `hvac`, `welding`, `automation`, `mechanical`, `general`), line-wrapping for Vietnamese titles (up to 4 lines), and strict `escapeXml`.

- [ ] **Step 5: Run tests & typecheck, update `CHANGELOG.md`, commit**
  - Run: `npx vitest run tests/core-crypto-cover.test.ts && npx tsc --noEmit`
  - Expected: PASS (0 errors).
  - Commit on branch `feat/htvtc-elib-mvp`.

---

### Task 2: Public Catalog, Cover Serving, Student Auth & PDF Reader Gate

**Files:**
- Create: `src/middleware/auth.ts`, `src/middleware/admin.ts`
- Create: `src/routes/public.ts`, `src/routes/auth.ts`, `src/routes/reader.ts`, `src/index.ts`
- Create: `tests/helpers/mock-d1.ts` (lightweight SQLite-backed D1 mock executing real `migrations/0001_init.sql` via Node 22 `node:sqlite`)
- Test: `tests/api-security-flow.test.ts`

**Interfaces:**
- Consumes: `src/lib/{types,crypto,text,cover}.ts`, `Env` from `worker-configuration.d.ts`
- Produces:
  - `src/index.ts`: `createApp()` (exported for tests) and default `ExportedHandler<Env>`
  - `src/middleware/auth.ts`: `SESSION_COOKIE_NAME`, `optionalStudent`, `requireStudent`, `buildSessionCookie`, `buildClearSessionCookie`
  - `src/middleware/admin.ts`: `requireAdmin`
  - Public routes: `GET /api/programs`, `GET /api/documents`, `GET /api/documents/:slug`, `GET /api/stats`, `GET /covers/:slug`
  - Auth routes: `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/change-pin`
  - Reader route: `GET /api/documents/:slug/reader`

- [ ] **Step 1: Write failing tests in `tests/api-security-flow.test.ts` and `tests/helpers/mock-d1.ts`**
  - Test `GET /api/documents` & `GET /api/documents/:slug` return metadata, cover URL, program info, and **NEVER contain `drive_file_id`** (verify `"drive_file_id"` and the actual Drive ID string do not appear anywhere in response text).
  - Test `GET /api/documents?q=dien%20cong%20nghiep` matches `Điện công nghiệp` document; filtering by `program`, `level`, `doc_type` works; unpublished drafts (`is_published = 0`) are hidden from public endpoints.
  - Test `GET /api/documents/:slug/reader` returns `401` when unauthenticated.
  - Test `POST /api/auth/login` normalizes `" htvtc2026 "` (Review Focus #3), sets `HttpOnly; SameSite=Lax` cookie, logs `login` in `access_logs`, and unlocks `GET /api/documents/:slug/reader` returning `https://drive.google.com/file/d/<id>/preview` (or `/demo/sample-giao-trinh.pdf` for `is_demo = 1`).
  - Test reader view-count deduplication: two consecutive `GET /api/documents/:slug/reader` calls within 10 minutes by the same student increment `view_count` and insert `access_logs` only once.
  - Test brute-force lockout (Review Focus #3): 5 wrong PIN attempts lock the account for 15 minutes (`429` even with correct PIN on attempt 6); a correct PIN on attempt 3 resets `failed_attempts = 0`.
  - Test `POST /api/auth/change-pin` rejects non-4–6 digit PINs (`400`) and updates `pin_hash` so login succeeds with the new PIN.
  - Test `GET /covers/:slug` returns fallback SVG with `Content-Type: image/svg+xml`, `X-Content-Type-Options: nosniff`, safe CSP, and `Cache-Control` (Review Focus #5).

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx vitest run tests/api-security-flow.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement `src/middleware/{auth,admin}.ts`, `src/routes/{public,auth,reader}.ts`, `src/index.ts`**
  - Enforce explicit column projections on all public queries (`SELECT d.id, d.slug, ...` — never `SELECT *` on `documents`).
  - Use `ctx.waitUntil` or awaited batch D1 statements cleanly with zero floating promises.
  - Emit structured JSON logs on errors and auth events; return explicit JSON errors (no `passThroughOnException`).

- [ ] **Step 4: Run tests & typecheck, update `CHANGELOG.md`, commit**
  - Run: `npx vitest run tests/core-crypto-cover.test.ts tests/api-security-flow.test.ts && npx tsc --noEmit`
  - Expected: PASS.
  - Commit on branch `feat/htvtc-elib-mvp`.

---

### Task 3: Agent Admin API (CRUD, Cover Upload, Bulk Student Import, Accreditation Reports)

**Files:**
- Create: `src/routes/admin.ts`
- Modify: `src/index.ts` (mount `/api/admin`)
- Test: `tests/admin-and-scripts.test.ts`

**Interfaces:**
- Consumes: `src/middleware/admin.ts`, `src/lib/{crypto,text,cover,types}.ts`
- Produces:
  - `GET/POST /api/admin/programs`, `PUT/DELETE /api/admin/programs/:id`
  - `GET/POST /api/admin/documents`, `PUT/DELETE /api/admin/documents/:id`, `DELETE /api/admin/documents?demo=true`
  - `PUT /api/admin/documents/:id/cover` (accepts raw image body or JSON `{ mime, data }`, max 200 KB, allowed MIME `image/svg+xml|image/webp|image/png|image/jpeg`, bumps `cover_version`)
  - `GET /api/admin/students`, `POST /api/admin/students/import` (payload `{ students: [...], overwrite_pin?: boolean }`), `POST /api/admin/students/:code/reset-pin`
  - `GET /api/admin/reports/usage?from=&to=&format=csv|json`

- [ ] **Step 1: Write failing API tests in `tests/admin-and-scripts.test.ts`**
  - Test `/api/admin/*` rejects missing or wrong Bearer token (`401`).
  - Test document CRUD + `DELETE /api/admin/documents?demo=true` removes only `is_demo = 1` rows.
  - Test `PUT /api/admin/documents/:id/cover` stores SVG and WebP/PNG covers, increments `cover_version`, rejects > 200 KB with `413`, and rejects `text/html` with `400` (Review Focus #5).
  - Test `POST /api/admin/students/import`:
    - Inserts new students with `pin_hash` or plaintext `pin` (and rejects > 25 plaintext-PIN rows with `400` to respect Workers Free CPU limit — Review Focus #4).
    - Incremental upsert updates `full_name`, `dob`, `class_name` of existing students while **preserving existing `pin_hash`** unless `overwrite_pin: true`.
    - Does NOT deactivate other students not in the batch.
  - Test `POST /api/admin/students/:code/reset-pin` resets PIN and clears `failed_attempts` / `locked_until`.
  - Test `GET /api/admin/reports/usage?format=json` and `format=csv` return totals (`total_logins`, `total_views`, by-program breakdown, top documents, and CSV export with UTF-8 BOM for Vietnamese Excel).

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx vitest run tests/admin-and-scripts.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement `src/routes/admin.ts` and mount in `src/index.ts`**
  - Validate cover payload size before storing; validate `drive_file_id` is present when `is_demo = 0`.
  - Recompute `search_text` automatically on every document create/update.
  - Use `env.DB.batch(...)` for atomic bulk student upserts (`ON CONFLICT(student_code) DO UPDATE ...`).

- [ ] **Step 4: Run tests & typecheck, update `CHANGELOG.md`, commit**
  - Run: `npx vitest run && npx tsc --noEmit`
  - Expected: PASS.
  - Commit on branch `feat/htvtc-elib-mvp`.

---

### Task 4: Academic Web UI (Catalog, Detail, Inline Login & PDF Reader) + Demo PDF

**Files:**
- Existing asset: `public/logo-htvtc.png` (official HTVTC school logo from `htvtc.edu.vn`)
- Create: `src/routes/pages.ts`, `public/app.css`, `public/app.js`, `scripts/generate-demo-pdf.mjs`, `public/demo/sample-giao-trinh.pdf`
- Modify: `src/index.ts` (mount SSR pages `/` and `/doc/:slug`, serve static assets cleanly)
- Modify: `tests/api-security-flow.test.ts` (add 2 quick SSR page assertions: `/` renders HTVTC catalog & `/doc/:slug` does not leak `drive_file_id`)

**Interfaces:**
- Consumes: `/api/programs`, `/api/documents`, `/api/documents/:slug`, `/api/documents/:slug/reader`, `/api/stats`, `/api/auth/*`, `/covers/:slug`, `/logo-htvtc.png`
- Produces:
  - `GET /` — SSR HTML page for HTVTC ELIB catalog (header with official HTVTC logo & identity, search input, accreditation stats bar, program pills with counts, level/type filters, responsive 2:3 book-cover grid, pagination, student login/profile/change-PIN modal).
  - `GET /doc/:slug` — SSR HTML detail page (large 2:3 cover, full academic metadata, inline MSV+PIN login gate when logged out, Google Drive `<iframe>` reader with fullscreen toggle when logged in, related documents in same program).
  - `public/demo/sample-giao-trinh.pdf` — compact valid PDF (~5–15 KB) generated deterministically for `is_demo = 1` records.

- [ ] **Step 1: Invoke `modern-web-guidance` skill before designing UI/UX**
  - Call `lookup_skill("modern-web-guidance")` (or `web-app-development` only if unavailable in the session) and follow its UI/UX principles for layout rhythm, visual hierarchy, typography, micro-interactions, and responsive accessibility.

- [ ] **Step 2: Generate valid sample PDF (`scripts/generate-demo-pdf.mjs` → `public/demo/sample-giao-trinh.pdf`)**
  - Run `node scripts/generate-demo-pdf.mjs` and verify `%PDF-1.4` header & non-empty file < 30 KB.

- [ ] **Step 3: Implement `src/routes/pages.ts`, `public/app.css`, `public/app.js` and mount in `src/index.ts`**
  - Apply the official HTVTC logo color system (`--brand-primary: #272996`, `--brand-primary-dark: #1B1D6E`, `--brand-primary-soft: #2D3093`, `--brand-sky: #8CD7F9`, `--brand-sky-tint: #EEF8FE`, `--brand-gold: #F5C400`, `--brand-red: #D91E2A`, crisp light canvas `#F8FAFC` / `#FFFFFF`, ink `#0F172A` / `#475569`) paired with `public/logo-htvtc.png` in the navbar/footer and Vietnamese-first typography (`Be Vietnam Pro` / system sans fallback).
  - Style the 2:3 book covers with subtle physical book-spine depth, refined hover elevation, clean filter pills, crisp skeleton/empty states, and frictionless mobile-first navigation.
  - Ensure all HTML interpolation in `pages.ts` uses strict HTML escaping and NEVER injects `drive_file_id` into SSR markup.
  - On `/doc/:slug`, when a guest logs in via the inline MSV+PIN form, immediately fetch `/api/documents/:slug/reader` and mount the `<iframe>` without losing scroll/page context.

- [ ] **Step 4: Add lean SSR assertions & verify full suite + local `wrangler` dry-run bundle**
  - Run: `npx vitest run && npx tsc --noEmit && npx wrangler deploy --dry-run --outdir dist`
  - Expected: All tests PASS, TypeScript clean, Wrangler bundle builds cleanly.
  - Update `CHANGELOG.md` and commit on branch `feat/htvtc-elib-mvp`.

---

### Task 5: Agent CLI Scripts (`sync-drive`, `generate-cover`, `import-students`, `export-report`) & Complete Docs

**Files:**
- Create: `scripts/lib/api-client.mjs`
- Create: `scripts/generate-cover.mjs`
- Create: `scripts/sync-drive.mjs`
- Create: `scripts/import-students.mjs`
- Create: `scripts/export-report.mjs`
- Create: `docs/architecture.md`, `docs/operations.md`
- Modify: `README.md`, `AGENTS.md`, `CHANGELOG.md`, `package.json` (add npm scripts)
- Modify: `tests/admin-and-scripts.test.ts` (add lean unit tests for Drive path/tag parser & CSV student parser)

**Interfaces:**
- Consumes: `/api/admin/*`, local `gdrive` CLI (`gdrive readonly tree/ls/permissions --json`), `src/lib/cover.ts` (or shared SVG generator helper)
- Produces:
  - `scripts/generate-cover.mjs`: `--all` | `--id <docId>` | `--id <docId> --file <path/to/image>`
  - `scripts/sync-drive.mjs`: `--folder <id>` (default `1DmKyFjv3ThXey7BFmyIk2HOPqZ6WotDC`), `--dry-run`, `--unpublish-missing`, `--share-public` (only when explicitly requested); exports pure parser `parseDriveEntry(relativePath, fileName)` for testing.
  - `scripts/import-students.mjs`: `--file <students.csv>`, `--overwrite-pin`, `--dry-run`; parses CSV, generates `DDMMYY` default PIN when missing, hashes PBKDF2-SHA256 locally in Node.js, uploads in batches of 100; exports `parseStudentsCsv(csvText)` for testing.
  - `scripts/export-report.mjs`: `--from YYYY-MM-DD`, `--to YYYY-MM-DD`, `--format md|csv`, `--out <path>`.

- [ ] **Step 1: Add failing parser unit tests to `tests/admin-and-scripts.test.ts`**
  - Test `parseDriveEntry("Điện công nghiệp/[TC] Trang bị điện.pdf")` extracts program `"Điện công nghiệp"`, `level = "trung_cap"`, `doc_type = "giao_trinh"`, clean title `"Trang bị điện"`.
  - Test `parseDriveEntry("Cơ điện tử/Cao đẳng/[CTDT] Chương trình đào tạo.pdf")` extracts `level = "cao_dang"`, `doc_type = "chuong_trinh"`.
  - Test `parseStudentsCsv` handles UTF-8 BOM, missing `pin` column (derives `DDMMYY` from `15/08/2006` → `"150806"`), normalizes `student_code`, and reports malformed rows cleanly.

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx vitest run tests/admin-and-scripts.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Implement all 5 Agent CLI scripts and update `docs/`, `README.md`, `AGENTS.md`**
  - Make `scripts/sync-drive.mjs` check `gdrive auth status` upfront, inspect permissions via `gdrive readonly permissions <id> --json`, import unshared files as `is_published = 0` with clear warnings, auto-generate SVG covers for newly synced documents, and never overwrite manual metadata edits on re-sync.
  - Document exact commands and workflows in `AGENTS.md`, `docs/architecture.md`, `docs/operations.md`, and `README.md`.

- [ ] **Step 4: Run full test suite & typecheck, update `CHANGELOG.md`, commit**
  - Run: `npx vitest run && npx tsc --noEmit`
  - Expected: PASS.
  - Commit on branch `feat/htvtc-elib-mvp`.

---

### Task 6: Cloudflare Provisioning, Deploy (`htvtc-elib.tiepht.workers.dev` + `elib.htvtc.edu.vn`), PR & Live Smoke Check

**Files:**
- Modify: `wrangler.jsonc` (fill real `database_id` after creating D1 `htvtc-elib-db`)
- Modify: `CHANGELOG.md` (record v1.0.0 release & live deployment URLs)

**Interfaces:**
- Consumes: Built bundle from `wrangler deploy --dry-run --outdir dist` + `public/` assets, `migrations/0001_init.sql`, `seeds/0001_htvtc_demo.sql`, Cloudflare MCP `execute` tool.
- Produces:
  - Live Cloudflare D1 database `htvtc-elib-db` migrated and seeded with HTVTC programs, demo books (with generated SVG covers), and demo student accounts.
  - Live Worker `htvtc-elib` at `https://htvtc-elib.tiepht.workers.dev` AND `https://elib.htvtc.edu.vn` with `SESSION_SECRET` and `ADMIN_API_TOKEN` stored as Workers Secrets (never committed to Git).
  - Merged PR on `kn3112/htvtc-elib` with self-review summary.

- [ ] **Step 1: Provision D1 `htvtc-elib-db` and apply schema + seed via Cloudflare MCP**
  - Create D1 database `htvtc-elib-db` on account `d991697d6cddbd3e8d0c36515087f35c`.
  - Update `database_id` in `wrangler.jsonc` and run `npx wrangler types`.
  - Execute `migrations/0001_init.sql` and `seeds/0001_htvtc_demo.sql` on remote D1.

- [ ] **Step 2: Build Worker bundle + upload Static Assets + deploy Worker + set Secrets + attach `elib.htvtc.edu.vn`**
  - Bundle with `npx wrangler deploy --dry-run --outdir dist`.
  - Upload `public/` assets via Workers `assets-upload-session`, deploy `htvtc-elib` Worker with D1 binding `DB`, `ASSETS` binding, `nodejs_compat`, and observability logs+traces enabled.
  - Generate cryptographically random `SESSION_SECRET` and `ADMIN_API_TOKEN` and store them as Workers Secrets via Cloudflare API (save local `.env` gitignored if needed for running `scripts/generate-cover.mjs --all`, never commit secrets).
  - Enable `htvtc-elib.tiepht.workers.dev` subdomain and attach Workers Custom Domain `elib.htvtc.edu.vn` (zone `9c70e920559ce1f5539347e15dc4ce2b`).
  - Run `node scripts/generate-cover.mjs --all` against the live Admin API so all seeded books have stored SVG covers in D1.

- [ ] **Step 3: Live end-to-end smoke verification**
  - Verify `https://htvtc-elib.tiepht.workers.dev` and `https://elib.htvtc.edu.vn`:
    - `GET /` returns `200` with HTVTC catalog HTML and covers (`GET /covers/<slug>` → `200 image/svg+xml`).
    - `GET /api/documents` returns seeded books with **zero** `drive_file_id` leaked.
    - `GET /api/documents/<slug>/reader` returns `401` before login.
    - `POST /api/auth/login` with demo account (`HTVTC2026` / `123456`) returns `200` + cookie, and subsequent `GET /api/documents/<slug>/reader` returns `200` + readable PDF URL.
    - `GET /api/admin/reports/usage` with Bearer token records the smoke-test login & view.

- [ ] **Step 4: Final self-check, update `CHANGELOG.md`, push branch, create PR, self-review & merge to `main`**
  - Run `npx vitest run && npx tsc --noEmit` and check `git status` / `git diff` (ensure zero secrets in repo).
  - Push `feat/htvtc-elib-mvp`, create PR via `gh pr create`, post concise self-review check summary, merge PR to `main`, and verify clean `main` branch.
