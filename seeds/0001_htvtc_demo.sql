-- HTVTC ELIB Initial Seed Data (8 real HTVTC programs + 8 demo books + 2 demo students)
-- Safe to re-run (INSERT OR IGNORE)

INSERT OR IGNORE INTO programs (id, code, slug, name, faculty, color_hex, icon_key, sort_order, is_active) VALUES
  (1, '6520227', 'dien-cong-nghiep', 'Điện công nghiệp', 'Khoa Điện - Điện tử', '#272996', 'electrical', 1, 1),
  (2, '6520114', 'co-dien-tu', 'Cơ điện tử', 'Khoa Cơ khí - Tự động hóa', '#1D4ED8', 'mechatronics', 2, 1),
  (3, '6510216', 'cong-nghe-o-to', 'Công nghệ ô tô', 'Khoa Động lực', '#C81E1E', 'automotive', 3, 1),
  (4, '6520205', 'ky-thuat-may-lanh-dhkk', 'Kỹ thuật máy lạnh và điều hòa không khí', 'Khoa Nhiệt - Điện lạnh', '#0284C7', 'hvac', 4, 1),
  (5, '6520123', 'han', 'Hàn', 'Khoa Cơ khí', '#B45309', 'welding', 5, 1),
  (6, '6520216', 'tu-dong-hoa', 'Tự động hóa', 'Khoa Điện - Điện tử', '#4338CA', 'automation', 6, 1),
  (7, '6520103', 'ky-thuat-co-khi', 'Kỹ thuật cơ khí', 'Khoa Cơ khí', '#0F766E', 'mechanical', 7, 1),
  (8, 'COMMON', 'mon-chung-co-so', 'Môn chung & Cơ sở', 'Khoa Khoa học cơ bản', '#334155', 'general', 8, 1);

INSERT OR IGNORE INTO documents (
  id, slug, code, title, program_id, subject_name, level, doc_type, authors, publish_year, pages,
  description, search_text, drive_file_id, is_demo, cover_version, view_count, is_published, created_at, updated_at
) VALUES
  (
    1, 'trang-bi-dien-cong-nghiep', 'MĐ15',
    'Giáo trình Trang bị điện công nghiệp', 1, 'Trang bị điện', 'cao_dang', 'giao_trinh',
    'Khoa Điện - Điện tử, Trường CĐ Công nghệ Hà Tĩnh', 2025, 184,
    'Trình bày nguyên lý làm việc, thiết kế và sửa chữa mạch điều khiển truyền động điện trong máy công cụ và dây chuyền sản xuất công nghiệp.',
    'md15 giao trinh trang bi dien cong nghiep trang bi dien dien cong nghiep khoa dien dien tu truong cd cong nghe ha tinh',
    NULL, 1, 1, 42, 1, '2026-01-10T08:00:00.000Z', '2026-01-10T08:00:00.000Z'
  ),
  (
    2, 'dieu-khien-khi-nen-thuy-luc', 'MĐ18',
    'Giáo trình Điều khiển khí nén và thủy lực', 2, 'Khí nén - Thủy lực', 'cao_dang', 'giao_trinh',
    'Khoa Cơ khí - Tự động hóa, Trường CĐ Công nghệ Hà Tĩnh', 2025, 162,
    'Cung cấp kiến thức nền tảng và bài tập thực hành thiết kế mạch điện - khí nén, thủy lực ứng dụng trong hệ thống cơ điện tử.',
    'md18 giao trinh dieu khien khi nen va thuy luc khi nen thuy luc co dien tu khoa co khi tu dong hoa truong cd cong nghe ha tinh',
    NULL, 1, 1, 31, 1, '2026-01-11T08:00:00.000Z', '2026-01-11T08:00:00.000Z'
  ),
  (
    3, 'bao-duong-sua-chua-dong-co-xang', 'MĐ21',
    'Giáo trình Bảo dưỡng và sửa chữa động cơ xăng phun xăng điện tử', 3, 'Động cơ đốt trong', 'cao_dang', 'giao_trinh',
    'Khoa Động lực, Trường CĐ Công nghệ Hà Tĩnh', 2026, 210,
    'Hướng dẫn quy trình kiểm tra, chẩn đoán mã lỗi OBD-II và sửa chữa hệ thống phun xăng điện tử EFI trên ô tô đời mới.',
    'md21 giao trinh bao duong va sua chua dong co xang phun xang dien tu dong co dot trong cong nghe o to khoa dong luc truong cd cong nghe ha tinh',
    NULL, 1, 1, 56, 1, '2026-01-12T08:00:00.000Z', '2026-01-12T08:00:00.000Z'
  ),
  (
    4, 'ky-thuat-may-lanh-va-dhkk-dan-dung', 'MĐ14',
    'Giáo trình Kỹ thuật máy lạnh & Điều hòa không khí dân dụng', 4, 'Máy lạnh dân dụng', 'trung_cap', 'giao_trinh',
    'Khoa Nhiệt - Điện lạnh, Trường CĐ Công nghệ Hà Tĩnh', 2025, 176,
    'Quy trình lắp đặt, hút chân không, nạp gas an toàn và khắc phục sự cố máy điều hòa không khí Inverter và tủ lạnh gia đình.',
    'md14 giao trinh ky thuat may lanh dieu hoa khong khi dan dung may lanh dan dung ky thuat may lanh va dieu hoa khong khi khoa nhiet dien lanh truong cd cong nghe ha tinh',
    NULL, 1, 1, 28, 1, '2026-01-13T08:00:00.000Z', '2026-01-13T08:00:00.000Z'
  ),
  (
    5, 'cong-nghe-han-mig-mag-tig', 'MĐ19',
    'Giáo trình Công nghệ hàn MIG/MAG và TIG nâng cao', 5, 'Hàn công nghệ cao', 'trung_cap', 'giao_trinh',
    'Khoa Cơ khí, Trường CĐ Công nghệ Hà Tĩnh', 2025, 148,
    'Kỹ thuật lựa chọn chế độ hàn, tư thế hàn 3G/4G/6G, kiểm tra khuyết tật mối hàn và quy chuẩn an toàn lao động xưởng hàn.',
    'md19 giao trinh cong nghe han mig mag va tig nang cao han cong nghe cao han khoa co khi truong cd cong nghe ha tinh',
    NULL, 1, 1, 24, 1, '2026-01-14T08:00:00.000Z', '2026-01-14T08:00:00.000Z'
  ),
  (
    6, 'lap-trinh-plc-s7-1200-scada', 'MĐ24',
    'Bài giảng Lập trình PLC S7-1200 và kết nối HMI/SCADA', 6, 'Điều khiển lập trình PLC', 'cao_dang', 'bai_giang',
    'Khoa Điện - Điện tử, Trường CĐ Công nghệ Hà Tĩnh', 2026, 195,
    'Tổng hợp bài thực hành lập trình Ladder, hàm chức năng PID, truyền thông Modbus/Profinet và thiết kế màn hình giám sát HMI.',
    'md24 bai giang lap trinh plc s7 1200 va ket noi hmi scada dieu khien lap trinh plc tu dong hoa khoa dien dien tu truong cd cong nghe ha tinh',
    NULL, 1, 1, 49, 1, '2026-01-15T08:00:00.000Z', '2026-01-15T08:00:00.000Z'
  ),
  (
    7, 'gia-cong-cat-got-cnc-co-ban', 'MĐ22',
    'Giáo trình Gia công cắt gọt trên máy phay tiện CNC', 7, 'Công nghệ CNC', 'cao_dang', 'giao_trinh',
    'Khoa Cơ khí, Trường CĐ Công nghệ Hà Tĩnh', 2025, 168,
    'Hệ tọa độ máy CNC, lập trình G-Code/M-Code cơ bản, thiết lập dao cụ và gia công chi tiết cơ khí chính xác.',
    'md22 giao trinh gia cong cat got tren may phay tien cnc cong nghe cnc ky thuat co khi khoa co khi truong cd cong nghe ha tinh',
    NULL, 1, 1, 35, 1, '2026-01-16T08:00:00.000Z', '2026-01-16T08:00:00.000Z'
  ),
  (
    8, 'an-toan-lao-dong-va-ve-ky-thuat', 'MH04',
    'Chương trình & Tài liệu An toàn lao động trong xưởng thực hành', 8, 'An toàn lao động', 'dung_chung', 'chuong_trinh',
    'Phòng Đào tạo, Trường CĐ Công nghệ Hà Tĩnh', 2025, 112,
    'Tài liệu dùng chung toàn trường về quy tắc an toàn điện, phòng chống cháy nổ, bảo hộ lao động và văn hóa 5S tại xưởng thực hành.',
    'mh04 chuong trinh tai lieu an toan lao dong trong xuong thuc hanh an toan lao dong mon chung co so phong dao tao truong cd cong nghe ha tinh',
    NULL, 1, 1, 64, 1, '2026-01-17T08:00:00.000Z', '2026-01-17T08:00:00.000Z'
  );

-- Demo student accounts:
-- HTVTC2026 / PIN 123456 (for accreditation & demo)
-- SVDEMO01  / PIN 1234   (for 4-digit PIN verification)
INSERT OR IGNORE INTO students (
  student_code, full_name, dob, class_name, pin_hash, failed_attempts, locked_until, is_active, created_at, updated_at
) VALUES
  (
    'HTVTC2026', 'Nguyễn Minh Tuấn (Tài khoản kiểm định)', '2006-05-19', 'CĐ Điện công nghiệp K16A',
    'pbkdf2_sha256$100000$a1b2c3d4e5f60718293a4b5c6d7e8f90$aeecf34b43dbdc67929c0a895bd1dc057b84e74b3c8467850e14bdd4de1e3340',
    0, NULL, 1, '2026-01-10T08:00:00.000Z', '2026-01-10T08:00:00.000Z'
  ),
  (
    'SVDEMO01', 'Trần Thị Hồng Nhung', '2006-08-15', 'CĐ Cơ điện tử K16B',
    'pbkdf2_sha256$100000$1029384756abcdef0123456789fedcba$9dc9d8c34fe178ed34e3259da535c4ad8ee5442608a157c7d106185b624e5507',
    0, NULL, 1, '2026-01-10T08:00:00.000Z', '2026-01-10T08:00:00.000Z'
  );
