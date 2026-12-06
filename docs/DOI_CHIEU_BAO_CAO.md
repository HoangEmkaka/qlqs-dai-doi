# Đối Chiếu Thiết Kế Báo Cáo (BT1–BT2–BT3 & PDF) Với Mã Nguồn

| Quy trình / Mục BTL | Mã chức năng BFD/DFD | Endpoint C# Backend | Bảng CSDL chính | Màn hình React + Tailwind | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Danh mục lõi** | Quản trị K01–K03 | `/api/don-vi`, `/api/the-ra-ngoai`, `/api/quan-nhan`, `/api/tai-khoan` | `DONVI`, `THERANGOAI`, `QUANNHAN`, `TAIKHOAN` | `DanhMucView.tsx` | Hoàn thành |
| **QT01 (MB01)** | `02.01.01`, `01.01.02`, `03.01.03`, `01.01.04`, `01.01.05`, `01.01.06` | `/api/ra-ngoai/*` | `DANGKYRANGOAI`, `THERANGOAI` | `SoDangKyView.tsx` (Tab MB01) | Hoàn thành |
| **QT02 (MB02)** | `02.02.01`, `01.02.02`, `03.02.03`, `01.02.04`, `01.02.05`, `01.02.06` | `/api/kham-benh/*` | `DANGKYKHAMBENH` | `SoDangKyView.tsx` (Tab MB02) | Hoàn thành |
| **QT03 (MB03)** | `02.03.01`, `01.03.02`, `03.03.03`, `01.03.04`, `01.03.05` | `/api/tiep-khach/*` | `DANGKYTIEPKHACH` | `SoDangKyView.tsx` (Tab MB03) | Hoàn thành |
| **QT04 (MB04)** | `01.04.01`, `01.04.02`, `01.04.03`, `01.04.04`, `02.04.05`, `03.04.06` | `/api/bao-cao-ngay/*` | `BAOCAO_QUANSO_NGAY`, `CT_BAOCAO_NGAY_DONVI`, `BAO_QUANSO_LOP` | `BaoCaoGiaoCaThangView.tsx` (`mb04`) | Hoàn thành |
| **QT05 (MB05)** | `01.05.01`, `01.05.02`, `01.05.03`, `03.05.04` | `/api/giao-ca/*` | `GIAOCA`, `VIEC_TON_GIAOCA` | `BaoCaoGiaoCaThangView.tsx` (`mb05`) | Hoàn thành |
| **QT06 (MB06)** | `03.06.01`, `02.06.02`, `01.06.03`, `01.06.04`, `01.06.05`, `01.06.06`, `01.06.07` | `/api/nhiem-vu/*` | `PHIEUHUYDONG`, `CT_PHIEUHUYDONG` | `NhiemVuView.tsx` | Hoàn thành |
| **QT07 (MB07, MB08)** | `03.07.01`, `03.07.02`, `01.07.03`, `03.07.04` | `/api/bien-dong/*`, `/api/bao-cao-thang/*` | `BIENDONG`, `BAOCAO_THANG_SNAPSHOT` | `BaoCaoGiaoCaThangView.tsx` (`qt07`) | Hoàn thành |
| **Mục 4.6 (ISR)** | Trinh sát (R), Giám sát (S), Tình báo (I) | `/api/isr/*` | `ISR_DIEMDANH_TRINHSAT`, `ISR_CANHBAO_TINHBAO` | `NangCaoView.tsx` (`isr-auto`) | Hoàn thành |
| **Mục 4.7 (DSS)** | Kế hoạch vs Thực tế & Gợi ý quyết định | `/api/ke-hoach-dss/*` | `KEHOACH_QUANSO` | `NangCaoView.tsx` (`dss`) | Hoàn thành |
| **Mục 4.8 (Auto-C2)** | Tự động hóa chỉ huy toàn bộ & Phản biện | `/api/tu-dong-hoa/*` | `PHIEUHUYDONG`, `QUANNHAN` | `NangCaoView.tsx` (`isr-auto`) | Hoàn thành |
| **Mục 4.3, 4.4, 4.9–4.11** | Dung lượng, Hash-Chain, Offline, Benchmark, AES-256 | `/api/kiem-soat/*`, `/api/sync/*` | `NHATKY_KIEMSOAT`, `SYNC_OFFLINE_LOG` | `NangCaoView.tsx` (`security`) | Hoàn thành |
