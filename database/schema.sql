-- ============================================================================
-- TỔNG HỢP THAM CHIẾU CẤU TRÚC CSDL HỆ THỐNG QUẢN LÝ QUÂN SỐ CẤP ĐẠI ĐỘI
-- Hệ thống sử dụng kiến trúc CSDL 2 tầng chuẩn hóa theo Báo cáo BT1–BT2–BT3:
--   1. database/01_schema_bt3_core.sql    : 10 bảng lõi (B01..B09, B08.1) & 7 bộ SP (MB01..MB07)
--   2. database/02_schema_extensions.sql  : Bổ sung cột & 11 bảng mở rộng (Kiểm soát 4.4, ISR 4.6, DSS 4.7, Offline 4.10, Riêng tư 4.11)
--   3. database/03_seed_data.sql          : Dữ liệu giả lập chuẩn Đại đội 159 (khớp BT3 + tình huống Demo)
-- Khi khởi chạy Backend C# (dotnet run), hệ thống tự động khởi tạo CSDL và nạp đủ 3 file trên.
-- ============================================================================
:r .\01_schema_bt3_core.sql
:r .\02_schema_extensions.sql
:r .\03_seed_data.sql
