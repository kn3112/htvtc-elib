# Thư viện Điện tử — Trường Cao đẳng Công nghệ Hà Tĩnh (HTVTC ELIB)

Hệ thống Thư viện điện tử tối giản phục vụ đào tạo và kiểm định chất lượng giáo dục nghề nghiệp cho **Trường Cao đẳng Công nghệ Hà Tĩnh (HTVTC)**.

- **Tên miền chính thức:** `https://elib.htvtc.edu.vn`
- **Cloudflare Workers URL:** `https://htvtc-elib.tiepht.workers.dev`
- **Hạ tầng:** Cloudflare Workers Free + Workers Static Assets + Cloudflare D1 (không dùng KV, không dùng R2)
- **Kho học liệu PDF:** Nhúng trực tiếp từ Google Drive (`HTVTC ELIB`)

## Tính năng chính

- **Công khai danh mục cho khách & đoàn kiểm định:** Duyệt giáo trình theo ngành/nghề, trình độ (Cao đẳng, Trung cấp, Sơ cấp, Dùng chung), loại tài liệu (Giáo trình, Chương trình đào tạo, Bài giảng, Tài liệu tham khảo), tìm kiếm tiếng Việt có dấu & không dấu, xem ảnh bìa và thông tin cơ bản.
- **Đọc toàn văn PDF sau khi đăng nhập:** Tài khoản sinh viên gọn nhẹ (`Mã SV`, `Họ tên`, `Ngày sinh`, `Lớp`, `PIN 4–6 số`). Link nhúng Google Drive chỉ được trả ra sau khi đăng nhập hợp lệ.
- **Ảnh bìa (cover) đẹp do Agent tạo:** Tự động sinh bìa sách 2:3 theo màu và biểu tượng từng ngành/nghề, đồng thời hỗ trợ tải lên ảnh bìa tùy biến (SVG/WebP/PNG ≤ 200 KB).
- **Quản lý toàn bộ qua Agent:** Đồng bộ thư mục Google Drive, thêm/sửa giáo trình, tạo ảnh bìa, nạp danh sách sinh viên từ CSV và xuất báo cáo lượt đọc minh chứng kiểm định không cần deploy lại web.

## Cấu trúc dự án

```text
├── docs/
│   ├── architecture.md               # Kiến trúc hệ thống & bảo mật
│   ├── operations.md                 # Hướng dẫn vận hành kiểm định & nhập liệu
│   └── superpowers/
│       ├── specs/                    # Tài liệu thiết kế đã phê duyệt
│       └── plans/                    # Kế hoạch triển khai chi tiết
├── migrations/                       # SQL migrations cho Cloudflare D1
├── seeds/                            # Dữ liệu khởi tạo ngành/nghề & bản ghi mẫu
├── public/                           # CSS, JS giao diện và PDF mẫu kiểm thử
├── src/                              # Mã nguồn Cloudflare Worker (Hono + TypeScript)
├── scripts/                          # Bộ công cụ CLI cho Agent vận hành
├── tests/                            # Bộ test cốt lõi (Vitest)
├── AGENTS.md                         # Hướng dẫn chuẩn cho AI Agent vận hành dự án
└── CHANGELOG.md                      # Nhật ký mọi thay đổi
```

## Tài liệu liên quan

- Thiết kế hệ thống: [docs/superpowers/specs/2026-12-09-htvtc-elib-design.md](docs/superpowers/specs/2026-12-09-htvtc-elib-design.md)
- Kế hoạch triển khai: [docs/superpowers/plans/2026-12-09-htvtc-elib.md](docs/superpowers/plans/2026-12-09-htvtc-elib.md)
- Hướng dẫn cho Agent: [AGENTS.md](AGENTS.md)
- Nhật ký thay đổi: [CHANGELOG.md](CHANGELOG.md)
