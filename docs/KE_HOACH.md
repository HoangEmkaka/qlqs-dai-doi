# Kế Hoạch & Trạng Thái Phát Triển Hệ Thống (Nhánh `feat_namkhanh`)

## Kiến trúc & Công nghệ thống nhất
- **Frontend**: `React 18` + `Vite` + `TypeScript` + `TailwindCSS v4` (Mô hình giao diện đồng nhất: Bảng chung `DataTable`, Hộp thoại nhập liệu chung `FormModal`, Mẫu in chuẩn A4 `PrintModal`).
- **Backend**: `C# ASP.NET Core 9.0 Web API` (`Qlqs.Api`) theo kiến trúc chung (`ApiResponse<T>`, `BaseApiController`, `GlobalExceptionMiddleware`, `DbHelper` Transaction, `SecurityService` AES-256-GCM & JWT, `AuditAndGuardService` Hash-Chain SHA-256).
- **Cơ sở dữ liệu**: `SQL Server` kiến trúc 2 tầng tiến hóa:
  - **Tầng 1 (`01_schema_bt3_core.sql`)**: Giữ nguyên 100% 10 bảng chuẩn hóa (`B01`–`B09`, `B08.1`) và 7 bộ Stored Procedures (`sp_MB01`–`sp_MB07`) từ báo cáo `BT1–BT2–BT3`.
  - **Tầng 2 (`02_schema_extensions.sql`)**: Bổ sung cột kiểm soát/mã hóa và 11 bảng mở rộng cho Phân quyền RBAC/ABAC, Nhật ký Hash-Chain (`4.4`), ISR (`4.6`), Kế hoạch – Thực tế DSS (`4.7`), Đồng bộ Offline (`4.10`) và Quyền riêng tư (`4.11`).

---

## Tiến độ thực hiện theo các giai đoạn

- [x] **Giai đoạn 1 — Khởi tạo nhánh `feat_namkhanh`, CSDL 2 tầng & Hạt nhân C# Backend**
  - Khởi tạo tự động CSDL `QL_QuanSo_DaiDoi`, 21 bảng, 12 Stored Procedures và bộ dữ liệu mẫu kép (khớp số liệu tháng 10/2026 của `BT3` + kịch bản vận hành trực tiếp tháng 12/2026).
  - Xác thực JWT, phân quyền 5 vai trò (`ADMIN`, `BP3_CHIHUY`, `BP1_TRUCBAN`, `BP2_LOPTRUONG`, `MT1_QUANNHAN`) kèm kiểm soát phạm vi đơn vị (`madv_phamvi`) tại API.

- [x] **Giai đoạn 2 — Hồ sơ, Danh mục & Nghiệp vụ Sổ đăng ký (`QT01`, `QT02`, `QT03`)**
  - Quản lý `DONVI`, `THERANGOAI` (kèm mã QR), `QUANNHAN` (mã hóa `AES-256-GCM` & che mờ SĐT theo vai trò).
  - Luồng khép kín `MB01` (Ra ngoài + Cấp/Thu thẻ), `MB02` (Khám chữa bệnh + Vào/Ra viện + ẩn bệnh án nhạy cảm), `MB03` (Tiếp khách).
  - Khóa Transaction `UPDLOCK, HOLDLOCK` chặn tuyệt đối 1 quân nhân có 2 lượt vắng hiệu lực đồng thời.

- [x] **Giai đoạn 3 — Nhiệm vụ Đột xuất (`QT06`), Báo cáo Ngày (`QT04`), Giao ca (`QT05`) & Biến động Tháng (`QT07`)**
  - Hoàn thiện đủ **38/38 chức năng lá** trên BFD/DFD và kết xuất in chuẩn A4 cho toàn bộ mẫu biểu `MB01`–`MB08`.
  - Chốt Snapshot `MB04` theo 2 mốc `22h` và `13h30` (không ghi đè, sửa phải tạo phiên bản mới có lý do, ký xác nhận 3 cấp).
  - Bàn giao ca `MB05` tự động tổng hợp số liệu & việc tồn; Quyết định biến động `MB08` & Báo cáo tháng `MB07` 3 phần.

- [x] **Giai đoạn 4 — Các phân hệ nâng cao theo yêu cầu PDF (`Mục 4.3` – `4.11`)**
  - **Mục 4.3**: Công cụ tính tự động dung lượng CSDL sau 365 ngày và 5 năm.
  - **Mục 4.4 & 4.9**: Nhật ký kiểm soát chuỗi băm `SHA-256` chống sửa lùi + Demo trực quan chặn lỗ hổng cộng trùng & Race Condition.
  - **Mục 4.6**: Trung tâm `ISR` đủ 3 thành phần Trinh sát (`R`), Giám sát thời gian thực (`S`), Phân tích tình báo cụm dịch tễ & kỷ luật (`I`).
  - **Mục 4.7**: Phân hệ Lên kế hoạch đối sánh Thực tế + 3 thuật toán gợi ý ra quyết định (`DSS`).
  - **Mục 4.8**: Mô phỏng Tự động hóa chỉ huy toàn bộ 4 bước + Bảng phản biện rủi ro thực tế (`Human-in-the-loop`).
  - **Mục 4.10**: Hàng đợi mất kết nối `Offline Sync Queue` trên giao diện + xử lý xung đột & Benchmark chịu tải đồng thời.
  - **Mục 4.11**: Mã hóa `AES-256-GCM`, Blind Index `HMAC-SHA256`, che mờ theo `Need-to-Know` và xuất dữ liệu Giả danh hóa.

- [x] **Giai đoạn 5 — Kiểm thử Postman E2E, Bắt lỗi, Ghi Log & Hoàn thiện tài liệu**
  - Bộ Postman Collection & Environment tại `postman/` + Script chạy kiểm thử tự động `24/24 PASS` qua nhiều lần chạy liên tiếp.
  - Ghi chép đầy đủ nhật ký phát hiện và sửa lỗi tại `docs/TEST_AND_BUG_LOG.md`.
