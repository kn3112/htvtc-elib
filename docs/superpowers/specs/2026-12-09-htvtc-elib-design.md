# Thiết kế Hệ thống: Thư viện Điện tử Trường Cao đẳng Công nghệ Hà Tĩnh (HTVTC ELIB)

- **Ngày tạo:** 2026-12-09
- **Trạng thái:** Đã phê duyệt (Approved)
- **Repository GitHub:** `kn3112/htvtc-elib` (`https://github.com/kn3112/htvtc-elib`)
- **Tên miền chính thức:** `elib.htvtc.edu.vn` *(đã xác minh zone `htvtc.edu.vn` đang `active` sẵn trên tài khoản Cloudflare `tiepht@gmail.com` — gắn trực tiếp Workers Custom Domain hoàn toàn miễn phí)*
- **Cloudflare Workers URL:** `htvtc-elib.tiepht.workers.dev` (Account: `Tiepht@gmail.com's Account`)
- **Kho Google Drive liên kết:** Thư mục `HTVTC ELIB` (`id: 1DmKyFjv3ThXey7BFmyIk2HOPqZ6WotDC`, hiện đang trống và quyền riêng tư)

---

## 1. Mục đích & Bối cảnh (Intent & Why)

Xây dựng web app **Thư viện điện tử** cho **Trường Cao đẳng Công nghệ Hà Tĩnh (HTVTC)** với mục tiêu trước mắt là **phục vụ công tác kiểm định chất lượng cơ sở giáo dục nghề nghiệp** (đáp ứng Tiêu chí 4 – Chương trình, giáo trình và Tiêu chí 5 – Cơ sở vật chất, thiết bị đào tạo và thư viện theo Thông tư 15/2017/TT-BLĐTBXH).

Đoàn đánh giá ngoài khi mở `elib.htvtc.edu.vn` cần nhìn thấy ngay một thư viện điện tử gọn gàng, mang nhận diện chính quy của nhà trường, danh mục giáo trình sắp xếp rõ theo ngành/nghề đào tạo, mỗi cuốn có ảnh bìa đồng bộ đẹp mắt, và khi đăng nhập bằng tài khoản sinh viên thì đọc được ngay toàn văn PDF nhúng từ Google Drive — đồng thời có số liệu thống kê & nhật ký truy cập thật để làm minh chứng sử dụng.

Hệ thống đặt ưu tiên cao nhất vào sự **tối giản tuyệt đối**: vận hành 0 đồng trên **Cloudflare Free**, **không dùng KV**, không làm giao diện Web Admin rườm rà, mà thiết kế để **Agent có thể quản lý toàn bộ dữ liệu và trực tiếp tạo/cập nhật ảnh bìa (cover)**.

---

## 2. Mục tiêu, Phi mục tiêu & Điều cần tránh

### Mục tiêu (Goals)
1. **Công khai danh mục cho khách và đoàn kiểm định:** Người chưa đăng nhập vào trang vẫn duyệt được toàn bộ danh mục theo ngành/nghề, trình độ, loại tài liệu, tìm kiếm nhanh, xem ảnh bìa (cover) và xem trang thông tin cơ bản của từng giáo trình.
2. **Kiểm soát đọc PDF bằng tài khoản sinh viên tối giản:** Chỉ sau khi đăng nhập bằng **Mã sinh viên + mã PIN/mật khẩu 4–6 số**, server mới cung cấp link nhúng đọc PDF từ Google Drive.
3. **Hồ sơ sinh viên gọn nhẹ:** Lưu đúng các trường cần thiết gồm mã sinh viên, họ tên, ngày sinh, lớp và mã PIN (băm an toàn); cho phép sinh viên xem hồ sơ và tự đổi PIN 4–6 số.
4. **Agent tạo được ảnh cover đẹp theo ngành/nghề/môn:** Có công cụ sẵn để Agent tạo ảnh bìa chuẩn tỷ lệ sách (2:3), hiển thị tiếng Việt có dấu chuẩn xác, đồng bộ màu sắc & biểu tượng theo từng ngành nghề/môn học; đồng thời hỗ trợ tải lên ảnh bìa tùy biến (PNG/WebP/SVG) khi Agent tạo bằng công cụ ảnh hoặc dùng ảnh bìa thật.
5. **Quản lý toàn bộ qua Agent không cần deploy lại web:** Agent có thể đồng bộ tài liệu từ thư mục Drive `HTVTC ELIB`, thêm/sửa/ẩn giáo trình, tạo & cập nhật ảnh bìa, nạp danh sách sinh viên hàng loạt từ CSV/Excel, đặt lại PIN, và xuất báo cáo minh chứng lượt truy cập trực tiếp vào database.
6. **Chạy hoàn toàn miễn phí trên Cloudflare Free:** Không phát sinh phí, không dùng KV, không yêu cầu bật R2.
7. **Quản trị mã nguồn & nhật ký minh bạch trên GitHub (`kn3112/htvtc-elib`):** Đầy đủ tài liệu (`README.md`, `AGENTS.md`, `docs/`, `CHANGELOG.md`), mọi thay đổi đều ghi nhật ký, làm việc qua nhánh/commit/PR gọn gàng, kiểm thử tập trung vào các điểm cốt lõi (giảm thiểu bước test thừa).

### Phi mục tiêu (Non-Goals)
- Không xây dựng giao diện Web Admin CRUD đầy đủ cho quản trị viên (mọi tác vụ quản trị thực hiện qua Agent / CLI / Admin API).
- Không mở đăng ký tài khoản tự do cho khách (tài khoản do nhà trường/Agent cấp theo danh sách sinh viên + tài khoản demo kiểm định).
- Không lưu trữ file PDF thật trên Cloudflare hay proxy tải/stream PDF thật qua Workers.
- Không làm hệ thống mượn-trả sách giấy, bình luận, đánh giá sao, hay tìm kiếm toàn văn bên trong nội dung PDF.

### Điều cần tránh (Anti-Goals)
- Chặn toàn bộ trang chủ bằng màn hình đăng nhập khiến đoàn kiểm định không nhìn thấy kho giáo trình ngay khi mở link.
- Rò rỉ `drive_file_id` hoặc link Google Drive trong HTML/JSON trả về cho khách chưa đăng nhập.
- Xuất bản các tài liệu chưa mở quyền chia sẻ trên Drive khiến người đọc bấm vào gặp màn hình "Yêu cầu quyền truy cập" của Google.
- Ảnh bìa bị lỗi font tiếng Việt, vỡ khung trên điện thoại, hoặc phải thiết kế thủ công từng cuốn.
- Phụ thuộc Cloudflare KV, R2 hoặc tính năng trả phí của Cloudflare Workers Paid.

---

## 3. Ràng buộc kỹ thuật & Vận hành (Constraints)

1. **Hạ tầng Cloudflare Free:**
   - **Cloudflare Workers** (Free: 100.000 requests/ngày, giới hạn CPU 10 ms/request) kết hợp **Workers Static Assets** (miễn phí phục vụ tài nguyên tĩnh).
   - **Workers Custom Domain:** Gắn trực tiếp `elib.htvtc.edu.vn` vào Worker `htvtc-elib` (zone `htvtc.edu.vn` đã `active` trên cùng tài khoản Cloudflare `tiepht@gmail.com`).
   - **Cloudflare D1** (Free: 5.000.000 rows read/ngày, 100.000 rows written/ngày, 500 MB/database, tối đa 10 database).
   - **Không dùng Cloudflare KV.** Phiên đăng nhập dùng cookie `HttpOnly` ký chữ ký số HMAC-SHA256 không trạng thái (stateless).
   - **Không dùng R2:** Ảnh bìa lưu gọn trong D1 (SVG ~4–10 KB hoặc WebP/PNG nén ≤ 200 KB) và phục vụ qua `/covers/:slug?v=:version` kèm header `Cache-Control: public, max-age=604800, immutable` để trình duyệt và Cloudflare CDN cache lại.
2. **Ràng buộc Google Drive Embed:**
   - Trình đọc nhúng dùng URL chuẩn `https://drive.google.com/file/d/{drive_file_id}/preview`.
   - File PDF thật trên Google Drive cần được chia sẻ quyền **"Bất kỳ ai có đường liên kết — Người xem"** (có thể tắt quyền tải/in trên Drive).
   - Bước đăng nhập MSV + PIN kiểm soát trải nghiệm và ghi nhận sử dụng ở tầng web app, không chống tuyệt đối người đã đăng nhập tự tách link gốc Drive ra ngoài.
3. **Bảo mật cơ bản:**
   - PIN 4–6 chữ số (`^\d{4,6}$`) lưu bằng **PBKDF2-SHA256** kèm salt ngẫu nhiên trên Web Crypto API (không lưu plaintext).
   - Cookie phiên đăng nhập có thuộc tính `HttpOnly; Secure; SameSite=Lax`, ký HMAC-SHA256 bằng `SESSION_SECRET` (Workers Secret), thời hạn 7 ngày.
   - Chống dò PIN (brute-force) nhẹ: giới hạn 5 lần nhập sai liên tiếp theo `student_code`, khóa tạm 15 phút (lưu 2 cột `failed_attempts` và `locked_until` ngay trên bảng `students` trong D1).
   - Admin API cho Agent xác thực bằng header `Authorization: Bearer <ADMIN_API_TOKEN>` (Workers Secret), so sánh constant-time (`crypto.subtle.timingSafeEqual`).
4. **Chuẩn Cloudflare Workers:**
   - Thiết lập `compatibility_date` mới nhất tương thích runtime và `compatibility_flags: ["nodejs_compat"]`.
   - Bật `observability.enabled = true`, `observability.logs.enabled = true` và `observability.traces.enabled = true` kèm log JSON có cấu trúc.
   - Đánh index đầy đủ cho các cột lọc/truy vấn trong D1 nhằm tránh full-table scan vượt ngưỡng `rows_read` của gói Free.

---

## 4. Các phương án kiến trúc đã cân nhắc (Approaches)

| Phương án | Mô tả ngắn | Đánh đổi | Quyết định |
| :--- | :--- | :--- | :--- |
| **Hướng 1: Cloudflare Workers + Static Assets + D1 (SQLite Free)** | 1 Worker duy nhất phục vụ web + API; D1 lưu danh mục, giáo trình, ảnh bìa, sinh viên và nhật ký truy cập; phiên đăng nhập bằng signed cookie (không KV); Agent quản lý trực tiếp qua Admin API/CLI. | Cần khởi tạo thêm 1 database D1 (miễn phí, làm 1 lần). Đổi lại có số liệu lượt xem & log thật cho kiểm định, đổi PIN được, và Agent cập nhật dữ liệu/cover tức thì không cần deploy lại web. | **Đã chọn** |
| **Hướng 2: Workers + JSON tĩnh trong Git** | Đóng gói toàn bộ giáo trình và danh sách sinh viên vào file JSON trong repo, cập nhật bằng cách sửa JSON và deploy lại Worker. | Bỏ được D1 nhưng không lưu được lượt đọc/minh chứng sử dụng thật, sinh viên không đổi PIN được, mỗi thay đổi nhỏ đều phải deploy lại. | Loại |
| **Hướng 3: Workers + Google Sheets làm database** | Đặt dữ liệu trên Google Sheets trong thư mục Drive và gọi Google API từ Worker. | Cần cấu hình Google Service Account để bảo mật danh sách sinh viên/PIN, chậm hơn, dễ đụng rate-limit Google API và ghi log lượt đọc kém tin cậy. | Loại |

---

## 5. Thiết kế chi tiết

### 5.1. Mô hình dữ liệu (Cloudflare D1)

1. **Bảng `programs` (Danh mục ngành, nghề & nhóm môn)**
   - `id` (INTEGER PRIMARY KEY AUTOINCREMENT)
   - `code` (TEXT UNIQUE — mã ngành/nghề GDNN hoặc mã nhóm, vd: `6520227`, `6520263`, `COMMON`)
   - `slug` (TEXT UNIQUE)
   - `name` (TEXT NOT NULL — mặc định khởi tạo 7 ngành nghề tuyển sinh thực tế trên `htvtc.edu.vn`: `Điện công nghiệp`, `Cơ điện tử`, `Công nghệ ô tô`, `Kỹ thuật máy lạnh và điều hòa không khí`, `Hàn`, `Tự động hóa`, `Kỹ thuật cơ khí` + nhóm `Môn chung & Cơ sở`)
   - `faculty` (TEXT — khoa phụ trách, tùy chọn)
   - `color_hex` (TEXT NOT NULL — màu chủ đạo dùng cho badge và ảnh cover)
   - `icon_key` (TEXT NOT NULL — `electrical`, `mechatronics`, `automotive`, `hvac`, `welding`, `automation`, `mechanical`, `general`)
   - `sort_order` (INTEGER DEFAULT 0)
   - `is_active` (INTEGER DEFAULT 1)

2. **Bảng `documents` (Giáo trình & tài liệu)**
   - `id` (INTEGER PRIMARY KEY AUTOINCREMENT)
   - `slug` (TEXT UNIQUE NOT NULL)
   - `code` (TEXT — mã môn học/mô-đun, vd: `MH01`, `MĐ15`)
   - `title` (TEXT NOT NULL)
   - `program_id` (INTEGER NOT NULL REFERENCES `programs(id)`)
   - `subject_name` (TEXT — tên môn học/mô-đun)
   - `level` (TEXT NOT NULL — `cao_dang` | `trung_cap` | `so_cap` | `dung_chung`)
   - `doc_type` (TEXT NOT NULL — `giao_trinh` | `chuong_trinh` | `bai_giang` | `tham_khao`)
   - `authors` (TEXT — đơn vị biên soạn / nhóm tác giả)
   - `publish_year` (INTEGER — năm ban hành/phê duyệt)
   - `pages` (INTEGER — số trang, tùy chọn)
   - `description` (TEXT — tóm tắt ngắn)
   - `search_text` (TEXT NOT NULL — chuỗi chuẩn hóa không dấu phục vụ tìm kiếm tiếng Việt)
   - `drive_file_id` (TEXT UNIQUE NULL — ID file Google Drive cho tài liệu thật; **chỉ trả ra cho phiên đã đăng nhập**; `NULL` chỉ được phép khi `is_demo = 1`)
   - `is_demo` (INTEGER DEFAULT 0 — đánh dấu giáo trình mẫu khi kho Drive còn trống, cho phép xóa sạch bằng 1 lệnh)
   - `cover_mime` (TEXT — `image/svg+xml` | `image/webp` | `image/png` | `image/jpeg`)
   - `cover_data` (TEXT — lưu trực tiếp chuỗi SVG hoặc base64 ảnh nén ≤ 200 KB)
   - `cover_version` (INTEGER DEFAULT 1 — tăng mỗi khi Agent cập nhật bìa để bust cache)
   - `view_count` (INTEGER DEFAULT 0)
   - `is_published` (INTEGER DEFAULT 1)
   - `created_at`, `updated_at` (TEXT ISO-8601)
   - **Index:** `(is_published, program_id)`, `(is_published, level)`, `(is_published, doc_type)`, `(is_published, updated_at DESC)`, `(drive_file_id)`.

3. **Bảng `students` (Tài khoản sinh viên)**
   - `student_code` (TEXT PRIMARY KEY — chuẩn hóa viết hoa, bỏ khoảng trắng thừa)
   - `full_name` (TEXT NOT NULL)
   - `dob` (TEXT NOT NULL — chuẩn lưu `YYYY-MM-DD`, hiển thị `DD/MM/YYYY`)
   - `class_name` (TEXT NOT NULL)
   - `pin_hash` (TEXT NOT NULL — `pbkdf2_sha256$<iterations>$<salt_hex>$<hash_hex>`)
   - `failed_attempts` (INTEGER DEFAULT 0)
   - `locked_until` (TEXT NULL — ISO-8601)
   - `is_active` (INTEGER DEFAULT 1)
   - `last_login_at`, `created_at`, `updated_at` (TEXT ISO-8601)

4. **Bảng `access_logs` (Nhật ký truy cập phục vụ minh chứng kiểm định)**
   - `id` (INTEGER PRIMARY KEY AUTOINCREMENT)
   - `student_code` (TEXT NOT NULL)
   - `document_id` (INTEGER NULL REFERENCES `documents(id)`)
   - `event_type` (TEXT NOT NULL — `login` | `view_pdf`)
   - `created_at` (TEXT NOT NULL — ISO-8601)
   - **Index:** `(created_at DESC)`, `(student_code, created_at DESC)`, `(document_id, created_at DESC)`.

### 5.2. Cơ chế tạo và phục vụ ảnh bìa (Agent Cover Generation)

- **Endpoint phục vụ ảnh bìa:** `GET /covers/:slug` (hỗ trợ `?v=:cover_version`)
  - Nếu bản ghi có `cover_data`, trả trực tiếp dữ liệu ảnh với `Content-Type` tương ứng (`image/svg+xml`, `image/webp`, `image/png`, `image/jpeg`), `ETag`, `X-Content-Type-Options: nosniff`, `Cache-Control: public, max-age=604800, immutable` (và CSP an toàn đối với SVG).
  - Nếu chưa có `cover_data`, Worker tự động render một bìa SVG học thuật sạch đẹp từ metadata của giáo trình + màu/icon ngành nghề — không bao giờ xảy ra ảnh vỡ.
- **2 cách Agent tạo ảnh cover:**
  1. **Tự sinh bìa chuẩn đồng bộ (mặc định, qua `scripts/generate-cover.mjs`):**
     - Tạo ảnh bìa tỷ lệ 2:3 (`420x600`) theo mẫu học thuật của HTVTC: header tên trường (`TRƯỜNG CAO ĐẲNG CÔNG NGHỆ HÀ TĨNH`), dải màu + họa tiết kỹ thuật đặc trưng từng ngành (`icon_key`), huy hiệu loại tài liệu & trình độ (`GIÁO TRÌNH • CAO ĐẲNG`), tên giáo trình tự xuống dòng gọn gàng bằng tiếng Việt có dấu (escape XML an toàn), mã môn/mô-đun, tên ngành/nghề và năm ban hành.
     - Xuất **SVG** (~5–10 KB) và upload lên `PUT /api/admin/documents/:id/cover`, tự tăng `cover_version`.
  2. **Tải lên ảnh bìa tùy biến / AI-generated:**
     - Agent tạo ảnh bằng công cụ sinh ảnh (hoặc nhận ảnh bìa thật), nén về WebP/PNG ≤ 200 KB (tỷ lệ 2:3) rồi upload lên `PUT /api/admin/documents/:id/cover`.

### 5.3. Nhận diện thương hiệu, UI/UX & Luồng giao diện (Khách & Sinh viên)

- **Nhận diện màu sắc chuẩn theo logo Trường CĐ Công nghệ Hà Tĩnh (`https://htvtc.edu.vn/uploads/logotruong_1.png`, đã lưu tại `public/logo-htvtc.png`):**
  - **Màu chủ đạo (Primary — bánh răng & dải ruy-băng):** Xanh lam đậm Hoàng gia `#272996` / `#2D3093` (biến thể đậm `#1B1D6E` cho hover/header gradient).
  - **Màu bổ trợ (Secondary — nền trời bên trong logo):** Xanh da trời sáng `#8CD7F9` (nền phụ nhẹ `#EEF8FE` / `#F5FAFF`).
  - **Màu nhấn (Accents — chi tiết vàng & sách đỏ trong logo):** Vàng công nghệ `#F5C400` (tinh chỉnh từ `#FEF702` để đạt độ tương phản tốt) và Đỏ học thuật `#D91E2A` (đồng bộ với `#CE000C` trên `htvtc.edu.vn`).
  - **Nền & chữ:** Nền trang sáng sạch `#F8FAFC` / `#FFFFFF`, chữ chính `#0F172A`, chữ phụ `#475569` đảm bảo chuẩn tương phản WCAG AA.
- **Tiêu chuẩn thiết kế UI/UX:** Khi xây dựng giao diện, áp dụng skill **`modern-web-guidance`** (nếu môi trường không có sẵn thì dự phòng bằng `web-app-development`) để đảm bảo bố cục hiện đại, thoáng mắt, phân cấp chữ tiếng Việt sắc nét, vi tương tác mượt mà và trải nghiệm mobile-first.
- **Trang chủ / Danh mục (`/`):**
  - Thanh điều hướng: Tên/logo **Trường CĐ Công nghệ Hà Tĩnh — Thư viện điện tử**, nút **Đăng nhập** (hoặc tên + lớp sinh viên khi đã đăng nhập, kèm menu Hồ sơ / Đổi PIN / Đăng xuất).
  - Khu vực tiêu đề gọn: ô tìm kiếm theo tên giáo trình/mã môn/môn học/tác giả (có dấu và không dấu) + thanh thống kê tổng quan (Tổng số giáo trình, Số ngành/nghề, Lượt đọc).
  - Bộ lọc: chọn **Ngành/Nghề** (kèm số lượng tài liệu mỗi ngành), **Trình độ**, **Loại tài liệu**.
  - Lưới thẻ giáo trình: ảnh bìa 2:3, nhãn ngành & loại tài liệu, tên giáo trình, mã môn/năm ban hành, lượt đọc.
- **Trang chi tiết giáo trình (`/doc/:slug`):**
  - Hiển thị ảnh bìa, toàn bộ thông tin cơ bản (tên, mã môn/mô-đun, ngành/nghề, trình độ, loại tài liệu, đơn vị biên soạn, năm ban hành, số trang, mô tả, lượt đọc).
  - **Chưa đăng nhập:** Hiển thị khối xem tài liệu bị khóa kèm form đăng nhập **Mã SV + PIN (4–6 số)** ngay tại chỗ; response API công khai **không bao giờ chứa `drive_file_id`**. Đăng nhập thành công tự mở khung đọc PDF ngay tại trang.
  - **Đã đăng nhập:** Endpoint `GET /api/documents/:slug/reader` xác thực cookie, ghi 1 log `view_pdf` (chống đếm trùng trong cùng 10 phút cho cùng 1 SV + 1 tài liệu) và trả `embed_url`:
    - Tài liệu thật (`is_demo = 0`): `https://drive.google.com/file/d/{drive_file_id}/preview`.
    - Tài liệu mẫu (`is_demo = 1`): `/demo/sample-giao-trinh.pdf` (đóng gói sẵn trong static assets để test mượt toàn bộ luồng khi thư mục Drive đang trống).
- **Tài khoản sinh viên:**
  - `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/change-pin` (PIN 4–6 số).

### 5.4. Quy trình quản lý qua Agent (Agent-First Operations)

- **Admin API (`/api/admin/*`, xác thực `Authorization: Bearer <ADMIN_API_TOKEN>`):**
  - `GET/POST/PUT/DELETE /api/admin/programs`
  - `GET/POST/PUT/DELETE /api/admin/documents` (hỗ trợ `DELETE /api/admin/documents?demo=true`)
  - `PUT /api/admin/documents/:id/cover`
  - `GET /api/admin/students`, `POST /api/admin/students/import` (hỗ trợ `pin_hash` đã băm sẵn cho batch lớn đến 200 SV/request hoặc `pin` plaintext tối đa 25 SV/request để an toàn trong giới hạn CPU 10ms của Workers Free), `POST /api/admin/students/:code/reset-pin`
  - `GET /api/admin/reports/usage?from=&to=&format=csv|json`
- **Quy ước vận hành mặc định:**
  1. `scripts/sync-drive.mjs` gọi trực tiếp CLI `gdrive` đã đăng nhập sẵn trong môi trường Agent.
  2. File Drive chưa bật chia sẻ *"Ai có đường link đều xem được"* nhập ở trạng thái nháp (`is_published = 0`) kèm cảnh báo; file biến mất khỏi Drive chỉ cảnh báo (chỉ ẩn khi truyền `--unpublish-missing`). Hỗ trợ cấu trúc `<Ngành>/<file.pdf>`, thư mục con trình độ, hoặc thẻ tiền tố `[TC]`, `[SC]`, `[CTDT]`, `[BG]`, `[TK]`.
  3. `scripts/import-students.mjs` nạp cộng dồn theo `student_code`, **giữ nguyên PIN hiện tại** của sinh viên cũ trừ khi truyền `--overwrite-pin`, tự sinh PIN `DDMMYY` theo ngày sinh cho sinh viên mới nếu thiếu cột `pin`, và băm PBKDF2 cục bộ trước khi gửi batch lên Admin API.
  4. Bộ script CLI (`scripts/`) + `AGENTS.md` + `CHANGELOG.md` + `docs/` đầy đủ trong repo `kn3112/htvtc-elib`.
