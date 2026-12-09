# Changelog

Mọi thay đổi đáng chú ý của dự án **HTVTC ELIB** đều được ghi nhận tại đây theo chuẩn [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/).

## [Unreleased]

### Added
- Khởi tạo repository GitHub `kn3112/htvtc-elib`.
- Bổ sung tài liệu thiết kế hệ thống đã phê duyệt (`docs/superpowers/specs/2026-12-09-htvtc-elib-design.md`).
- Bổ sung kế hoạch triển khai chi tiết 6 giai đoạn (`docs/superpowers/plans/2026-12-09-htvtc-elib.md`).
- Thiết lập tài liệu nền tảng `README.md`, `AGENTS.md` và `CHANGELOG.md`.
- Lưu logo chính thức của Trường CĐ Công nghệ Hà Tĩnh (`public/logo-htvtc.png`), trích xuất bảng màu nhận diện từ logo (`#272996`, `#8CD7F9`, `#F5C400`, `#D91E2A`) và bổ sung yêu cầu áp dụng skill `modern-web-guidance` cho Task 4 trong thiết kế & kế hoạch triển khai.
- Khởi tạo khung dự án Cloudflare Workers + Hono + TypeScript (`package.json`, `tsconfig.json`, `wrangler.jsonc`, `vitest.config.ts`), schema D1 (`migrations/0001_init.sql`), dữ liệu mẫu 8 ngành nghề HTVTC + 8 giáo trình demo + 2 tài khoản sinh viên mẫu (`seeds/0001_htvtc_demo.sql`).
- Triển khai các module cốt lõi: chuẩn hóa tìm kiếm tiếng Việt kể cả `đ`/`Đ` (`src/lib/text.ts`), băm PIN PBKDF2-SHA256 & phiên HMAC-SHA256 & xác thực Bearer constant-time (`src/lib/crypto.ts`), bộ sinh ảnh bìa sách SVG 2:3 theo 8 ngành nghề (`src/lib/cover.ts`) kèm bộ test cốt lõi (`tests/core-crypto-cover.test.ts`).
