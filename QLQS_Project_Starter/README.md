# QLQS – Quản lý quân số cấp Đại đội

> Project khởi tạo để cả nhóm cùng phát triển qua GitHub. Chỉ dùng **dữ liệu giả lập**, không commit dữ liệu cá nhân thật hoặc thông tin quân sự nhạy cảm.

## 1. Mục tiêu và phạm vi

Hệ thống số hóa nghiệp vụ quản lý quân số cấp đại đội: quản lý hồ sơ/biên chế, sổ ra ngoài (MB01), khám chữa bệnh (MB02), tiếp khách (MB03), nhiệm vụ đột xuất, tổng hợp báo cáo quân số (MB04), giao ca trực ban (MB05). Báo cáo theo hai mốc 22:00 và 13:30 hôm sau. Mỗi quân nhân có **tối đa một trạng thái vắng hiệu lực tại một thời điểm**, tránh cộng trùng; quân nhân làm nhiệm vụ trong doanh trại vẫn tính vắng theo quy ước của bài.

### Tình trạng thực tế

**Đây là bộ khung code để bắt đầu làm việc, không phải sản phẩm đã hoàn thiện.** Đã có API `/api/health`, API đọc danh sách quân nhân (khi kết nối DB) và giao diện tối thiểu. Các module nghiệp vụ khác mới nằm trong kế hoạch, chưa xây dựng; không ghi là đã hoàn thành trong báo cáo.

## 2. Công nghệ đề xuất

- Backend: **Node.js + TypeScript + Express + mssql**.
- Frontend: **React + Vite + TypeScript**.
- CSDL: **SQL Server**; file `database/schema.sql` chứa cấu trúc 16 bảng từ bản thiết kế nhóm. Script cần được kiểm tra thêm CHECK/DEFAULT và luồng phân quyền trước khi coi là CSDL triển khai thực tế.
- Chạy local; không cần dịch vụ cloud để demo. SQL Server cài sẵn hoặc chạy bằng Docker (do nhóm tự thiết lập bảo mật và bản quyền phù hợp).

## 3. Chạy nhanh

Yêu cầu Node.js 20.19+ hoặc 22.12+ (phù hợp Vite), npm và SQL Server nếu muốn xem danh sách quân nhân.

**Backend:**

```powershell
cd backend
copy .env.example .env
npm install
npm run dev
```

Kiểm tra tại `http://localhost:4000/api/health` (không cần DB). Để xem dữ liệu quân nhân, sửa `backend/.env`, tạo DB `QLQS_DaiDoi` bằng SSMS rồi chạy `database/schema.sql` trên database đã chọn. File SQL dùng các lệnh `GO` nên chạy qua SSMS/sqlcmd, không chạy nguyên file qua thư viện `mssql`.

**Frontend** (mở terminal khác):

```powershell
cd frontend
npm install
npm run dev
```

Truy cập địa chỉ Vite hiển thị (thường `http://localhost:5173`). Vite proxy `/api` sang backend cổng 4000.

> Nếu kết nối SQL Server chưa được cấu hình, API `/api/quan-nhan` sẽ trả lỗi 503; giao diện hiển thị cảnh báo. Đây là trạng thái dự kiến của bộ khung, không có dữ liệu giả mạo.

## 4. Cấu trúc thư mục

```text
QLQS_Project_Starter/
├── README.md
├── .gitignore
├── backend/
│   ├── src/app.ts              # định nghĩa Express routes
│   ├── src/server.ts           # khởi động server
│   ├── src/db.ts               # kết nối SQL Server
│   └── src/modules/quan-nhan/  # API đọc quân nhân
├── frontend/
│   └── src/App.tsx             # giao diện khởi tạo
├── database/schema.sql        # 16 bảng theo báo cáo
└── docs/
    ├── KE_HOACH.md            # sprint, đầu ra, nghiệm thu
    ├── QUY_TAC_GIT.md          # branch/commit/PR
    └── DOI_CHIEU_BAO_CAO.md   # mã chức năng, bảng dữ liệu
```

## 5. Phân hệ và thứ tự làm

| Nhóm | Chức năng | Bảng trọng tâm |
| --- | --- | --- |
| 1 | Hồ sơ, biên chế, biến động | DONVI, CHUCVU, QUANNHAN, BIENDONG |
| 2 | MB01–MB03, cấp/thu thẻ, xác nhận | THERANGOAI, DANGKYRANGOAI, KHAMCHUABENH, TIEPKHACH |
| 3 | Nhiệm vụ, phân công, kiểm đếm | NHIEMVU, PHANCONG |
| 4 | MB04, chốt mốc báo cáo, kiểm tra cộng trùng | BAOCAO, CHITIETBAOCAO, CHITIETVANG |
| 5 | Ca trực, bàn giao, việc tồn | CATRUC, BANGIAOCA, VIECTON |

Đọc `docs/KE_HOACH.md` để biết thứ tự triển khai. Mỗi endpoint phải có kiểm thử và căn cứ từ báo cáo, không tự đổi cột CSDL không cập nhật thiết kế.

## 6. Quy tắc tính quân số

- Quân số quản lý = số quân nhân còn thuộc đơn vị tại thời điểm chốt.
- Vắng = ra ngoài + khám chữa bệnh + tiếp khách + nhiệm vụ (kể cả trong doanh trại) + lý do khác, mỗi người chỉ được tính **một lần**.
- Có mặt = quân số quản lý − vắng. Tổng toàn đại đội = tổng theo lớp/đơn vị, phân biệt sĩ quan và học viên.
- Báo cáo đã chốt phải giữ snapshot, thay đổi sau đó tạo phiên bản điều chỉnh có lý do.
- Trạng thái đang chờ duyệt không tự động biến thành vắng cho đến khi được duyệt và có hiệu lực.

## 7. Làm việc nhóm trên GitHub

1. Một thành viên tạo repo **Private**, ví dụ `qlqs-dai-doi`.
2. Giải nén bộ khung, mở terminal tại thư mục này, chạy:

```bash
git init
git add .
git commit -m "chore: initialize QLQS monorepo starter"
git branch -M main
git remote add origin https://github.com/<TEN-TAI-KHOAN>/qlqs-dai-doi.git
git push -u origin main
```

3. Mời thành viên khác qua **Settings → Collaborators** (tùy giao diện GitHub).
4. Thành viên khác clone:

```bash
git clone https://github.com/<TEN-TAI-KHOAN>/qlqs-dai-doi.git
cd qlqs-dai-doi
```

5. Mỗi người tạo nhánh `feature/<ten-nghiep-vu>`, commit riêng và mở Pull Request; không push trực tiếp vào `main`.

**Quan trọng:** Không đưa `.env`, mật khẩu, dữ liệu quân số thật, ảnh/sổ quân sự thật lên GitHub — kể cả repo Private. Dữ liệu demo phải giả lập.

## 8. Tài liệu nguồn

Cấu trúc chức năng và dữ liệu tham chiếu báo cáo *QLQS_DaiDoi_HoanThien_ChuanNop.docx* và thiết kế bổ sung *QLQS_DaiDoi_ThietKeChiTiet_BFD_DFD_ERD_CSDL.docx*. Kế hoạch công việc bám theo PDF *2_BanChitiet.pdf*, yêu cầu cả báo cáo và chương trình chạy được; phần nào chưa có code hoặc kiểm thử phải đánh dấu **chưa làm**.
