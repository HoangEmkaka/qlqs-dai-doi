-- ============================================================================
-- TẦNG 2: MỞ RỘNG CSDL SAU THIẾT KẾ KIỂM SOÁT, ISR, DSS, OFFLINE & RIÊNG TƯ
-- Đáp ứng Mục 4.4 (Kiểm soát), 4.6 (ISR), 4.7 (DSS Kế hoạch - Thực tế),
-- 4.8 (Tự động hóa), 4.10 (Chịu tải & Offline), 4.11 (Quyền riêng tư)
-- ============================================================================
SET XACT_ABORT ON;

-- 1. Bổ sung trường kiểm soát & bảo mật trên các bảng lõi (đối chiếu Trước/Sau)
IF COL_LENGTH('dbo.THERANGOAI', 'ma_qr') IS NULL
    ALTER TABLE dbo.THERANGOAI ADD ma_qr VARCHAR(64) NULL, cap_nhat_cuoi DATETIME2 NOT NULL DEFAULT SYSDATETIME();
GO

IF COL_LENGTH('dbo.QUANNHAN', 'sdt_enc') IS NULL
    ALTER TABLE dbo.QUANNHAN ADD
        sdt_enc        NVARCHAR(300) NULL,
        quequan_enc    NVARCHAR(500) NULL,
        sdt_blind_idx  CHAR(64)      NULL,
        ngay_capnhat   DATETIME2     NOT NULL DEFAULT SYSDATETIME();
GO

IF COL_LENGTH('dbo.DANGKYRANGOAI', 'trangthai_luot') IS NULL
    ALTER TABLE dbo.DANGKYRANGOAI ADD
        trangthai_luot NVARCHAR(25)  NOT NULL DEFAULT N'CHO_DUYET',
        maqn_dexuat    NVARCHAR(10)  NULL,
        maqn_trucban   NVARCHAR(10)  NULL,
        maqn_duyet     NVARCHAR(10)  NULL,
        tg_dangky      DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
        tg_duyet       DATETIME2     NULL;
GO

IF COL_LENGTH('dbo.DANGKYKHAMBENH', 'trangthai_luot') IS NULL
    ALTER TABLE dbo.DANGKYKHAMBENH ADD
        trangthai_luot NVARCHAR(25)  NOT NULL DEFAULT N'CHO_DUYET',
        canbenh_enc    NVARCHAR(500) NULL,
        ketluanqy_enc  NVARCHAR(600) NULL,
        muc_riengtu    NVARCHAR(20)  NOT NULL DEFAULT N'THONG_THUONG',
        noi_dieu_tri   NVARCHAR(20)  NULL,
        maqn_dexuat    NVARCHAR(10)  NULL,
        maqn_trucban   NVARCHAR(10)  NULL,
        maqn_duyet     NVARCHAR(10)  NULL,
        tg_dangky      DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
        tg_duyet       DATETIME2     NULL;
GO

IF COL_LENGTH('dbo.DANGKYTIEPKHACH', 'trangthai_luot') IS NULL
    ALTER TABLE dbo.DANGKYTIEPKHACH ADD
        trangthai_luot  NVARCHAR(25) NOT NULL DEFAULT N'CHO_DUYET',
        ten_khach       NVARCHAR(50) NULL,
        gio_hen_ketthuc TIME(0)      NULL,
        maqn_dexuat     NVARCHAR(10) NULL,
        maqn_trucban    NVARCHAR(10) NULL,
        maqn_duyet      NVARCHAR(10) NULL,
        tg_dangky       DATETIME2    NOT NULL DEFAULT SYSDATETIME(),
        tg_duyet        DATETIME2    NULL,
        ghichu          NVARCHAR(150) NULL;
GO

IF COL_LENGTH('dbo.GIAOCA', 'trangthai_gc') IS NULL
    ALTER TABLE dbo.GIAOCA ADD
        trangthai_gc    NVARCHAR(25)  NOT NULL DEFAULT N'CHO_NHAN',
        chenhlech_gc    NVARCHAR(500) NULL,
        tg_nhanphien    DATETIME2     NULL,
        tg_chihuy_ky    DATETIME2     NULL,
        maqn_chihuy     NVARCHAR(10)  NULL,
        integrity_hash  CHAR(64)      NULL;
GO

IF COL_LENGTH('dbo.PHIEUHUYDONG', 'so_luong_yeucau') IS NULL
    ALTER TABLE dbo.PHIEUHUYDONG ADD
        so_luong_yeucau  INT          NOT NULL DEFAULT 2,
        muc_khan_cap     NVARCHAR(20) NOT NULL DEFAULT N'BINH_THUONG',
        nguon_tao        NVARCHAR(20) NOT NULL DEFAULT N'THU_CONG',
        maqn_chihuy_giao NVARCHAR(10) NULL;
GO

IF COL_LENGTH('dbo.BIENDONG', 'trangthai_apdung') IS NULL
    ALTER TABLE dbo.BIENDONG ADD
        trangthai_apdung NVARCHAR(20) NOT NULL DEFAULT N'DA_AP_DUNG',
        tg_apdung        DATETIME2    NULL,
        nguoi_luu        NVARCHAR(10) NULL,
        integrity_hash   CHAR(64)     NULL;
GO

-- 2. B10. TAIKHOAN (Xác thực & Phân quyền RBAC + Phạm vi đơn vị ABAC)
IF OBJECT_ID(N'dbo.TAIKHOAN', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.TAIKHOAN (
        matk           NVARCHAR(15)  NOT NULL PRIMARY KEY,
        username       NVARCHAR(40)  NOT NULL UNIQUE,
        password_hash  NVARCHAR(120) NOT NULL,
        hoten_hienthi  NVARCHAR(50)  NOT NULL,
        vaitro         NVARCHAR(20)  NOT NULL
                       CHECK (vaitro IN (N'ADMIN', N'BP3_CHIHUY', N'BP1_TRUCBAN', N'BP2_LOPTRUONG', N'MT1_QUANNHAN')),
        maqn           NVARCHAR(10)  NULL REFERENCES dbo.QUANNHAN(maqn),
        madv_phamvi    NVARCHAR(10)  NULL REFERENCES dbo.DONVI(madv),
        so_lan_sai     INT           NOT NULL DEFAULT 0,
        khoa_den       DATETIME2     NULL,
        trangthai      NVARCHAR(20)  NOT NULL DEFAULT N'HOAT_DONG',
        ngay_tao       DATETIME2     NOT NULL DEFAULT SYSDATETIME()
    );
END;
GO

-- 3. B11. NHATKY_KIEMSOAT (Audit Log kèm chuỗi băm Hash-Chain SHA-256)
IF OBJECT_ID(N'dbo.NHATKY_KIEMSOAT', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.NHATKY_KIEMSOAT (
        id            INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        thoigian      DATETIME2         NOT NULL DEFAULT SYSDATETIME(),
        username      NVARCHAR(40)      NOT NULL,
        vaitro        NVARCHAR(20)      NOT NULL,
        hanhdong      NVARCHAR(60)      NOT NULL,
        bang_tacdong  NVARCHAR(40)      NOT NULL,
        khoa_ban_ghi  NVARCHAR(40)      NULL,
        chi_tiet      NVARCHAR(600)     NULL,
        ip_client     NVARCHAR(45)      NULL,
        prev_hash     CHAR(64)          NOT NULL,
        curr_hash     CHAR(64)          NOT NULL
    );
END;
GO

-- 4. B12. BAOCAO_QUANSO_NGAY (Snapshot MB04 mốc 22h & 13h30 + Phiên bản điều chỉnh)
IF OBJECT_ID(N'dbo.BAOCAO_QUANSO_NGAY', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.BAOCAO_QUANSO_NGAY (
        mabc             NVARCHAR(20)  NOT NULL PRIMARY KEY,
        ngay_bc          DATE          NOT NULL,
        moc_bc           NVARCHAR(10)  NOT NULL CHECK (moc_bc IN (N'22h', N'13h30')),
        phien_ban        INT           NOT NULL DEFAULT 1,
        mabc_goc         NVARCHAR(20)  NULL REFERENCES dbo.BAOCAO_QUANSO_NGAY(mabc),
        lydo_dieuchinh   NVARCHAR(200) NULL,
        thoidiem_chot    DATETIME      NOT NULL,
        maqn_trucban     NVARCHAR(10)  NOT NULL REFERENCES dbo.QUANNHAN(maqn),
        maqn_trucchihuy  NVARCHAR(10)  NULL REFERENCES dbo.QUANNHAN(maqn),
        tong_qs          INT           NOT NULL,
        tong_comat       INT           NOT NULL,
        tong_vang        INT           NOT NULL,
        trangthai_bc     NVARCHAR(25)  NOT NULL DEFAULT N'CHO_LOP_KY',
        tg_chihuy_ky     DATETIME2     NULL,
        integrity_hash   CHAR(64)      NOT NULL,
        ghichu           NVARCHAR(200) NULL
    );
END;
GO

-- 5. B13. CT_BAOCAO_NGAY_DONVI (Chi tiết đối chiếu & chữ ký xác nhận của Lớp trưởng)
IF OBJECT_ID(N'dbo.CT_BAOCAO_NGAY_DONVI', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.CT_BAOCAO_NGAY_DONVI (
        id                 INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        mabc               NVARCHAR(20)  NOT NULL REFERENCES dbo.BAOCAO_QUANSO_NGAY(mabc),
        madv               NVARCHAR(10)  NOT NULL REFERENCES dbo.DONVI(madv),
        tendv              NVARCHAR(30)  NOT NULL,
        qs_sq              INT           NOT NULL,
        qs_hv              INT           NOT NULL,
        cm_sq              INT           NOT NULL,
        cm_hv              INT           NOT NULL,
        vang_sq            INT           NOT NULL,
        vang_hv            INT           NOT NULL,
        lydo_vang          NVARCHAR(400) NULL,
        qs_lop_bao         INT           NULL,
        vang_lop_bao       INT           NULL,
        lech_qs            BIT           NOT NULL DEFAULT 0,
        loptruong_xacnhan  BIT           NOT NULL DEFAULT 0,
        hoten_loptruong    NVARCHAR(30)  NULL,
        tg_xacnhan         DATETIME2     NULL,
        ghichu             NVARCHAR(200) NULL
    );
END;
GO

-- 6. B14. BAOCAO_THANG_SNAPSHOT (Lưu bản chốt & ký duyệt MB07)
IF OBJECT_ID(N'dbo.BAOCAO_THANG_SNAPSHOT', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.BAOCAO_THANG_SNAPSHOT (
        mabc_thang       NVARCHAR(20)   NOT NULL PRIMARY KEY,
        sohieu_bc        NVARCHAR(30)   NOT NULL,
        tu_ngay          DATE           NOT NULL,
        den_ngay         DATE           NOT NULL,
        nguoi_lap        NVARCHAR(60)   NOT NULL,
        maqn_nguoilap    NVARCHAR(10)   NULL REFERENCES dbo.QUANNHAN(maqn),
        chihuy_duyet     NVARCHAR(60)   NULL,
        maqn_chihuy      NVARCHAR(10)   NULL REFERENCES dbo.QUANNHAN(maqn),
        trangthai        NVARCHAR(25)   NOT NULL DEFAULT N'CHO_DUYET',
        lydo_dieu_chinh  NVARCHAR(200)  NULL,
        json_quan_so     NVARCHAR(MAX)  NOT NULL,
        json_vang_mat    NVARCHAR(MAX)  NOT NULL,
        json_bien_dong   NVARCHAR(MAX)  NOT NULL,
        ngay_lap         DATETIME2      NOT NULL DEFAULT SYSDATETIME(),
        tg_duyet         DATETIME2      NULL,
        integrity_hash   CHAR(64)       NOT NULL
    );
END;
GO

-- 7. B15. VIEC_TON_GIAOCA (Theo dõi việc bàn giao cần giải quyết giữa các phiên trực)
IF OBJECT_ID(N'dbo.VIEC_TON_GIAOCA', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.VIEC_TON_GIAOCA (
        maviec          INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        magc            NVARCHAR(15)  NOT NULL REFERENCES dbo.GIAOCA(magc),
        loai_viec       NVARCHAR(30)  NOT NULL,
        noi_dung        NVARCHAR(300) NOT NULL,
        muc_uu_tien     NVARCHAR(20)  NOT NULL DEFAULT N'CAO',
        trangthai_xuly  NVARCHAR(20)  NOT NULL DEFAULT N'CHUA_XU_LY',
        ketqua_xuly     NVARCHAR(300) NULL,
        nguoi_xuly      NVARCHAR(60)  NULL,
        tg_hoanthanh    DATETIME2     NULL
    );
END;
GO

-- 8. B16. ISR_DIEMDANH_TRINHSAT (Mục 4.6 - Reconnaissance: Điểm danh đột xuất & Quét QR)
IF OBJECT_ID(N'dbo.ISR_DIEMDANH_TRINHSAT', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ISR_DIEMDANH_TRINHSAT (
        madot           NVARCHAR(20)  NOT NULL PRIMARY KEY,
        thoigian        DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
        loai_trinhsat   NVARCHAR(30)  NOT NULL,
        madv            NVARCHAR(10)  NULL REFERENCES dbo.DONVI(madv),
        vi_tri          NVARCHAR(100) NOT NULL,
        nguoi_thuchien  NVARCHAR(60)  NOT NULL,
        qs_hethong      INT           NOT NULL,
        qs_thucte       INT           NOT NULL,
        so_chenhlech    INT           NOT NULL,
        ds_chenhlech    NVARCHAR(300) NULL,
        ket_luan        NVARCHAR(200) NOT NULL
    );
END;
GO

-- 9. B17. ISR_CANHBAO_TINHBAO (Mục 4.6 - Surveillance & Intelligence)
IF OBJECT_ID(N'dbo.ISR_CANHBAO_TINHBAO', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ISR_CANHBAO_TINHBAO (
        macb          NVARCHAR(20)  NOT NULL PRIMARY KEY,
        thoigian      DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
        phan_loai_isr NVARCHAR(20)  NOT NULL CHECK (phan_loai_isr IN (N'RECON', N'SURVEILLANCE', N'INTELLIGENCE')),
        muc_do        NVARCHAR(15)  NOT NULL CHECK (muc_do IN (N'THONG_TIN', N'CANH_BAO', N'NGHIEM_TRONG')),
        madv          NVARCHAR(10)  NULL REFERENCES dbo.DONVI(madv),
        maqn          NVARCHAR(10)  NULL REFERENCES dbo.QUANNHAN(maqn),
        tieu_de       NVARCHAR(120) NOT NULL,
        noi_dung      NVARCHAR(400) NOT NULL,
        de_xuat_xuly  NVARCHAR(300) NULL,
        da_xuly       BIT           NOT NULL DEFAULT 0,
        nguoi_xuly    NVARCHAR(60)  NULL,
        tg_xuly       DATETIME2     NULL
    );
END;
GO

-- 10. B18. KEHOACH_QUANSO (Mục 4.7 - Phân hệ Lên kế hoạch thực hiện)
IF OBJECT_ID(N'dbo.KEHOACH_QUANSO', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.KEHOACH_QUANSO (
        makh                     NVARCHAR(20)  NOT NULL PRIMARY KEY,
        ngay_kh                  DATE          NOT NULL,
        madv                     NVARCHAR(10)  NOT NULL REFERENCES dbo.DONVI(madv),
        che_do_truc              NVARCHAR(25)  NOT NULL DEFAULT N'THUONG_XUYEN',
        noi_dung_kehoach         NVARCHAR(200) NOT NULL,
        tyle_comat_min           INT           NOT NULL DEFAULT 80 CHECK (tyle_comat_min BETWEEN 0 AND 100),
        hanmuc_rangoai_max       INT           NOT NULL DEFAULT 2 CHECK (hanmuc_rangoai_max >= 0),
        maqn_trucban_dukien      NVARCHAR(10)  NULL REFERENCES dbo.QUANNHAN(maqn),
        maqn_trucchihuy_dukien   NVARCHAR(10)  NULL REFERENCES dbo.QUANNHAN(maqn),
        nguoi_lap                NVARCHAR(60)  NOT NULL,
        ngay_tao                 DATETIME2     NOT NULL DEFAULT SYSDATETIME()
    );
END;
GO

-- 11. B19. SYNC_OFFLINE_LOG (Mục 4.10 - Hàng đợi đồng bộ mất kết nối & Xử lý xung đột)
IF OBJECT_ID(N'dbo.SYNC_OFFLINE_LOG', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.SYNC_OFFLINE_LOG (
        id                 INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        idempotency_key    NVARCHAR(64)  NOT NULL UNIQUE,
        loai_thaotac       NVARCHAR(40)  NOT NULL,
        client_timestamp   DATETIME2     NOT NULL,
        server_timestamp   DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
        username           NVARCHAR(40)  NOT NULL,
        payload_json       NVARCHAR(MAX) NOT NULL,
        trangthai_sync     NVARCHAR(20)  NOT NULL CHECK (trangthai_sync IN (N'THANH_CONG', N'XUNG_DOT', N'DA_XU_LY')),
        thongbao_xungdot   NVARCHAR(300) NULL
    );
END;
GO

-- 12. B20. BAO_QUANSO_LOP (Lớp trưởng báo cáo quân số lớp trước 22h để đối chiếu 01.04.01)
IF OBJECT_ID(N'dbo.BAO_QUANSO_LOP', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.BAO_QUANSO_LOP (
        id               INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        ngay_bao         DATE          NOT NULL,
        moc_bao          NVARCHAR(10)  NOT NULL DEFAULT N'22h',
        madv             NVARCHAR(10)  NOT NULL REFERENCES dbo.DONVI(madv),
        qs_tong_bao      INT           NOT NULL,
        qs_comat_bao     INT           NOT NULL,
        qs_vang_bao      INT           NOT NULL,
        chitiet_vang_bao NVARCHAR(300) NULL,
        maqn_loptruong   NVARCHAR(10)  NULL REFERENCES dbo.QUANNHAN(maqn),
        hoten_loptruong  NVARCHAR(30)  NOT NULL,
        thoigian_bao     DATETIME2     NOT NULL DEFAULT SYSDATETIME()
    );
END;
GO

-- 13. Chỉ mục tối ưu hiệu năng truy vấn & chịu tải (Mục 4.10)
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_QN_DV_TrangThai' AND object_id = OBJECT_ID('dbo.QUANNHAN'))
    CREATE INDEX IX_QN_DV_TrangThai ON dbo.QUANNHAN(madv, trangthai) INCLUDE (hoten, capbac, doituong, chucvu);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_DKRN_Active' AND object_id = OBJECT_ID('dbo.DANGKYRANGOAI'))
    CREATE INDEX IX_DKRN_Active ON dbo.DANGKYRANGOAI(maqn, tgdi, tgve) INCLUDE (ngaydk, sothe, tghenve, chihuyduyet);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_DKKB_Active' AND object_id = OBJECT_ID('dbo.DANGKYKHAMBENH'))
    CREATE INDEX IX_DKKB_Active ON dbo.DANGKYKHAMBENH(maqn, ngaykham, tgra) INCLUDE (tgvao, chihuyduyet);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_DKTK_Active' AND object_id = OBJECT_ID('dbo.DANGKYTIEPKHACH'))
    CREATE INDEX IX_DKTK_Active ON dbo.DANGKYTIEPKHACH(maqn, ngaytiep, giove) INCLUDE (giodi, chihuyduyet);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_CTPHD_Active' AND object_id = OBJECT_ID('dbo.CT_PHIEUHUYDONG'))
    CREATE INDEX IX_CTPHD_Active ON dbo.CT_PHIEUHUYDONG(maqn, tinhtrang) INCLUDE (sophieu, giodi, giove);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_BD_QN_Ngay' AND object_id = OBJECT_ID('dbo.BIENDONG'))
    CREATE INDEX IX_BD_QN_Ngay ON dbo.BIENDONG(maqn, ngayhieuluc DESC, mabd DESC) INCLUDE (loaibd, madvcu, madvmoi);
GO
