# Tư Liệu Đối Chiếu Viết Quyển Báo Cáo Word (Mục 4.3 – 4.12)

> Tài liệu này tổng hợp chính xác các thay đổi CSDL, giải pháp kiểm soát, thuật toán và nhật ký phản biện AI đã hiện thực hóa trong mã nguồn nhánh `feat_namkhanh` để các thành viên đưa vào quyển báo cáo Word đảm bảo **khớp 100% giữa báo cáo và chương trình**.

---

## 1. Bảng Thiết Kế Kiểm Soát & Đối Chiếu CSDL Trước / Sau (Mục 4.4)

| STT | Điểm hở của HTTT ban đầu (CSDL Lần 1 - BT3) | Trạng thái phát sinh đe dọa | Giải pháp kiểm soát đã cài đặt | Truy vết thay đổi cụ thể trong CSDL & Chương trình |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Chưa có định danh người dùng và phân quyền theo 3 bộ phận DFD. | Trực ban tự phê duyệt đơn thay Chỉ huy; Lớp trưởng lớp này sửa dữ liệu lớp khác. | Xác thực JWT + `BCrypt` (khóa 5 phút khi sai 5 lần) + Phân quyền RBAC kết hợp ABAC theo đơn vị (`madv_phamvi`). | Thêm bảng `B10. TAIKHOAN`; kiểm tra quyền tại `BaseApiController.cs` (`RequireRoles`, `EnforceUnitScope`). |
| 2 | Cột `chihuyduyet` chỉ lưu chuỗi họ tên, không lưu trạng thái luồng và dấu thời gian. | Giả mạo chữ ký duyệt hoặc cấp thẻ khi đơn mới ở bước đề xuất. | Chuẩn hóa máy trạng thái (`CHO_TRUC_BAN` $\rightarrow$ `CHO_DUYET` $\rightarrow$ `DA_DUYET` / `TU_CHOI` $\rightarrow$ `DANG_VANG` $\rightarrow$ `DA_VE`). | Bổ sung cột `trangthai_luot`, `maqn_dexuat`, `maqn_trucban`, `maqn_duyet`, `tg_dangky`, `tg_duyet` trên `DANGKYRANGOAI`, `DANGKYKHAMBENH`, `DANGKYTIEPKHACH`. |
| 3 | Không có khóa giao dịch xuyên bảng khi tạo lượt vắng và cấp thẻ. | 1 quân nhân phát sinh 2 lượt vắng đồng thời hoặc 2 trực ban cấp trùng 1 thẻ ra ngoài. | Thực thi Transaction mức `Serializable` kết hợp khóa dòng `WITH (UPDLOCK, HOLDLOCK)`. | Cài đặt tại `AuditAndGuardService.AssertSoldierAvailableAsync` và `SoDangKyController.CapTheRaNgoai`. |
| 4 | `MB04` và `MB07` ở thiết kế lần 1 chỉ truy vấn động, chưa lưu bản chốt bất biến. | Sửa lùi dữ liệu quá khứ làm thay đổi số liệu báo cáo đã gửi Tiểu đoàn; thiếu chữ ký xác nhận của Lớp trưởng. | Cơ chế **Snapshot + Versioning**: Chốt báo cáo sinh mã `integrity_hash` (`SHA-256`), muốn sửa phải tạo `phien_ban + 1` kèm `lydo_dieuchinh`; chặn Chỉ huy ký nếu Lớp trưởng chưa xác nhận đủ. | Thêm bảng `B12. BAOCAO_QUANSO_NGAY`, `B13. CT_BAOCAO_NGAY_DONVI`, `B14. BAOCAO_THANG_SNAPSHOT`, `B20. BAO_QUANSO_LOP`. |
| 5 | Không có nhật ký truy vết hành động sửa/xóa dữ liệu. | Người quản trị hoặc kẻ tấn công can thiệp trực tiếp bảng dữ liệu mà không bị phát hiện. | Nhật ký kiểm soát gắn **chuỗi băm liên hoàn (`prev_hash` $\rightarrow$ `curr_hash` SHA-256)**. | Thêm bảng `B11. NHATKY_KIEMSOAT` và API xác minh chuỗi băm `/api/kiem-soat/audit-logs`. |

---

## 2. Thiết Kế Mô Đun ISR Cho Hệ Thống (Mục 4.6)

| Thành phần | Mô tả thực hiện | Vị trí tích hợp | Thay đổi CSDL | Thay đổi Chương trình |
| :--- | :--- | :--- | :--- | :--- |
| **R – Reconnaissance (Trinh sát)** | Điểm danh đột xuất tại phòng học/khu nội vụ đối chiếu tức thời với quân số hệ thống; quét mã QR trên thẻ ra ngoài tại cổng trực ban. | Quy trình `QT01` (cấp/thu thẻ) và kiểm tra đột xuất của Trực chỉ huy/Trực ban. | Thêm cột `ma_qr` vào `THERANGOAI`; thêm bảng `B16. ISR_DIEMDANH_TRINHSAT`. | Endpoint `POST /api/isr/trinh-sat`, `POST /api/isr/quet-qr-the`; giao diện `NangCaoView.tsx` (mục ISR). |
| **S – Surveillance (Giám sát)** | Theo dõi liên tục đồng hồ đếm ngược giờ hẹn về của quân nhân đang ra ngoài, quân nhân nằm viện dài ngày và tỷ lệ quân số SSCĐ từng lớp. | Bảng điều khiển trung tâm Trực ban & Chỉ huy 24/7. | Thêm bảng `B17. ISR_CANHBAO_TINHBAO` (`phan_loai_isr = 'SURVEILLANCE'`). | Endpoint `GET /api/isr/overview`, `GET /api/ra-ngoai/qua-gio` và Dashboard cảnh báo nóng. |
| **I – Intelligence (Tình báo)** | Phân tích phát hiện cụm ca bệnh truyền nhiễm theo lớp (ví dụ $\ge 3$ ca sốt/cúm trong cùng lớp) và thống kê quy luật vi phạm giờ giấc theo cá nhân/đơn vị. | Hỗ trợ Chỉ huy chủ động phòng dịch quân y và chấn chỉnh kỷ luật trước khi xảy ra vi phạm lớn. | Truy vấn phân tích tổng hợp trên `DANGKYKHAMBENH`, `DANGKYRANGOAI` và lưu cảnh báo `INTELLIGENCE` vào `B17`. | Thuật toán phân tích cụm bệnh lý & xếp hạng kỷ luật trong `NangCaoController.GetIsrOverview`. |

---

## 3. Hai Phân Hệ Kế Hoạch – Thực Tế & Hỗ Trợ Ra Quyết Định DSS (Mục 4.7)

- **Phân hệ Lên kế hoạch (`B18. KEHOACH_QUANSO`)**: Lưu chế độ trực (`THUONG_XUYEN`, `TANG_CUONG`, `CAO_DIEM`), định mức tỷ lệ có mặt tối thiểu (`tyle_comat_min`) và hạn mức ra ngoài đồng thời tối đa (`hanmuc_rangoai_max`) theo từng đơn vị/ngày.
- **Phân hệ Thực tế**: Tổng hợp quân số có mặt/vắng thực tế từ `MB01`–`MB08`.
- **3 Quyết định được hỗ trợ**:
  1. *Hỗ trợ Chỉ huy duyệt đơn ra ngoài* (`/api/ke-hoach-dss/goi-y-duyet/{maqn}`): Tính tỷ lệ có mặt sau duyệt so với `tyle_comat_min`, số thẻ sẵn sàng và lịch sử về muộn của quân nhân để đề xuất `DE_XUAT_DUYET` / `CAN_NHAC_KY` / `KHUYEN_NGHI_TU_CHOI`.
  2. *Hỗ trợ phân bổ lực lượng làm nhiệm vụ đột xuất* (`/api/ke-hoach-dss/goi-y-huy-dong`): Lọc quân nhân đang có mặt, sắp xếp tăng dần theo số lượt đã làm nhiệm vụ (cân bằng tải công bằng) và lấy xoay vòng đều giữa các lớp (`Round-Robin`).
  3. *Cảnh báo độ lệch Kế hoạch – Thực tế* (`/api/ke-hoach-dss/doi-chieu`): Tính $\Delta = CM_{\text{thực tế}} - QS_{\text{tối thiểu kế hoạch}}$ để cảnh báo các lớp vi phạm định mức trực SSCĐ.

---

## 4. Gợi Ý Nội Dung Nhật Ký Sử Dụng AI & Phản Biện Kết Quả AI (Mục 4.12 & Mục 7)

Khi lập bảng Nhật ký sử dụng AI trong quyển báo cáo, nhóm có thể trích dẫn trung thực các tình huống phát hiện lỗi thực tế rất giá trị sau:
1. **Phát hiện lệch chuẩn thiết kế CSDL & nghiệp vụ trong bộ khung khởi tạo**: Bộ khung code ban đầu sinh 16 bảng dùng khóa `INT IDENTITY`, thiếu quy trình `QT07` (`MB07`, `MB08`), thiếu vai trò Lớp trưởng (`BP2`) và ghi sai quy tắc *"nhiệm vụ trong doanh trại tính vắng"* (ngược với đặc tả `BT1–BT3`). Nhóm đã rà soát, bác bỏ cấu trúc lệch và thiết kế lại kiến trúc CSDL 2 tầng bám sát 10 bảng chuẩn `BT3`.
2. **Phát hiện khe hở logic thời điểm tính vắng đi khám (`sp_MB04_ChiTietQuanSo`)**: Câu truy vấn ban đầu chỉ lọc `tgvao <= @ThoiDiem` nên bỏ sót trường hợp quân nhân đã được Chỉ huy duyệt đi khám tại quân y trong ngày nhưng chưa có kết luận nhập viện (`tgvao IS NULL`). Nhóm đã bổ sung điều kiện kiểm tra `chihuyduyet IS NOT NULL AND tgra IS NULL` trong ngày.
3. **Phát hiện lỗi bất biến khi kiểm thử tự động lặp lại & lỗi bảng mã log tiếng Việt**: Ghi nhận chi tiết tại [TEST_AND_BUG_LOG.md](TEST_AND_BUG_LOG.md) (`BUG-TEST-01`, `BUG-LOG-01`).
