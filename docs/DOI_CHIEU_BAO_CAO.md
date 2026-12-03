# Đối chiếu thiết kế – mã nguồn

| BFD/DFD | Module API dự kiến | Bảng | Tình trạng starter |
| --- | --- | --- | --- |
| 1. Hồ sơ và biên chế | /api/quan-nhan, /api/don-vi, /api/bien-dong | DONVI, CHUCVU, QUANNHAN, BIENDONG | Chỉ đọc danh sách quân nhân |
| 2. Sổ đăng ký | /api/ra-ngoai, /api/kham-benh, /api/tiep-khach | THERANGOAI, DANGKYRANGOAI, KHAMCHUABENH, TIEPKHACH | Chưa làm |
| 3. Nhiệm vụ đột xuất | /api/nhiem-vu | NHIEMVU, PHANCONG | Chưa làm |
| 4. Báo cáo quân số | /api/bao-cao | BAOCAO, CHITIETBAOCAO, CHITIETVANG | Chưa làm |
| 5. Ca trực | /api/ca-truc | CATRUC, BANGIAOCA, VIECTON | Chưa làm |

**Chưa xây dựng**: xác thực/phân quyền, giao dịch chống trùng lượt vắng, snapshot MB04, đồng bộ offline, ISR, tự động hóa, kiểm thử chịu tải. Chỉ báo cáo là đã triển khai khi demo thực tế.
