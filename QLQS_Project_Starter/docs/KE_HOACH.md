# Kế hoạch phát triển theo giai đoạn

## Giai đoạn 0 — Khởi tạo và khóa thiết kế
- Chốt stack, tên 16 bảng, PK/FK, quy tắc trạng thái, quy tắc snapshot; thống nhất README.
- Tạo GitHub Private, thiết lập nhánh `main` và các nhánh chức năng.
- Mỗi người clone, chạy API health và giao diện, tạo PR thử.
- **Đầu ra:** project chạy trên mọi máy nhóm, sơ đồ/SQL và code cùng tên.

## Giai đoạn 1 — Hồ sơ và hệ thống người dùng
- CRUD đơn vị/chức vụ; quản lý hồ sơ và lịch sử điều chuyển có quyết định.
- Xác thực, vai trò Trực ban / Chỉ huy / Quản trị; kiểm tra quyền tại API (không chỉ giao diện).
- Test trùng mã, chuyển lớp, người đã điều chuyển, quyền xem/sửa.

## Giai đoạn 2 — Nghiệp vụ phát sinh vắng
- MB01: tạo đăng ký ra ngoài, duyệt, cấp thẻ, ghi nhận trở về, thu thẻ.
- MB02: đăng ký đi khám, duyệt, kết luận, ghi nhận thời điểm về.
- MB03: tiếp khách, duyệt, kết thúc.
- Nhiệm vụ: lập nhiệm vụ, phân công, kiểm đếm, hoàn thành, phân biệt trong/ngoài doanh trại.
- **Điểm kiểm soát bắt buộc:** không để 1 quân nhân có 2 lượt vắng đang hiệu lực đồng thời; mọi thay đổi trạng thái phải trong transaction.

## Giai đoạn 3 — Báo cáo và giao ca
- Tổng hợp MB04 theo lớp, sĩ quan/học viên và mốc 22:00 / 13:30 hôm sau.
- Chốt snapshot cùng danh sách người vắng, sửa bằng phiên bản mới + lý do.
- Bàn giao MB05, người giao/nhận, việc tồn và ký xác nhận theo quy trình giấy.
- Xuất/in mẫu minh họa, đối chiếu với số liệu giả lập bằng test tự động.

## Giai đoạn 4 — Hoàn thiện theo PDF giáo viên
- Biểu đồ so sánh kế hoạch – thực tế, cảnh báo quá giờ về/chưa nhận bàn giao.
- ISR theo nội dung giáo viên thống nhất; mô phỏng tự động hóa và phản biện.
- Kiểm thử offline/mất kết nối, sao lưu/phục hồi, riêng tư, chịu tải.
- Bổ sung ảnh minh chứng demo, bảng trạng thái module và nhật ký sử dụng AI.

## Tiêu chí hoàn thành (Definition of Done)
1. Chức năng có liên kết mã từ BFD/DFD và bảng trong ERD/RM.
2. Có kiểm tra đầu vào, phân quyền, xử lý lỗi và transaction với thao tác nhiều bảng.
3. Có dữ liệu giả lập và test ca đúng/sai quan trọng.
4. Build được; thành viên khác pull về chạy theo README.
5. Đã chạy demo thực tế mới ghi “Hoàn thành” trong quyển báo cáo.

## Phân công gợi ý (nhóm tự thống nhất)
- Người 1: dữ liệu/CRUD hồ sơ, cấu hình SQL.
- Người 2: MB01–MB03, nhiệm vụ và kiểm soát trạng thái.
- Người 3: báo cáo MB04/MB05, UI và kiểm thử xuyên suốt.
- Cả nhóm: PR review, an toàn, minh chứng và vấn đáp.
