-- ============================================================================
-- TẦNG 1: CƠ SỞ DỮ LIỆU LÕI CHUẨN BÁO CÁO BT1 – BT2 – BT3 (MỤC 4.3)
-- Hệ thống Quản lý Quân số Cấp Đại đội (Đại đội 159 - Tiểu đoàn 1)
-- Gồm 10 bảng chuẩn hóa (B01..B09, B08.1) và 7 bộ Stored Procedures (MB01..MB07)
-- Chỉ sử dụng dữ liệu giả lập phục vụ học tập.
-- ============================================================================
SET XACT_ABORT ON;

IF OBJECT_ID(N'dbo.THERANGOAI', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.THERANGOAI (
        sothe      NVARCHAR(10) NOT NULL PRIMARY KEY,
        tinhtrang  NVARCHAR(20) NOT NULL DEFAULT N'Sẵn sàng'
                   CONSTRAINT CK_THERANGOAI_TinhTrang CHECK (tinhtrang IN (N'Sẵn sàng', N'Đang cấp', N'Hỏng', N'Mất'))
    );
END;
GO

IF OBJECT_ID(N'dbo.DONVI', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DONVI (
        madv    NVARCHAR(10) NOT NULL PRIMARY KEY,
        tendv   NVARCHAR(30) NOT NULL UNIQUE,
        loaidv  NVARCHAR(10) NOT NULL
                CONSTRAINT CK_DONVI_Loai CHECK (loaidv IN (N'Lớp', N'Chỉ huy'))
    );
END;
GO

IF OBJECT_ID(N'dbo.QUANNHAN', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.QUANNHAN (
        maqn       NVARCHAR(10)  NOT NULL PRIMARY KEY,
        madv       NVARCHAR(10)  NOT NULL CONSTRAINT FK_QUANNHAN_DONVI REFERENCES dbo.DONVI(madv),
        hoten      NVARCHAR(30)  NOT NULL,
        capbac     NVARCHAR(20)  NOT NULL,
        doituong   NVARCHAR(2)   NOT NULL CONSTRAINT CK_QUANNHAN_DoiTuong CHECK (doituong IN (N'SQ', N'HV')),
        chucvu     NVARCHAR(30)  NOT NULL,
        ngaysinh   DATE          NULL,
        quequan    NVARCHAR(100) NULL,
        sdt        NVARCHAR(15)  NULL,
        trangthai  NVARCHAR(20)  NOT NULL DEFAULT N'Đang quản lý'
                   CONSTRAINT CK_QUANNHAN_TrangThai CHECK (trangthai IN (N'Đang quản lý', N'Đã chuyển đi'))
    );
END;
GO

IF OBJECT_ID(N'dbo.DANGKYRANGOAI', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DANGKYRANGOAI (
        madkrn       NVARCHAR(15)  NOT NULL PRIMARY KEY,
        maqn         NVARCHAR(10)  NOT NULL CONSTRAINT FK_DKRN_QUANNHAN REFERENCES dbo.QUANNHAN(maqn),
        sothe        NVARCHAR(10)  NULL     CONSTRAINT FK_DKRN_THERANGOAI REFERENCES dbo.THERANGOAI(sothe),
        ngaydk       DATE          NOT NULL,
        lydo         NVARCHAR(100) NOT NULL,
        tgdi         DATETIME      NULL,
        tghenve      DATETIME      NOT NULL,
        tgve         DATETIME      NULL,
        chihuyduyet  NVARCHAR(30)  NULL,
        ghichu       NVARCHAR(100) NULL,
        CONSTRAINT CK_DKRN_Ve    CHECK (tgve IS NULL OR tgve >= tgdi),
        CONSTRAINT CK_DKRN_Duyet CHECK (tgdi IS NULL OR chihuyduyet IS NOT NULL)
    );
END;
GO

IF OBJECT_ID(N'dbo.DANGKYKHAMBENH', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DANGKYKHAMBENH (
        makb         NVARCHAR(15)  NOT NULL PRIMARY KEY,
        maqn         NVARCHAR(10)  NOT NULL CONSTRAINT FK_DKKB_QUANNHAN REFERENCES dbo.QUANNHAN(maqn),
        ngaykham     DATE          NOT NULL,
        canbenh      NVARCHAR(100) NOT NULL,
        chihuyduyet  NVARCHAR(30)  NULL,
        ketluanqy    NVARCHAR(200) NULL,
        tgvao        DATETIME      NULL,
        tgra         DATETIME      NULL,
        CONSTRAINT CK_DKKB_Ra CHECK (tgra IS NULL OR tgvao IS NULL OR tgra >= tgvao)
    );
END;
GO

IF OBJECT_ID(N'dbo.DANGKYTIEPKHACH', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.DANGKYTIEPKHACH (
        matk         NVARCHAR(15) NOT NULL PRIMARY KEY,
        maqn         NVARCHAR(10) NOT NULL CONSTRAINT FK_DKTK_QUANNHAN REFERENCES dbo.QUANNHAN(maqn),
        ngaytiep     DATE         NOT NULL,
        giodi        TIME(0)      NULL,
        giove        TIME(0)      NULL,
        vitri        NVARCHAR(50) NOT NULL,
        quanhe       NVARCHAR(30) NOT NULL,
        chihuyduyet  NVARCHAR(30) NULL,
        CONSTRAINT CK_DKTK_Ve CHECK (giove IS NULL OR giove > giodi)
    );
END;
GO

IF OBJECT_ID(N'dbo.GIAOCA', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.GIAOCA (
        magc           NVARCHAR(15)  NOT NULL PRIMARY KEY,
        matbgiao       NVARCHAR(10)  NOT NULL CONSTRAINT FK_GC_TBGIAO REFERENCES dbo.QUANNHAN(maqn),
        matbnhan       NVARCHAR(10)  NULL     CONSTRAINT FK_GC_TBNHAN REFERENCES dbo.QUANNHAN(maqn),
        ngaygiao       DATETIME      NOT NULL,
        tongqs         INT           NOT NULL CHECK (tongqs >= 0),
        sovang         INT           NOT NULL CHECK (sovang >= 0),
        lydovang       NVARCHAR(200) NULL,
        vukhi          NVARCHAR(200) NULL,
        hoatdong       NVARCHAR(500) NULL,
        phandoi        NVARCHAR(500) NULL,
        viecdotxuat    NVARCHAR(500) NULL,
        nhanxet        NVARCHAR(500) NULL,
        viectieptuc    NVARCHAR(500) NULL,
        bangiaososach  NVARCHAR(200) NULL,
        trucchihuy     NVARCHAR(30)  NULL,
        CONSTRAINT CK_GC_Vang CHECK (sovang <= tongqs),
        CONSTRAINT CK_GC_Nhan CHECK (matbnhan IS NULL OR matbnhan <> matbgiao)
    );
END;
GO

IF OBJECT_ID(N'dbo.PHIEUHUYDONG', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.PHIEUHUYDONG (
        sophieu     NVARCHAR(15)  NOT NULL PRIMARY KEY,
        matrucban   NVARCHAR(10)  NOT NULL CONSTRAINT FK_PHD_TRUCBAN REFERENCES dbo.QUANNHAN(maqn),
        ngaylap     DATE          NOT NULL,
        tennv       NVARCHAR(100) NOT NULL,
        noidung     NVARCHAR(300) NULL,
        phamvi      NVARCHAR(20)  NOT NULL CHECK (phamvi IN (N'Trong doanh trại', N'Ngoài doanh trại')),
        diadiem     NVARCHAR(150) NULL,
        batdaudk    DATETIME      NOT NULL,
        ketthucdk   DATETIME      NULL,
        chihuygiao  NVARCHAR(30)  NOT NULL,
        ketthuctt   DATETIME      NULL,
        trangthai   NVARCHAR(20)  NOT NULL DEFAULT N'Đã phân công'
                    CHECK (trangthai IN (N'Đã phân công', N'Đang thực hiện', N'Đã kết thúc')),
        CONSTRAINT CK_PHD_DiaDiem CHECK (phamvi = N'Trong doanh trại' OR diadiem IS NOT NULL)
    );
END;
GO

IF OBJECT_ID(N'dbo.CT_PHIEUHUYDONG', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.CT_PHIEUHUYDONG (
        sophieu    NVARCHAR(15)  NOT NULL CONSTRAINT FK_CTPHD_PHIEU REFERENCES dbo.PHIEUHUYDONG(sophieu),
        maqn       NVARCHAR(10)  NOT NULL CONSTRAINT FK_CTPHD_QUANNHAN REFERENCES dbo.QUANNHAN(maqn),
        giodi      DATETIME      NULL,
        giove      DATETIME      NULL,
        tinhtrang  NVARCHAR(20)  NOT NULL
                   CHECK (tinhtrang IN (N'Đã phân công', N'Đang thực hiện', N'Đã về', N'Đã rút')),
        ghichu     NVARCHAR(100) NULL,
        CONSTRAINT PK_CT_PHIEUHUYDONG PRIMARY KEY (sophieu, maqn),
        CONSTRAINT CK_CTPHD_Ve CHECK (giove IS NULL OR giodi IS NULL OR giove >= giodi)
    );
END;
GO

IF OBJECT_ID(N'dbo.BIENDONG', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.BIENDONG (
        mabd         NVARCHAR(15)  NOT NULL PRIMARY KEY,
        maqn         NVARCHAR(10)  NOT NULL CONSTRAINT FK_BD_QUANNHAN REFERENCES dbo.QUANNHAN(maqn),
        madvcu       NVARCHAR(10)  NULL     CONSTRAINT FK_BD_DONVICU  REFERENCES dbo.DONVI(madv),
        madvmoi      NVARCHAR(10)  NULL     CONSTRAINT FK_BD_DONVIMOI REFERENCES dbo.DONVI(madv),
        loaibd       NVARCHAR(30)  NOT NULL
                     CHECK (loaibd IN (N'Điều chuyển đến', N'Điều chuyển đi', N'Chuyển lớp', N'Thay đổi chức vụ')),
        soqd         NVARCHAR(30)  NOT NULL,
        ngayhieuluc  DATE          NOT NULL,
        chucvucu     NVARCHAR(30)  NULL,
        chucvumoi    NVARCHAR(30)  NULL,
        ghichu       NVARCHAR(200) NULL,
        CONSTRAINT CK_BD_Loai CHECK (
            (loaibd = N'Điều chuyển đến'  AND madvcu IS NULL     AND madvmoi IS NOT NULL) OR
            (loaibd = N'Điều chuyển đi'   AND madvcu IS NOT NULL AND madvmoi IS NULL) OR
            (loaibd = N'Chuyển lớp'       AND madvcu IS NOT NULL AND madvmoi IS NOT NULL AND madvcu <> madvmoi) OR
            (loaibd = N'Thay đổi chức vụ' AND chucvumoi IS NOT NULL))
    );
END;
GO

-- ============================================================================
-- STORED PROCEDURES CHỨNG MINH 7 MẪU BIỂU (MB01 - MB07) CHUẨN BT3
-- ============================================================================

CREATE OR ALTER PROCEDURE dbo.sp_MB01_SoRaVaoDoanhTrai
    @TuNgay DATE,
    @DenNgay DATE
AS
BEGIN
    SET NOCOUNT ON;
    SELECT ROW_NUMBER() OVER (ORDER BY r.ngaydk, r.madkrn) AS STT,
           r.madkrn                             AS MaLuot,
           CONVERT(VARCHAR(10), r.ngaydk, 103)  AS Ngay,
           q.hoten                              AS HoTen,
           q.capbac                             AS CapBac,
           d.tendv                              AS Lop,
           r.lydo                               AS LyDo,
           CONVERT(VARCHAR(16), r.tgdi, 120)    AS ThoiGianDi,
           CONVERT(VARCHAR(16), r.tghenve, 120) AS HenVe,
           CONVERT(VARCHAR(16), r.tgve, 120)    AS ThoiGianVe,
           r.sothe                              AS SoThe,
           r.chihuyduyet                        AS ChiHuyDuyet,
           r.ghichu                             AS GhiChu
    FROM dbo.DANGKYRANGOAI r
         INNER JOIN dbo.QUANNHAN q ON q.maqn = r.maqn
         INNER JOIN dbo.DONVI d    ON d.madv = q.madv
    WHERE r.ngaydk BETWEEN @TuNgay AND @DenNgay
    ORDER BY r.ngaydk, r.madkrn;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_MB02_SoKhamChuaBenh
    @TuNgay DATE,
    @DenNgay DATE
AS
BEGIN
    SET NOCOUNT ON;
    SELECT k.makb                                           AS MaLuot,
           CONVERT(VARCHAR(10), k.ngaykham, 103)            AS NgayThangNam,
           q.hoten + N', ' + q.capbac + N', ' + d.tendv    AS HoTenCapBacDonVi,
           k.canbenh                                        AS CanBenh,
           k.chihuyduyet                                    AS ChiHuyDonViDuyet,
           k.ketluanqy                                      AS KetLuanQuanY,
           CONVERT(VARCHAR(16), k.tgvao, 120)               AS VaoBXaBVien,
           CONVERT(VARCHAR(16), k.tgra, 120)                AS RaBXaBVien
    FROM dbo.DANGKYKHAMBENH k
         INNER JOIN dbo.QUANNHAN q ON q.maqn = k.maqn
         INNER JOIN dbo.DONVI d    ON d.madv = q.madv
    WHERE k.ngaykham BETWEEN @TuNgay AND @DenNgay
    ORDER BY k.ngaykham, k.makb;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_MB03_SoTiepKhach
    @TuNgay DATE,
    @DenNgay DATE
AS
BEGIN
    SET NOCOUNT ON;
    SELECT t.matk                                AS MaLuot,
           CONVERT(VARCHAR(5), t.ngaytiep, 103)  AS NgayThang,
           q.hoten                               AS HoTen,
           d.tendv                               AS Lop,
           CONVERT(VARCHAR(5), t.giodi, 108)     AS Di,
           CONVERT(VARCHAR(5), t.giove, 108)     AS Ve,
           t.vitri                               AS ViTriTiepKhach,
           t.quanhe                              AS QuanHeVoiQuanNhan,
           t.chihuyduyet                         AS ChiHuyPheDuyet
    FROM dbo.DANGKYTIEPKHACH t
         INNER JOIN dbo.QUANNHAN q ON q.maqn = t.maqn
         INNER JOIN dbo.DONVI d    ON d.madv = q.madv
    WHERE t.ngaytiep BETWEEN @TuNgay AND @DenNgay
    ORDER BY t.ngaytiep, t.matk;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_MB04_ThongTinBaoCao
    @ThoiDiem DATETIME,
    @Moc NVARCHAR(10),
    @MaTrucBan NVARCHAR(10),
    @MaTrucChiHuy NVARCHAR(10)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT CONVERT(VARCHAR(10), @ThoiDiem, 103) AS Ngay,
           @Moc                                 AS MocBaoCao,
           tb.hoten                             AS TrucBan,
           ch.hoten                             AS TrucChiHuy
    FROM dbo.QUANNHAN tb CROSS JOIN dbo.QUANNHAN ch
    WHERE tb.maqn = @MaTrucBan AND ch.maqn = @MaTrucChiHuy;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_MB04_ChiTietQuanSo
    @ThoiDiem DATETIME
AS
BEGIN
    SET NOCOUNT ON;
    WITH BD AS (
        SELECT b.maqn,
               CASE WHEN b.loaibd = N'Điều chuyển đi' THEN NULL ELSE b.madvmoi END AS madv,
               ROW_NUMBER() OVER (PARTITION BY b.maqn ORDER BY b.ngayhieuluc DESC, b.mabd DESC) AS rn
        FROM dbo.BIENDONG b
        WHERE b.ngayhieuluc <= CAST(@ThoiDiem AS DATE)
          AND (b.madvmoi IS NOT NULL OR b.loaibd = N'Điều chuyển đi')
    ),
    QS AS (
        SELECT q.maqn, q.hoten, q.doituong, BD.madv
        FROM BD INNER JOIN dbo.QUANNHAN q ON q.maqn = BD.maqn
        WHERE BD.rn = 1 AND BD.madv IS NOT NULL
    ),
    X AS (
        SELECT r.maqn, CASE WHEN r.lydo = N'Đi phép' THEN N'Đi phép' ELSE N'Ra ngoài' END AS lydo, 1 AS uutien
        FROM dbo.DANGKYRANGOAI r
        WHERE r.tgdi <= @ThoiDiem AND (r.tgve IS NULL OR r.tgve > @ThoiDiem)
        UNION ALL
        SELECT k.maqn,
               CASE
                   WHEN k.ketluanqy LIKE N'%bệnh viện%' THEN N'Bệnh viện'
                   WHEN k.tgvao IS NOT NULL THEN N'Bệnh xá'
                   ELSE N'Khám quân y'
               END,
               2
        FROM dbo.DANGKYKHAMBENH k
        WHERE (k.tgvao <= @ThoiDiem AND (k.tgra IS NULL OR k.tgra > @ThoiDiem))
           OR (k.tgvao IS NULL AND k.chihuyduyet IS NOT NULL
               AND k.ngaykham = CAST(@ThoiDiem AS DATE)
               AND (k.tgra IS NULL OR k.tgra > @ThoiDiem))
        UNION ALL
        SELECT t.maqn, N'Tiếp khách', 3
        FROM dbo.DANGKYTIEPKHACH t
        WHERE t.giodi IS NOT NULL
          AND CAST(t.ngaytiep AS DATETIME) + CAST(t.giodi AS DATETIME) <= @ThoiDiem
          AND (t.giove IS NULL OR CAST(t.ngaytiep AS DATETIME) + CAST(t.giove AS DATETIME) > @ThoiDiem)
        UNION ALL
        SELECT c.maqn, N'Nhiệm vụ', 4
        FROM dbo.CT_PHIEUHUYDONG c INNER JOIN dbo.PHIEUHUYDONG p ON p.sophieu = c.sophieu
        WHERE p.phamvi = N'Ngoài doanh trại'
          AND c.giodi <= @ThoiDiem AND (c.giove IS NULL OR c.giove > @ThoiDiem)
    ),
    VANG AS (
        SELECT maqn, lydo, ROW_NUMBER() OVER (PARTITION BY maqn ORDER BY uutien) AS rn FROM X
    ),
    V AS (
        SELECT QS.madv,
               SUM(CASE WHEN QS.doituong = N'SQ' THEN 1 ELSE 0 END) AS vsq,
               SUM(CASE WHEN QS.doituong = N'HV' THEN 1 ELSE 0 END) AS vhv,
               SUM(CASE WHEN VANG.lydo = N'Nhiệm vụ' THEN 1 ELSE 0 END) AS nv,
               STRING_AGG(VANG.lydo + N': ' + QS.hoten, N'; ') WITHIN GROUP (ORDER BY VANG.lydo, QS.hoten) AS LyDoVang
        FROM VANG INNER JOIN QS ON QS.maqn = VANG.maqn
        WHERE VANG.rn = 1
        GROUP BY QS.madv
    ),
    R AS (
        SELECT d.madv, d.tendv,
               (SELECT COUNT(*) FROM QS WHERE QS.madv = d.madv AND QS.doituong = N'SQ') AS qssq,
               (SELECT COUNT(*) FROM QS WHERE QS.madv = d.madv AND QS.doituong = N'HV') AS qshv,
               COALESCE(V.vsq, 0) AS vsq, COALESCE(V.vhv, 0) AS vhv, V.LyDoVang,
               (SELECT TOP 1 q.hoten FROM dbo.QUANNHAN q
                WHERE q.madv = d.madv AND q.trangthai = N'Đang quản lý'
                  AND q.chucvu IN (N'Lớp trưởng', N'Phó đại đội trưởng')
                ORDER BY q.chucvu) AS loptruong,
               CASE WHEN V.nv > 0 THEN CAST(V.nv AS NVARCHAR(3)) + N' đ/c làm nhiệm vụ đột xuất ngoài doanh trại' END AS ghichu
        FROM dbo.DONVI d LEFT JOIN V ON V.madv = d.madv
    )
    SELECT madv AS MaDV, TT, DonVi, QS_SQ, QS_HV, QS_Cong, CM_SQ, CM_HV, CM_Cong, Vang_SQ, Vang_HV, Vang_Cong, LyDoVang, LopTruong, GhiChu
    FROM (
        SELECT 1 AS Nhom, madv AS ThuTu, madv,
               CAST(ROW_NUMBER() OVER (ORDER BY madv) AS NVARCHAR(3)) AS TT, tendv AS DonVi,
               qssq AS QS_SQ, qshv AS QS_HV, qssq + qshv AS QS_Cong,
               qssq - vsq AS CM_SQ, qshv - vhv AS CM_HV, qssq + qshv - vsq - vhv AS CM_Cong,
               vsq AS Vang_SQ, vhv AS Vang_HV, vsq + vhv AS Vang_Cong,
               LyDoVang, loptruong AS LopTruong, ghichu AS GhiChu
        FROM R
        UNION ALL
        SELECT 2, N'', N'TONG', N'', N'TỔNG',
               SUM(qssq), SUM(qshv), SUM(qssq + qshv),
               SUM(qssq - vsq), SUM(qshv - vhv), SUM(qssq + qshv - vsq - vhv),
               SUM(vsq), SUM(vhv), SUM(vsq + vhv), NULL, NULL, NULL
        FROM R
    ) X
    ORDER BY Nhom, ThuTu;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_MB05_SoGiaoCa
    @MaGiaoCa NVARCHAR(15)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT g.magc                     AS MaGiaoCa,
           CONVERT(VARCHAR(10), g.ngaygiao, 103) AS Ngay,
           CONVERT(VARCHAR(16), g.ngaygiao, 120) AS NgayGioGiao,
           g.tongqs                   AS TongQuanSo,
           g.tongqs - g.sovang        AS CoMat,
           g.sovang                   AS VangMat,
           g.lydovang                 AS LyDoVangMat,
           g.vukhi                    AS VuKhiTrangBiMangRa,
           g.hoatdong                 AS HoatDongChinh,
           g.phandoi                  AS TinhHinhPhanDoi,
           g.viecdotxuat              AS ViecDotXuat,
           g.nhanxet                  AS NhanXetNoiVu,
           g.viectieptuc              AS ViecCanTiepTuc,
           g.bangiaososach            AS BanGiaoSoSachTrangBi,
           g.trucchihuy               AS TrucChiHuy,
           tn.hoten                   AS TrucBanNhanPhien,
           tg.hoten                   AS TrucBanGiaoPhien
    FROM dbo.GIAOCA g
         INNER JOIN dbo.QUANNHAN tg ON tg.maqn = g.matbgiao
         LEFT  JOIN dbo.QUANNHAN tn ON tn.maqn = g.matbnhan
    WHERE g.magc = @MaGiaoCa;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_MB06_ThongTinPhieu
    @SoPhieu NVARCHAR(15)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT p.sophieu                                  AS SoHieuPhieu,
           CONVERT(VARCHAR(10), p.ngaylap, 103)       AS Ngay,
           p.tennv                                    AS TenNhiemVu,
           p.noidung                                  AS NoiDung,
           p.phamvi                                   AS PhamVi,
           p.diadiem                                  AS DiaDiem,
           CONVERT(VARCHAR(16), p.batdaudk, 120)      AS BatDauDuKien,
           CONVERT(VARCHAR(16), p.ketthucdk, 120)     AS KetThucDuKien,
           p.chihuygiao                               AS ChiHuyGiaoNhiemVu,
           tb.hoten                                   AS TrucBanLapPhieu,
           (SELECT COUNT(*) FROM dbo.CT_PHIEUHUYDONG c
             WHERE c.sophieu = p.sophieu AND c.tinhtrang <> N'Đã rút') AS TongSoNguoi,
           CONVERT(VARCHAR(16), p.ketthuctt, 120)     AS KetThucThucTe,
           p.trangthai                                AS TrangThaiNhiemVu
    FROM dbo.PHIEUHUYDONG p
         INNER JOIN dbo.QUANNHAN tb ON tb.maqn = p.matrucban
    WHERE p.sophieu = @SoPhieu;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_MB06_ChiTietLucLuong
    @SoPhieu NVARCHAR(15)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT ROW_NUMBER() OVER (ORDER BY c.maqn)  AS STT,
           c.maqn                                AS MaQN,
           q.hoten                               AS HoTen,
           q.capbac                              AS CapBac,
           d.tendv                               AS Lop,
           CONVERT(VARCHAR(16), c.giodi, 120)    AS GioDi,
           CONVERT(VARCHAR(16), c.giove, 120)    AS GioVe,
           c.tinhtrang                           AS TinhTrang,
           c.ghichu                              AS GhiChu
    FROM dbo.CT_PHIEUHUYDONG c
         INNER JOIN dbo.QUANNHAN q ON q.maqn = c.maqn
         INNER JOIN dbo.DONVI d    ON d.madv = q.madv
    WHERE c.sophieu = @SoPhieu
    ORDER BY c.maqn;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_MB07_QuanSoBienDong
    @TuNgay DATE,
    @DenNgay DATE
AS
BEGIN
    SET NOCOUNT ON;
    WITH BD AS (
        SELECT * FROM dbo.BIENDONG WHERE ngayhieuluc <= @DenNgay
    ),
    Vao AS (
        SELECT madvmoi AS madv,
               SUM(CASE WHEN ngayhieuluc < @TuNgay THEN 1 ELSE 0 END) AS VaoTruocKy,
               SUM(CASE WHEN ngayhieuluc >= @TuNgay AND loaibd = N'Điều chuyển đến' THEN 1 ELSE 0 END) AS DieuDen,
               SUM(CASE WHEN ngayhieuluc >= @TuNgay AND loaibd = N'Chuyển lớp' THEN 1 ELSE 0 END) AS ChuyenDen
        FROM BD WHERE loaibd IN (N'Điều chuyển đến', N'Chuyển lớp')
        GROUP BY madvmoi
    ),
    Ra AS (
        SELECT madvcu AS madv,
               SUM(CASE WHEN ngayhieuluc < @TuNgay THEN 1 ELSE 0 END) AS RaTruocKy,
               SUM(CASE WHEN ngayhieuluc >= @TuNgay AND loaibd = N'Điều chuyển đi' THEN 1 ELSE 0 END) AS DieuDi,
               SUM(CASE WHEN ngayhieuluc >= @TuNgay AND loaibd = N'Chuyển lớp' THEN 1 ELSE 0 END) AS ChuyenDi
        FROM BD WHERE loaibd IN (N'Điều chuyển đi', N'Chuyển lớp')
        GROUP BY madvcu
    ),
    T AS (
        SELECT d.madv, d.tendv,
               COALESCE(v.VaoTruocKy, 0) - COALESCE(r.RaTruocKy, 0) AS DauKy,
               COALESCE(v.DieuDen, 0) AS DieuDen, COALESCE(v.ChuyenDen, 0) AS ChuyenDen,
               COALESCE(r.DieuDi, 0) AS DieuDi, COALESCE(r.ChuyenDi, 0) AS ChuyenDi
        FROM dbo.DONVI d
             LEFT JOIN Vao v ON v.madv = d.madv
             LEFT JOIN Ra r  ON r.madv = d.madv
    )
    SELECT STT, DonVi, QuanSoDauKy, DieuDen, ChuyenLopDen, DieuDi, ChuyenLopDi, QuanSoCuoiKy
    FROM (
        SELECT 1 AS Nhom, madv AS ThuTu, CAST(ROW_NUMBER() OVER (ORDER BY madv) AS NVARCHAR(3)) AS STT, tendv AS DonVi,
               DauKy AS QuanSoDauKy, DieuDen, ChuyenDen AS ChuyenLopDen, DieuDi, ChuyenDi AS ChuyenLopDi,
               DauKy + DieuDen + ChuyenDen - DieuDi - ChuyenDi AS QuanSoCuoiKy
        FROM T
        UNION ALL
        SELECT 2, N'', N'', N'Tổng cộng', SUM(DauKy), SUM(DieuDen), SUM(ChuyenDen), SUM(DieuDi), SUM(ChuyenDi),
               SUM(DauKy + DieuDen + ChuyenDen - DieuDi - ChuyenDi)
        FROM T
    ) X
    ORDER BY Nhom, ThuTu;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_MB07_TinhHinhVangMat
    @TuNgay DATE,
    @DenNgay DATE
AS
BEGIN
    SET NOCOUNT ON;
    WITH RN AS (
        SELECT q.madv, COUNT(*) AS LuotRaNgoai,
               SUM(CASE WHEN r.tgve > r.tghenve THEN 1 ELSE 0 END) AS LuotVeMuon
        FROM dbo.DANGKYRANGOAI r INNER JOIN dbo.QUANNHAN q ON q.maqn = r.maqn
        WHERE r.tgdi IS NOT NULL AND CAST(r.tgdi AS DATE) BETWEEN @TuNgay AND @DenNgay
        GROUP BY q.madv
    ),
    KB AS (
        SELECT q.madv, COUNT(*) AS LuotKham,
               SUM(CASE WHEN k.tgvao IS NOT NULL THEN 1 ELSE 0 END) AS LuotVaoVien
        FROM dbo.DANGKYKHAMBENH k INNER JOIN dbo.QUANNHAN q ON q.maqn = k.maqn
        WHERE k.chihuyduyet IS NOT NULL AND k.ngaykham BETWEEN @TuNgay AND @DenNgay
        GROUP BY q.madv
    ),
    TK AS (
        SELECT q.madv, COUNT(*) AS LuotTiepKhach
        FROM dbo.DANGKYTIEPKHACH t INNER JOIN dbo.QUANNHAN q ON q.maqn = t.maqn
        WHERE t.giodi IS NOT NULL AND t.ngaytiep BETWEEN @TuNgay AND @DenNgay
        GROUP BY q.madv
    ),
    NV AS (
        SELECT q.madv, COUNT(*) AS LuotNhiemVu
        FROM dbo.CT_PHIEUHUYDONG c INNER JOIN dbo.QUANNHAN q ON q.maqn = c.maqn
        WHERE c.giodi IS NOT NULL AND CAST(c.giodi AS DATE) BETWEEN @TuNgay AND @DenNgay
        GROUP BY q.madv
    ),
    T AS (
        SELECT d.madv, d.tendv,
               COALESCE(RN.LuotRaNgoai, 0) AS RaNgoai, COALESCE(RN.LuotVeMuon, 0) AS VeMuon,
               COALESCE(KB.LuotKham, 0) AS Kham, COALESCE(KB.LuotVaoVien, 0) AS VaoVien,
               COALESCE(TK.LuotTiepKhach, 0) AS TiepKhach, COALESCE(NV.LuotNhiemVu, 0) AS NhiemVu
        FROM dbo.DONVI d
             LEFT JOIN RN ON RN.madv = d.madv  LEFT JOIN KB ON KB.madv = d.madv
             LEFT JOIN TK ON TK.madv = d.madv  LEFT JOIN NV ON NV.madv = d.madv
    )
    SELECT STT, DonVi, LuotRaNgoai, LuotVeMuon, LuotKhamChuaBenh, LuotVaoBXaBVien, LuotTiepKhach, LuotNhiemVuDotXuat
    FROM (
        SELECT 1 AS Nhom, madv AS ThuTu, CAST(ROW_NUMBER() OVER (ORDER BY madv) AS NVARCHAR(3)) AS STT, tendv AS DonVi,
               RaNgoai AS LuotRaNgoai, VeMuon AS LuotVeMuon, Kham AS LuotKhamChuaBenh, VaoVien AS LuotVaoBXaBVien,
               TiepKhach AS LuotTiepKhach, NhiemVu AS LuotNhiemVuDotXuat
        FROM T
        UNION ALL
        SELECT 2, N'', N'', N'Tổng cộng', SUM(RaNgoai), SUM(VeMuon), SUM(Kham), SUM(VaoVien), SUM(TiepKhach), SUM(NhiemVu)
        FROM T
    ) X
    ORDER BY Nhom, ThuTu;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_MB07_DanhSachBienDong
    @TuNgay DATE,
    @DenNgay DATE
AS
BEGIN
    SET NOCOUNT ON;
    SELECT ROW_NUMBER() OVER (ORDER BY b.ngayhieuluc, b.mabd) AS STT,
           b.mabd    AS MaBD,
           q.hoten   AS HoTen,
           q.capbac  AS CapBac,
           b.loaibd  AS LoaiBienDong,
           CASE b.loaibd
                WHEN N'Điều chuyển đến' THEN N'Đến ' + dm.tendv
                WHEN N'Điều chuyển đi'  THEN N'Đi khỏi ' + dc.tendv
                WHEN N'Chuyển lớp'      THEN dc.tendv + N' → ' + dm.tendv
                ELSE ISNULL(b.chucvucu, N'') + N' → ' + ISNULL(b.chucvumoi, N'')
           END       AS NoiDung,
           b.soqd    AS SoQuyetDinh,
           CONVERT(VARCHAR(10), b.ngayhieuluc, 103) AS NgayHieuLuc
    FROM dbo.BIENDONG b
         INNER JOIN dbo.QUANNHAN q ON q.maqn = b.maqn
         LEFT JOIN dbo.DONVI dc ON dc.madv = b.madvcu
         LEFT JOIN dbo.DONVI dm ON dm.madv = b.madvmoi
    WHERE b.ngayhieuluc BETWEEN @TuNgay AND @DenNgay
    ORDER BY b.ngayhieuluc, b.mabd;
END;
GO

CREATE OR ALTER PROCEDURE dbo.sp_MB07_ThongTinBaoCao
    @TuNgay DATE,
    @DenNgay DATE,
    @NguoiLap NVARCHAR(30)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT N'BC-QS-' + CONVERT(VARCHAR(6), @DenNgay, 112) AS SoHieuBaoCao,
           CONVERT(VARCHAR(10), @TuNgay, 103)  AS TuNgay,
           CONVERT(VARCHAR(10), @DenNgay, 103) AS DenNgay,
           @NguoiLap                           AS NguoiLap;
END;
GO
