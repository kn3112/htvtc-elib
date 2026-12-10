# Changelog

Mọi thay đổi đáng chú ý của dự án **HTVTC ELIB** đều được ghi nhận tại đây theo chuẩn [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/).

## [1.0.2] - 2026-12-09

### Added
- Thiết kế ảnh Open Graph chuẩn `1200×630` mang nhận diện Trường CĐ Công nghệ Hà Tĩnh (`public/og-image.jpg`) và gắn đầy đủ thẻ `og:*` + `twitter:card` trên trang chủ & trang chi tiết tài liệu (`src/routes/pages.ts`) để hiển thị thẻ chia sẻ link sắc nét trên Zalo, Facebook, Messenger, Telegram.

## [1.0.1] - 2026-12-09

### Changed
- Bỏ toàn bộ nhãn/ghi chú "Mẫu kiểm thử" / "Tài liệu mẫu kiểm thử" trên thẻ sách, trang chi tiết và trình đọc (`src/routes/pages.ts`, `public/app.js`).
- Cập nhật dòng phụ chân trang thành **"Thư viện Giáo trình & Học liệu Điện tử"**.
- Chỉnh gọn nội dung khối đăng nhập trên trang xem tài liệu: đổi tiêu đề thành **"Đăng nhập để đọc toàn văn tài liệu"**, nội dung thành **"Để xem nội dung, vui lòng đăng nhập bằng Mã sinh viên và mã PIN đã được cấp."**, và bỏ gợi ý tài khoản/PIN kiểm định trên giao diện công khai.

## [1.0.0] - 2026-12-09

### Added
- Khởi tạo repository GitHub `kn3112/htvtc-elib`.
- Bổ sung tài liệu thiết kế hệ thống đã phê duyệt (`docs/superpowers/specs/2026-12-09-htvtc-elib-design.md`).
- Bổ sung kế hoạch triển khai chi tiết 6 giai đoạn (`docs/superpowers/plans/2026-12-09-htvtc-elib.md`).
- Thiết lập tài liệu nền tảng `README.md`, `AGENTS.md` và `CHANGELOG.md`.
- Lưu logo chính thức của Trường CĐ Công nghệ Hà Tĩnh (`public/logo-htvtc.png`), trích xuất bảng màu nhận diện từ logo (`#272996`, `#8CD7F9`, `#F5C400`, `#D91E2A`) và bổ sung yêu cầu áp dụng skill `modern-web-guidance` cho Task 4 trong thiết kế & kế hoạch triển khai.
- Khởi tạo khung dự án Cloudflare Workers + Hono + TypeScript (`package.json`, `tsconfig.json`, `wrangler.jsonc`, `vitest.config.ts`), schema D1 (`migrations/0001_init.sql`), dữ liệu mẫu 8 ngành nghề HTVTC + 8 giáo trình demo + 2 tài khoản sinh viên mẫu (`seeds/0001_htvtc_demo.sql`).
- Triển khai các module cốt lõi: chuẩn hóa tìm kiếm tiếng Việt kể cả `đ`/`Đ` (`src/lib/text.ts`), băm PIN PBKDF2-SHA256 & phiên HMAC-SHA256 & xác thực Bearer constant-time (`src/lib/crypto.ts`), bộ sinh ảnh bìa sách SVG 2:3 theo 8 ngành nghề (`src/lib/cover.ts`) kèm bộ test cốt lõi (`tests/core-crypto-cover.test.ts`).
- Triển khai API danh mục công khai & phục vụ ảnh bìa (`/api/programs`, `/api/documents`, `/api/documents/:slug`, `/api/stats`, `/covers/:slug` với `nosniff`, CSP an toàn cho SVG và cache `immutable`), bảo đảm tuyệt đối không lộ `drive_file_id` cho khách chưa đăng nhập.
- Triển khai xác thực sinh viên bằng cookie `HttpOnly` ký HMAC-SHA256 không cần KV (`/api/auth/login`, `/logout`, `/me`, `/change-pin`), khóa tạm 15 phút sau 5 lần sai PIN, và cổng đọc PDF (`/api/documents/:slug/reader`) chống đếm trùng lượt đọc trong 10 phút (`tests/api-security-flow.test.ts`).
- Triển khai đầy đủ Admin API bảo vệ bằng Bearer token constant-time (`/api/admin/programs`, `/api/admin/documents`, `DELETE ?demo=true`, `PUT /documents/:id/cover` kiểm tra MIME và giới hạn 200 KB, `POST /students/import` nạp cộng dồn giữ nguyên PIN cũ & giới hạn CPU Workers Free, `POST /students/:code/reset-pin`, và báo cáo kiểm định `/reports/usage` JSON/CSV UTF-8 BOM) kèm bộ test (`tests/admin-and-scripts.test.ts`).
- Xây dựng giao diện web học thuật HTVTC ELIB (`src/routes/pages.ts`, `public/app.css`, `public/app.js`) bám sát bảng màu logo chính thức (`#272996`, `#8CD7F9`, `#F5C400`, `#D91E2A`), áp dụng chuẩn Modern Web Guidance (`<dialog closedby="any">` kèm fallback Safari, kiểm tra hợp lệ sau tương tác `:user-invalid` đồng bộ `aria-invalid`, tối ưu `fetchpriority`/`loading="lazy"` cho ảnh bìa 2:3), đăng nhập nội tuyến mở khung đọc PDF tại chỗ, và tạo file PDF mẫu kiểm thử (`public/demo/sample-giao-trinh.pdf`).
- Hoàn thiện bộ công cụ CLI cho Agent vận hành (`scripts/lib/api-client.mjs`, `scripts/generate-cover.mjs`, `scripts/sync-drive.mjs`, `scripts/import-students.mjs`, `scripts/export-report.mjs`) kèm unit test cho bộ phân tích đường dẫn Drive và CSV sinh viên.
- Hoàn thiện đầy đủ tài liệu dự án (`docs/architecture.md`, `docs/operations.md`, `README.md`, `AGENTS.md`).
- Triển khai thực tế lên Cloudflare Workers Free (`https://htvtc-elib.tiepht.workers.dev`), gắn Custom Domain chính thức `https://elib.htvtc.edu.vn`, khởi tạo & nạp dữ liệu mẫu Cloudflare D1 (`htvtc-elib-db`), tạo toàn bộ ảnh bìa SVG 2:3 trên D1 và nghiệm thu smoke-test đầu-cuối.
