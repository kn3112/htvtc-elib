# Changelog

Mọi thay đổi đáng chú ý của dự án **HTVTC ELIB** đều được ghi nhận tại đây theo chuẩn [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/).

## [1.1.6] - 2026-12-12

### Changed
- Cải tiến bảng màu bìa SVG (`src/lib/cover.ts`, `scripts/generate-cover.mjs`) và màu nhận diện ngành nghề trên Cloudflare D1 (`programs.color_hex`, `seeds/0002_ctdt_2024_catalog.sql`):
  - Bỏ lớp pha xanh tím `#272996` cố định ở giữa nền để mỗi nghề thể hiện rõ bản sắc riêng theo **bảng màu học thuật trầm dịu** (11 nghề 11 sắc thái hài hòa, độ tương phản chữ trắng > 5.5:1).
  - Tự động tách màu riêng cho **Môn học chung** (`MC-*`, `TC-*` — xanh đá trầm `#3B4D6B`) và **Môn học / Mô-đun cơ sở** (`CS-*`, `*-S*` — xanh ngọc bích trầm `#2F6668`), đồng thời tăng `cover_version` toàn hệ thống để làm mới bìa ngay lập tức.

## [1.1.5] - 2026-12-10

### Changed
- Tối ưu trải nghiệm bộ lọc **Khoa / Ngành nghề** đồng bộ cho cả máy tính (Desktop) lẫn điện thoại (`src/routes/pages.ts`, `public/app.css`, `public/app.js`):
  - **Trên máy tính (`≥ 820px`):** Hiển thị đầy đủ **Khoa** gọn trong 1 dòng và **Ngành / Nghề** gọn trong 2 dòng — nhìn thấy toàn bộ danh mục ngay lập tức, bấm 1 chạm không cần cuộn hay kéo.
  - **Trên điện thoại & cửa sổ web hẹp (`< 820px`):** Giữ thanh chip vuốt ngang gọn nhẹ kèm **nút mũi tên `‹` / `›`** tự ẩn/hiện theo vùng cuộn (với chuột), hỗ trợ **kéo giữ bằng chuột (click-and-drag)** và **lăn con lăn chuột ngang**.

## [1.1.4] - 2026-12-10

### Changed
- Thiết kế lại hoàn toàn khu vực lọc **Khoa / Ngành nghề / Bộ lọc** trên trang chủ (`src/routes/pages.ts`, `public/app.css`, `public/app.js`) theo chuẩn hiện đại:
  - Gom 2 hàng **Khoa** và **Ngành / Nghề** thành **2 thanh chip vuốt ngang 1 dòng** (`scroll-snap-type: x proximity`) kèm hiệu ứng mờ mép theo vị trí cuộn (`scroll-driven animation` + fallback), tự động căn giữa chip đang chọn — giảm chiều cao bộ lọc trên di động từ hơn 1 màn hình xuống chỉ còn ~130px.
  - Gộp thanh công cụ lọc thành **1 hàng gọn duy nhất** (số lượng tài liệu + nút `Xóa lọc` + nút `Bộ lọc` mở gọn `Trình độ`/`Loại` trên di động + `Sắp xếp`).
  - Giữ thanh tìm kiếm 1 hàng gọn trên di động và chuyển lưới sách di động sang **2 cột** sắc nét, giúp thấy ngay danh mục tài liệu ngay từ màn hình đầu tiên.

## [1.1.3] - 2026-12-10

### Changed
- Tối ưu thanh đầu trang (`src/routes/pages.ts`, `public/app.css`, `public/app.js`): thay chip tài khoản dài bằng nút **icon người dùng tròn** gọn gàng (kèm chấm trạng thái hoạt động, `aria-label` và tooltip đầy đủ, vùng chạm chuẩn 44×44 trên cảm ứng), ẩn link "Danh mục" thừa trên màn hình hẹp để mở rộng không gian thoáng đẹp cho tên trường **Trường Cao đẳng Công nghệ Hà Tĩnh** và **Thư viện điện tử • HTVTC ELIB**.

## [1.1.2] - 2026-12-10

### Changed
- Cập nhật **năm ban hành sang `2026`** (và mô tả khung chương trình đào tạo `2026`) cho 4 tài liệu chuyên ngành **Tự động hóa công nghiệp** (`TD-C01`, `TD-M01`, `TD-M02`, `TD-M03`) trên Cloudflare D1 (`htvtc-elib-db`) và đồng bộ `seeds/0002_ctdt_2024_catalog.sql`; đồng thời tăng `cover_version` để làm mới ảnh bìa SVG hiển thị năm `2026`.

## [1.1.1] - 2026-12-10

### Added
- Thiết kế ảnh Open Graph chuẩn `1200×630` mang nhận diện Trường CĐ Công nghệ Hà Tĩnh (`public/og-image.jpg`) và gắn đầy đủ thẻ `og:*` + `twitter:card` trên trang chủ & trang chi tiết tài liệu (`src/routes/pages.ts`) để hiển thị thẻ chia sẻ link sắc nét trên Zalo, Facebook, Messenger, Telegram.

## [1.1.0] - 2026-12-10

### Added & Changed
- **Cây thư mục Google Drive chuẩn hóa** trong `HTVTC ELIB / Tai lieu - Giao trinh/`: tổ chức theo **5 Khoa** (`01. Khoa Khoa học cơ bản`, `02. Khoa Điện`, `03. Khoa Cơ khí chế tạo`, `04. Khoa Công nghệ ô tô`, `05. Khoa Du lịch`) → **10 Nghề** + thư mục dùng chung (`00. Môn học chung`, `01. Môn cơ sở & Kỹ năng dùng chung`, `00. Môn dùng chung Khoa Điện`), mỗi môn học lưu **1 file PDF gốc duy nhất** (Phương án A).
- **Migration D1 `migrations/0002_ctdt_2024_and_taxonomy.sql`**: bổ sung loại tài liệu **`tai_lieu_dao_tao` ("Tài liệu đào tạo")** và bảng liên kết nhiều-nhiều **`document_programs`** giúp các môn dùng chung hiển thị đầy đủ khi lọc theo Khoa/Nghề mà không trùng lặp bản ghi.
- **Seed dữ liệu đầy đủ `seeds/0002_ctdt_2024_catalog.sql`**: cập nhật **5 Khoa, 10 Nghề + Môn học chung & Cơ sở** và **168 môn học/mô-đun duy nhất** từ `Khung CTĐT 2024.xlsx` (đã loại bỏ các mã Thực tập `*-TT*`, toàn bộ ở loại **Tài liệu đào tạo**, sẵn sàng gắn PDF sau).
- **Giao diện Web App & Ảnh bìa SVG**: bổ sung thanh lọc theo **Khoa** đồng bộ với bộ lọc **Ngành / Nghề**, thêm tùy chọn lọc **Tài liệu đào tạo**, sắp xếp theo **Mã môn học**, phân trang gọn cho danh mục lớn, hiển thị danh sách ngành/nghề áp dụng trên trang chi tiết, và thêm 4 họa tiết vector bìa mới (`fashion`, `beauty`, `culinary`, `machinery`).
- **Nâng cấp `scripts/sync-drive.mjs`**: trỏ mặc định vào thư mục `Tai lieu - Giao trinh`, hỗ trợ cây thư mục `Khoa / Nghề`, nhận diện mã môn chuẩn `MC-01`, `CS-ATD`, `DN-M10`... và tự động gắn `drive_file_id` vào môn học có sẵn khi upload PDF mới.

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
