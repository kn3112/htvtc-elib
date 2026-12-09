# Thư viện Điện tử — Trường Cao đẳng Công nghệ Hà Tĩnh (HTVTC ELIB)

Hệ thống Thư viện điện tử tối giản phục vụ đào tạo và kiểm định chất lượng giáo dục nghề nghiệp cho **Trường Cao đẳng Công nghệ Hà Tĩnh (HTVTC)**.

- **Tên miền chính thức:** https://elib.htvtc.edu.vn
- **Cloudflare Workers URL:** https://htvtc-elib.tiepht.workers.dev
- **Hạ tầng:** Cloudflare Workers Free + Workers Static Assets + Cloudflare D1 (không dùng KV, không dùng R2)
- **Kho học liệu PDF:** Nhúng trực tiếp từ Google Drive (`HTVTC ELIB`)

## Tính năng chính

- **Công khai danh mục cho khách & đoàn kiểm định:** Duyệt giáo trình theo 8 ngành/nghề HTVTC, trình độ (`Cao đẳng`, `Trung cấp`, `Sơ cấp`, `Dùng chung`), loại tài liệu (`Giáo trình`, `Chương trình đào tạo`, `Bài giảng`, `Tài liệu tham khảo`), tìm kiếm tiếng Việt có dấu & không dấu (bao gồm `đ`/`Đ`), xem ảnh bìa 2:3 và thông tin chi tiết.
- **Đọc toàn văn PDF sau khi đăng nhập:** Tài khoản sinh viên gọn nhẹ (`Mã SV`, `Họ tên`, `Ngày sinh`, `Lớp`, `PIN 4–6 số`), đổi PIN trực tuyến, khóa tạm 15 phút sau 5 lần nhập sai. `drive_file_id` không bao giờ xuất hiện trong HTML/JSON công khai.
- **Ảnh bìa (cover) đẹp do Agent tạo:** Tự động sinh bìa sách SVG 2:3 theo màu & họa tiết từng ngành/nghề, đồng thời hỗ trợ tải lên ảnh bìa tùy biến (SVG/WebP/PNG/JPG ≤ 200 KB) và cache mạnh tại CDN.
- **Quản lý toàn bộ qua Agent không cần deploy lại:** Đồng bộ Google Drive, tạo bìa, nhập danh sách sinh viên từ CSV, đặt lại PIN và xuất báo cáo minh chứng lượt đọc (Markdown/CSV).

## Tài khoản kiểm thử (phục vụ đoàn kiểm định)

- **Mã sinh viên:** `HTVTC2026`
- **Mã PIN:** `123456`

## Phát triển & kiểm thử cục bộ

```bash
npm install
npm run typegen
npm test
npm run typecheck
npm run build:dry
```

## Lệnh vận hành qua Agent CLI

Xem hướng dẫn chi tiết tại [docs/operations.md](docs/operations.md):

```bash
npm run sync:drive                              # Đồng bộ PDF từ Google Drive HTVTC ELIB
npm run cover:gen -- --all                      # Tạo ảnh bìa SVG 2:3 cho toàn bộ giáo trình
npm run students:import -- --file students.csv  # Nhập danh sách sinh viên (giữ PIN cũ)
npm run report:usage -- --format md             # Xuất báo cáo lượt đọc phục vụ kiểm định
```

## Cấu trúc dự án

```text
├── docs/
│   ├── architecture.md               # Kiến trúc hệ thống & bảo mật
│   ├── operations.md                 # Hướng dẫn vận hành kiểm định & nhập liệu
│   └── superpowers/                  # Tài liệu thiết kế & kế hoạch triển khai
├── migrations/                       # SQL migrations cho Cloudflare D1
├── seeds/                            # 8 ngành/nghề HTVTC, 8 giáo trình mẫu & 2 SV demo
├── public/                           # logo-htvtc.png, app.css, app.js, demo PDF
├── src/                              # Mã nguồn Cloudflare Worker (Hono + TypeScript)
├── scripts/                          # Bộ công cụ CLI cho Agent vận hành
├── tests/                            # Bộ test cốt lõi (Vitest + node:sqlite mock D1)
├── AGENTS.md                         # Hướng dẫn chuẩn cho AI Agent vận hành dự án
└── CHANGELOG.md                      # Nhật ký mọi thay đổi
```
