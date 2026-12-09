# Hướng dẫn Vận hành HTVTC ELIB (Dành cho Quản trị & AI Agent)

## 1. Cấu hình biến môi trường cục bộ

Tạo file `.env` ở thư mục gốc dự án (đã nằm trong `.gitignore`, **tuyệt đối không commit vào Git**):

```env
ELIB_BASE_URL=https://elib.htvtc.edu.vn
ADMIN_API_TOKEN=<Workers Secret ADMIN_API_TOKEN>
```

## 2. Đồng bộ giáo trình từ Google Drive (`HTVTC ELIB`)

Thư mục Google Drive gốc của trường: `1DmKyFjv3ThXey7BFmyIk2HOPqZ6WotDC`.

### Quy ước sắp xếp thư mục & đặt tên file trên Drive
- Thư mục cấp 1 là tên ngành/nghề: `Điện công nghiệp/`, `Cơ điện tử/`, `Công nghệ ô tô/`, `Kỹ thuật máy lạnh và điều hòa không khí/`, `Hàn/`, `Tự động hóa/`, `Kỹ thuật cơ khí/`, `Môn chung & Cơ sở/`.
- (Tùy chọn) Thư mục cấp 2 là trình độ: `Cao đẳng/`, `Trung cấp/`, `Sơ cấp/`.
- (Tùy chọn) Tiền tố thẻ trong tên file:
  - Trình độ: `[CD]`, `[TC]`, `[SC]`, `[DC]`
  - Loại tài liệu: `[GT]` (Giáo trình), `[CTDT]` (Chương trình đào tạo), `[BG]` (Bài giảng), `[TK]` (Tham khảo)
  - Mã môn học: `MĐ15 - Tên giáo trình.pdf`
- **Quyền chia sẻ Drive:** File PDF cần bật *"Bất kỳ ai có đường liên kết — Người xem"* để trình đọc nhúng hoạt động. File chưa bật quyền chia sẻ sẽ được nhập ở trạng thái nháp (`is_published = 0`) kèm cảnh báo.

### Lệnh thực thi
```bash
# Chạy thử (không ghi database)
npm run sync:drive -- --dry-run

# Đồng bộ thực tế + tự sinh ảnh bìa SVG cho tài liệu mới
npm run sync:drive

# Ẩn các tài liệu đã bị xóa khỏi Drive
npm run sync:drive -- --unpublish-missing
```

### Xóa dữ liệu mẫu khi đã có giáo trình thật
```bash
curl -X DELETE "$ELIB_BASE_URL/api/admin/documents?demo=true" \
  -H "Authorization: Bearer $ADMIN_API_TOKEN"
```

## 3. Tạo & cập nhật ảnh bìa (Cover 2:3)

```bash
# Tái sinh bìa SVG chuẩn HTVTC cho toàn bộ tài liệu
npm run cover:gen -- --all

# Tái sinh bìa SVG cho 1 tài liệu theo ID
npm run cover:gen -- --id 1

# Tải lên ảnh bìa tùy biến (WebP/PNG/JPG/SVG ≤ 200 KB)
npm run cover:gen -- --id 1 --file ./path/to/cover.webp
```

## 4. Nhập danh sách sinh viên từ CSV & đặt lại PIN

Chuẩn bị file CSV UTF-8 có cột: `student_code,full_name,dob,class_name,pin` (cột `pin` có thể để trống — hệ thống tự sinh `DDMMYY` theo ngày sinh).

```bash
# Kiểm tra file CSV trước khi nạp
npm run students:import -- --file students.csv --dry-run

# Nạp cộng dồn (giữ nguyên PIN của sinh viên đã tồn tại)
npm run students:import -- --file students.csv

# Ghi đè lại PIN nếu thực sự cần
npm run students:import -- --file students.csv --overwrite-pin
```

Đặt lại PIN & mở khóa tài khoản cho 1 sinh viên bị khóa do nhập sai 5 lần:
```bash
curl -X POST "$ELIB_BASE_URL/api/admin/students/SV202601/reset-pin" \
  -H "Authorization: Bearer $ADMIN_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"pin":"150806"}'
```

## 5. Xuất báo cáo minh chứng kiểm định

```bash
# Báo cáo Markdown in ra màn hình hoặc lưu file
npm run report:usage -- --from 2026-01-01 --to 2026-12-31 --format md --out bao-cao-kiem-dinh.md

# Báo cáo CSV (có UTF-8 BOM mở trực tiếp trên Excel không lỗi font)
npm run report:usage -- --from 2026-01-01 --to 2026-12-31 --format csv --out bao-cao-kiem-dinh.csv
```
