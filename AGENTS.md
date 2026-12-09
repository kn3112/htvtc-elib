# AGENTS.md — Hướng dẫn cho AI Agent vận hành HTVTC ELIB

Tài liệu này giúp mọi AI Agent nắm nhanh cấu trúc, quy ước và cách vận hành **Thư viện điện tử Trường Cao đẳng Công nghệ Hà Tĩnh (`kn3112/htvtc-elib`)**.

## 1. Nguyên tắc bắt buộc

- **Hạ tầng Cloudflare Free:** Chỉ dùng Cloudflare Workers + Workers Static Assets + D1. **Không thêm KV, không thêm R2, không dùng tính năng trả phí.**
- **Không lưu bí mật vào Git:** `SESSION_SECRET`, `ADMIN_API_TOKEN` chỉ đặt trong Workers Secrets hoặc `.env` cục bộ (đã gitignore).
- **Bảo mật link Google Drive:** Không bao giờ trả `drive_file_id` trong HTML hoặc JSON công khai khi chưa đăng nhập. Không tự ý bật chia sẻ public cho file trên Google Drive nếu người dùng chưa yêu cầu rõ ràng.
- **Ghi nhật ký mọi thay đổi:** Mọi PR hoặc cập nhật chức năng/dữ liệu hệ thống phải bổ sung mục tương ứng vào [`CHANGELOG.md`](CHANGELOG.md).
- **UI/UX & Nhận diện HTVTC:** Luôn gọi skill `modern-web-guidance` trước khi chỉnh sửa giao diện (dự phòng `web-app-development` nếu môi trường không có). Bám sát bảng màu logo chính thức (`public/logo-htvtc.png`): chủ đạo xanh lam đậm `#272996` / `#2D3093` (đậm `#1B1D6E`), phụ xanh trời `#8CD7F9` (`#EEF8FE`), nhấn vàng `#F5C400` và đỏ `#D91E2A`.
- **Quy trình Git gọn gàng:** Làm trên nhánh riêng (`feat/...`, `fix/...`, `docs/...`), tự kiểm tra (`npm test && npm run typecheck`), tạo PR, tự rà soát trước khi merge. Giữ bộ test tập trung vào các điểm bảo mật và nghiệp vụ cốt lõi, không viết test rườm rà thừa thãi.

## 2. Tài nguyên liên kết

- **Repository:** `kn3112/htvtc-elib`
- **Cloudflare Worker:** `htvtc-elib` (`https://htvtc-elib.tiepht.workers.dev`)
- **Custom Domain:** `https://elib.htvtc.edu.vn`
- **Cloudflare Zone:** `htvtc.edu.vn` (Account: `Tiepht@gmail.com's Account`)
- **Cloudflare D1:** `htvtc-elib-db`
- **Google Drive Folder:** `HTVTC ELIB` (`1DmKyFjv3ThXey7BFmyIk2HOPqZ6WotDC`)

## 3. Tác vụ vận hành thường gặp

Đảm bảo `.env` cục bộ có `ELIB_BASE_URL` và `ADMIN_API_TOKEN` (không commit vào Git):

- Đồng bộ giáo trình từ thư mục Drive `HTVTC ELIB`:
  `npm run sync:drive` (thêm `--dry-run` để xem trước, `--unpublish-missing` để ẩn file đã xóa)
- Tạo / tái sinh ảnh bìa (cover) cho giáo trình:
  `npm run cover:gen -- --all` (hoặc `--id <docId>` hoặc `--id <docId> --file <imagePath>`)
- Nhập danh sách sinh viên từ CSV (băm PBKDF2 cục bộ, giữ nguyên PIN cũ):
  `npm run students:import -- --file <students.csv>` (thêm `--overwrite-pin` nếu cần ghi đè PIN)
- Xuất báo cáo lượt truy cập phục vụ kiểm định:
  `npm run report:usage -- --format md` (hoặc `--format csv --out report.csv`)

Chi tiết kiến trúc xem tại [`docs/architecture.md`](docs/architecture.md), hướng dẫn vận hành tại [`docs/operations.md`](docs/operations.md).
