# Kế hoạch phát triển & Trạng thái thực hiện

> Cập nhật: 06/12/2026 · Nhánh: `feat_namkhanh` · Stack: React + TailwindCSS / C# ASP.NET Core 9 / SQL Server

| Giai đoạn | Nội dung | Trạng thái |
| :--- | :--- | :--- |
| 0 — Khởi tạo & khóa thiết kế | Chuẩn hóa CSDL theo BT1–BT3 (10 bảng lõi + 7 SP) và CSDL mở rộng; tạo nhánh `feat_namkhanh` | ✅ Hoàn thành |
| 1 — Hồ sơ & người dùng | CRUD đơn vị, thẻ ra ngoài, quân nhân, tài khoản; JWT + RBAC (4 vai trò) + ABAC theo đơn vị; kiểm tra quyền tại API | ✅ Hoàn thành |
| 2 — Nghiệp vụ phát sinh vắng | QT01 (MB01), QT02 (MB02), QT03 (MB03), QT06 (MB06); chặn 2 lượt vắng đồng thời bằng transaction `UPDLOCK, HOLDLOCK` | ✅ Hoàn thành |
| 3 — Báo cáo & giao ca | QT04 (MB04 snapshot 22h/13h30, phiên bản điều chỉnh, ký 3 cấp), QT05 (MB05 + việc tồn), QT07 (MB08 + MB07); in A4 đủ 8 mẫu biểu | ✅ Hoàn thành |
| 4 — Hoàn thiện theo PDF | 4.3 dung lượng CSDL, 4.4 hash-chain, 4.6 ISR, 4.7 DSS kế hoạch – thực tế, 4.8 tự động hóa + phản biện, 4.9 demo lỗ hổng, 4.10 offline + chịu tải, 4.11 AES-256-GCM | ✅ Hoàn thành |
| 5 — Kiểm thử | Postman Collection + 24 kịch bản E2E tự động trên SQL Server thật: 24/24 PASS (chạy lặp lại 2 lần) | ✅ Hoàn thành |
| 6 — Việc nhóm cần tự làm | Chụp ảnh minh chứng demo, nhật ký sử dụng AI (Mục 7 PDF), mở Pull Request vào `main` để review | ⏳ Chờ nhóm thực hiện |

## Tiêu chí hoàn thành (Definition of Done)
1. Chức năng có liên kết mã từ BFD/DFD và bảng trong ERD/RM (xem `DOI_CHIEU_BAO_CAO.md`).
2. Có kiểm tra đầu vào, phân quyền, xử lý lỗi và transaction với thao tác nhiều bảng.
3. Có dữ liệu giả lập và test ca đúng/sai quan trọng (xem `TEST_AND_BUG_LOG.md`).
4. Build được; thành viên khác pull về chạy theo README.
5. Đã chạy demo thực tế mới ghi “Hoàn thành” trong quyển báo cáo.
