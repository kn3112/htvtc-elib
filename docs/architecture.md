# Kiến trúc Hệ thống HTVTC ELIB

## 1. Tổng quan hạ tầng (Cloudflare Free 0 đồng)

HTVTC ELIB vận hành trọn gói trên **1 Cloudflare Worker duy nhất (`htvtc-elib`)** kết hợp **Workers Static Assets** và **Cloudflare D1 (SQLite)** — **không dùng KV, không dùng R2, không dùng tính năng trả phí**.

```text
Người dùng / Đoàn kiểm định
   │
   ├─ https://elib.htvtc.edu.vn  (Workers Custom Domain, zone htvtc.edu.vn)
   └─ https://htvtc-elib.tiepht.workers.dev
         │
         ▼
   Cloudflare Worker (Hono + TypeScript)
   ├── Static Assets (public/: logo-htvtc.png, app.css, app.js, demo PDF)
   ├── SSR Pages (GET /, GET /doc/:slug)
   ├── Public Catalog & Cover CDN (GET /api/programs, /api/documents, /covers/:slug)
   ├── Student Auth & PDF Gate (POST /api/auth/*, GET /api/documents/:slug/reader)
   └── Bearer Admin API (/api/admin/*) ◄── Agent CLI Scripts (scripts/*.mjs)
         │
         ▼
   Cloudflare D1 (htvtc-elib-db)
   ├── programs (8 ngành/nghề HTVTC)
   ├── documents (metadata + cover_data + drive_file_id)
   ├── students (PBKDF2-SHA256 pin_hash + lockout)
   └── access_logs (minh chứng đăng nhập & lượt đọc kiểm định)
```

## 2. Thiết kế bảo mật

1. **Không rò rỉ `drive_file_id`:**
   - Mọi truy vấn công khai (`/api/documents`, `/api/documents/:slug`, SSR `/` và `/doc/:slug`) đều dùng câu `SELECT` liệt kê cột tường minh, tuyệt đối không lấy `drive_file_id`.
   - Chỉ sau khi xác thực cookie phiên hợp lệ, `GET /api/documents/:slug/reader` mới trả `embed_url` (`https://drive.google.com/file/d/{drive_file_id}/preview` cho tài liệu thật, hoặc `/demo/sample-giao-trinh.pdf` cho tài liệu mẫu).
2. **Xác thực sinh viên không cần KV (Stateless HMAC-SHA256):**
   - Mã PIN 4–6 chữ số được băm bằng **PBKDF2-SHA256** (100.000 vòng lặp, salt ngẫu nhiên 16 byte) qua Web Crypto API.
   - Cookie phiên `htvtc_elib_session` có cờ `HttpOnly; Secure; SameSite=Lax`, thời hạn 7 ngày, ký HMAC-SHA256 bằng Workers Secret `SESSION_SECRET`.
   - Chống dò PIN: sai 5 lần liên tiếp khóa `student_code` trong 15 phút (`failed_attempts`, `locked_until` trong D1).
3. **Bảo vệ Admin API & Ảnh bìa:**
   - Mọi endpoint `/api/admin/*` yêu cầu header `Authorization: Bearer <ADMIN_API_TOKEN>`, kiểm tra bằng SHA-256 + `crypto.subtle.timingSafeEqual`.
   - `PUT /api/admin/documents/:id/cover` giới hạn dung lượng ≤ 200 KB (`413`) và chỉ cho phép MIME `image/svg+xml`, `image/webp`, `image/png`, `image/jpeg` (`400`).
   - `GET /covers/:slug` trả header `X-Content-Type-Options: nosniff`, `Cache-Control: public, max-age=604800, immutable`, `ETag`, và `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; script-src 'none'; sandbox` đối với SVG.

## 3. Tối ưu hạn mức Cloudflare Free

- **D1 Indexing:** Đánh index cho `(is_published, program_id)`, `(is_published, level)`, `(is_published, doc_type)`, `(is_published, updated_at DESC)`, `(drive_file_id)` và `access_logs(created_at DESC)` để tránh full-table scan.
- **Giới hạn CPU 10ms/request khi nạp sinh viên hàng loạt:** `scripts/import-students.mjs` thực hiện băm PBKDF2-SHA256 cục bộ trên Node.js và gửi `pin_hash` theo từng batch 100 sinh viên (API chặn batch plaintext PIN > 25 dòng).
- **Chống đếm trùng lượt đọc:** Cùng một sinh viên mở cùng một tài liệu trong vòng 10 phút chỉ ghi 1 dòng `view_pdf` và cộng `view_count` 1 lần.
