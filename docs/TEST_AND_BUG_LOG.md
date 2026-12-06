# Nhật Ký Kiểm Thử API, Bắt Lỗi & Khắc Phục (Test & Bug Log)

## 1. Tổng hợp các lỗi (Bugs) phát hiện và khắc phục trong quá trình xây dựng

| Mã lỗi | Thành phần | Mô tả lỗi / Log phát hiện | Nguyên nhân gốc | Cách khắc phục | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `BUG-DB-01` | Thiết kế CSDL Starter | `database/schema.sql` cũ dùng 16 bảng `INT IDENTITY` lệch tên bảng/trường với báo cáo `BT1–BT3` và ghi ngược quy tắc nhiệm vụ trong doanh trại. | Bộ khung khởi tạo chưa đồng bộ với báo cáo `BT1–BT2–BT3` của nhóm. | Chuẩn hóa sang CSDL 2 tầng (`01_schema_bt3_core.sql` giữ nguyên 10 bảng + 7 SP của BT3; `02_schema_extensions.sql` mở rộng kiểm soát, ISR, DSS, Offline, Riêng tư). | Đã khắc phục |
| `BUG-DB-02` | `sp_MB04_ChiTietQuanSo` | Quân nhân đã được Chỉ huy duyệt đi khám quân y trong ngày nhưng chưa có giờ nhập viện (`tgvao IS NULL`) chưa được tính vào danh sách vắng tại thời điểm chốt. | Câu điều kiện mẫu ban đầu chỉ lọc `tgvao <= @ThoiDiem`. | Bổ sung điều kiện `(tgvao IS NULL AND chihuyduyet IS NOT NULL AND ngaykham = CAST(@ThoiDiem AS DATE) AND (tgra IS NULL OR tgra > @ThoiDiem))` vẫn giữ nguyên kết quả tháng 10/2026 của BT3. | Đã khắc phục |
| `BUG-BE-01` | `AuthAndDashboardController.cs` | Cú pháp anonymous object `new { req.Username.Trim() }` không sinh được tên thuộc tính `@Username` cho `SqlCommand`. | Biểu thức gọi hàm `.Trim()` trong C# bắt buộc khai báo tên thuộc tính tường minh. | Sửa thành `new { Username = req.Username.Trim() }`. | Đã khắc phục |
| `BUG-FE-01` | `BaoCaoGiaoCaThangView.tsx` & `NangCaoView.tsx` | Lỗi biên dịch TypeScript Strict (`TS2345: Argument of type 'string | undefined' is not assignable to parameter of type 'string'`) tại hàm `notify(res.message)`. | Trường `message` trong `ApiEnvelope<T>` là optional (`string?`). | Bổ sung giá trị mặc định `notify(res.message || 'Thao tác thành công.')` ở toàn bộ điểm gọi. | Đã khắc phục |
| `BUG-TEST-01` | `run_api_tests.mjs` | Bộ test chỉ PASS ở lần chạy đầu; lần sau T18 sẽ trả `409 SNAPSHOT_LOCKED` vì báo cáo 22h ngày 05/12 đã được chốt ở lần trước (test ghi dữ liệu thật vào CSDL). | Test không reset dữ liệu giữa các lần chạy. | Thêm cấu hình `ResetDatabaseOnStartup` trong `DatabaseInitializer.cs` (xóa & tạo lại CSDL từ script mẫu); test runner bật cờ này. Đã chạy 2 lần liên tiếp đều 24/24 PASS. | Đã khắc phục |
| `BUG-LOG-01` | `GlobalExceptionMiddleware.cs` | File `backend/logs/qlqs-*.log` hiển thị tiếng Việt bị lỗi font (`Lá»›p trÆ°á»Ÿng...`) khi mở bằng PowerShell/Notepad. | Ghi UTF-8 không có BOM, Windows đọc nhầm sang mã ANSI. | Ghi log bằng `UTF8Encoding(true)` (có BOM). | Đã khắc phục |

> [!NOTE]
> Benchmark (T23) ở lần chạy ngay sau khi reset CSDL cho `p50 ≈ 950ms`, trong khi khi CSDL đã "nóng" là `p50 ≈ 10–11ms`. Nguyên nhân: SQL Server phải biên dịch kế hoạch thực thi và mở connection pool lần đầu (cold start). Khi đưa số liệu vào báo cáo Mục 4.10 nên ghi rõ cả hai trường hợp.

---

## 2. Kết quả chạy kiểm thử tự động toàn diện (24/24 Kịch bản E2E trên SQL Server thực tế)

- **Lệnh kiểm thử**: `node postman/run_api_tests.mjs`
- **Bộ sưu tập Postman**: `postman/QLQS_DaiDoi_C159.postman_collection.json` + `postman/QLQS_Local.postman_environment.json`
- **Kết quả**: **24/24 PASS (100%)**, **0 lỗi `CRITICAL` / `INTERNAL_ERROR` / `SQL_ERR`** trong file log `backend/logs/`.
  - Kiểm chứng khớp 100% số liệu `BT3` (`MB01`: 5 dòng; `MB04` 22h 24/10/2026: `QS=19, CM=15, Vắng=4`; `MB07` tháng 10/2026: `Đầu kỳ=18, Cuối kỳ=18`).
  - Kiểm chứng chặn phân quyền RBAC/ABAC (`401`, `403`), chặn 2 lượt vắng đồng thời (`409`), chặn cấp trùng thẻ (`409`), chặn đóng nhiệm vụ khi chưa về đủ (`409`), chặn ghi đè Snapshot MB04 không lý do (`409`), chặn điều chuyển đi khi còn giữ thẻ (`409`).
  - Kiểm chứng mã hóa vật lý `AES-256-GCM`, che mờ SĐT/bệnh án theo vai trò, chuỗi băm `SHA-256` Hash-Chain, đồng bộ Offline Idempotent & bắt xung đột thẻ, chịu tải 40 luồng đồng thời (`p50 ~ 10.26ms`, throughput `> 2000 req/s`).
