# QLQS – Hệ Thống Quản Lý Quân Số Cấp Đại Đội (Đại Đội 159 – Tiểu Đoàn 1)

> Nhánh phát triển hoàn chỉnh: **`feat_namkhanh`**. Chỉ sử dụng **dữ liệu giả lập**, không lưu thông tin quân sự thật hoặc dữ liệu cá nhân thật.

## 1. Công nghệ sử dụng

- **Frontend**: `React 18` + `Vite` + `TypeScript` + `TailwindCSS v4` + `Lucide Icons` (Thiết kế đồng nhất: Bảng dữ liệu chung `DataTable`, Hộp thoại nhập liệu chung `FormModal`, Biểu mẫu in A4 `PrintModal`).
- **Backend**: `C# ASP.NET Core 9.0 Web API` (`Qlqs.Api`) + `Microsoft.Data.SqlClient` + `JWT Bearer RBAC/ABAC` + `AES-256-GCM` + `SHA-256 Hash-Chain` + `Swagger UI`.
- **Cơ sở dữ liệu**: `Microsoft SQL Server` / `SQL Server LocalDB` (Tự động khởi tạo CSDL `QL_QuanSo_DaiDoi`, 10 bảng lõi + 7 bộ Stored Procedures `BT3` + 11 bảng mở rộng khi khởi động Backend).

---

## 2. Hướng dẫn chạy hệ thống (Local)

### Cách 1: Chạy tự động bằng 1 lệnh (Khuyên dùng trên Windows)
Tại thư mục gốc dự án `qlqs-dai-doi`, mở PowerShell và chạy:

```powershell
.\start-dev.ps1
```

### Cách 2: Chạy thủ công từng cửa sổ Terminal

**Bước 1 – Bật SQL Server LocalDB** (chỉ cần chạy nếu dịch vụ chưa bật):
```powershell
sqllocaldb start MSSQLLocalDB
```

**Bước 2 – Chạy Backend C# (.NET 9)** (Cửa sổ Terminal 1):
```powershell
cd backend
dotnet run
```
- Backend chạy tại: `http://127.0.0.1:4000` (Tự động tạo Database, bảng, Stored Procedures và nạp dữ liệu mẫu ngay lần chạy đầu tiên!).
- Tài liệu Swagger UI trực tuyến: `http://127.0.0.1:4000/swagger`
- Kiểm tra Health: `http://127.0.0.1:4000/api/health`

**Bước 3 – Chạy Frontend React + TailwindCSS** (Cửa sổ Terminal 2):
```powershell
cd frontend
npm run dev
```
- Mở trình duyệt tại: `http://localhost:5173`

### Reset dữ liệu về trạng thái mẫu ban đầu (trước buổi demo / vấn đáp)
Dữ liệu thêm/sửa khi thao tác sẽ được lưu lại. Muốn đưa CSDL về đúng bộ dữ liệu mẫu gốc:
```powershell
cd backend
$env:ResetDatabaseOnStartup = "true"; dotnet run
```
(Lần chạy sau mở terminal mới hoặc `Remove-Item Env:ResetDatabaseOnStartup` để không bị reset tiếp.)

---

## 3. Tài khoản mẫu đăng nhập (Mật khẩu chung: `123456`)

Trên trang đăng nhập có sẵn nút chọn nhanh cho từng bộ phận trong sơ đồ DFD:
- **Ban chỉ huy (`BP3_CHIHUY`)**: `chihuy_viet` (Đại đội trưởng), `chihuy_xuan` (Phó đại đội trưởng)
- **Trực ban đại đội (`BP1_TRUCBAN`)**: `trucban_hai`, `trucban_tai`
- **Các lớp – Lớp trưởng (`BP2_LOPTRUONG`)**: `loptruong_cntt1`, `loptruong_cntt2`, `loptruong_cntt3`, `loptruong_tlhq`
- **Quản trị hệ thống (`ADMIN`)**: `admin`
- **Quân nhân (`MT1_QUANNHAN`)**: `quannhan_bao`

---

## 4. Kiểm thử trên Postman & Chạy Test Tự Động

### Trên phần mềm Postman Desktop:
1. Mở **Postman** $\rightarrow$ bấm **Import**.
2. Chọn 2 file trong thư mục `postman/`:
   - [QLQS_DaiDoi_C159.postman_collection.json](postman/QLQS_DaiDoi_C159.postman_collection.json)
   - [QLQS_Local.postman_environment.json](postman/QLQS_Local.postman_environment.json)
3. Ở góc trên bên phải Postman, chọn Environment **`QLQS Đại Đội 159 - Local (.NET 9)`**.
4. Đảm bảo `dotnet run` đang bật ở cổng `4000`, sau đó bấm chuột phải vào Collection $\rightarrow$ **Run collection** (các request Login sẽ tự động lưu JWT Token vào biến môi trường và chạy kiểm thử toàn bộ luồng).

### Chạy kiểm thử tự động E2E bằng dòng lệnh:
```powershell
node postman/run_api_tests.mjs
```
Xem nhật ký kiểm thử và khắc phục lỗi chi tiết tại [docs/TEST_AND_BUG_LOG.md](docs/TEST_AND_BUG_LOG.md) và file log runtime tại `backend/logs/`.
Cách chạy Project: 
Chạy thủ công từng cửa sổ Terminal (Dễ theo dõi log)

Bật SQL Server LocalDB (chạy 1 lần nếu chưa bật):

powershell
sqllocaldb start MSSQLLocalDB

Cửa sổ Terminal 1 — Chạy Backend C# (.NET 9):

powershell
cd backend
dotnet run
API chạy tại http://127.0.0.1:4000 (tự động tạo CSDL và nạp dữ liệu mẫu nếu chưa có).
Swagger UI: http://127.0.0.1:4000/swagger

Cửa sổ Terminal 2 — Chạy Frontend React + TailwindCSS:

powershell
cd frontend
npm run dev
Mở trình duyệt vào http://localhost:5173 (hoặc http://127.0.0.1:5173).
