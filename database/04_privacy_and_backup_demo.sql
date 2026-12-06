-- ============================================================================
-- TÀI LIỆU SQL MINH CHỨNG TRÊN SSMS CHO MỤC 4.10 (SAO LƯU) & MỤC 4.11 (RIÊNG TƯ)
-- Mở file này trong SQL Server Management Studio (SSMS), kết nối tới:
--   Server name: (localdb)\MSSQLLocalDB
--   Database   : QL_QuanSo_DaiDoi
-- ============================================================================
USE QL_QuanSo_DaiDoi;
GO

-- 1. MINH CHỨNG MỤC 4.11: ĐỐI CHIẾU DỮ LIỆU TRƯỚC VÀ SAU KHI BẢO VỆ QUYỀN RIÊNG TƯ
-- Chụp ảnh màn hình kết quả truy vấn dưới đây để chứng minh: kể cả khi lộ file CSDL,
-- các cột mã hóa vật lý (sdt_enc, quequan_enc, canbenh_enc, ketluanqy_enc) đều ở dạng bản mã AES-256-GCM.
SELECT TOP 10
       maqn          AS [Mã QN],
       hoten         AS [Họ tên],
       sdt           AS [SĐT hiển thị hạn chế],
       sdt_enc       AS [Bản mã vật lý AES-256-GCM (sdt_enc)],
       sdt_blind_idx AS [Chỉ mục mù HMAC-SHA256 (Blind Index)]
FROM dbo.QUANNHAN
ORDER BY maqn;
GO

SELECT TOP 10
       makb          AS [Mã KB],
       maqn          AS [Mã QN],
       muc_riengtu   AS [Mức riêng tư],
       canbenh       AS [Hiển thị cột thường],
       canbenh_enc   AS [Bản mã bệnh án AES-256-GCM (canbenh_enc)],
       ketluanqy_enc AS [Bản mã kết luận QY AES-256-GCM]
FROM dbo.DANGKYKHAMBENH
ORDER BY makb;
GO

-- 2. MINH CHỨNG MỤC 4.4: CHUỖI BĂM TOÀN VẸN NHẬT KÝ KIỂM SOÁT (HASH-CHAIN SHA-256)
SELECT TOP 15
       id,
       thoigian,
       username,
       vaitro,
       hanhdong,
       bang_tacdong,
       LEFT(prev_hash, 16) + '...' AS [Prev_Hash_SHA256],
       LEFT(curr_hash, 16) + '...' AS [Curr_Hash_SHA256]
FROM dbo.NHATKY_KIEMSOAT
ORDER BY id DESC;
GO

-- 3. KỊCH BẢN SAO LƯU DỰ PHÒNG CSDL (MỤC 4.4 & 4.10)
-- Thay đổi đường dẫn thư mục đích nếu cần trước khi chạy lệnh BACKUP:
/*
BACKUP DATABASE [QL_QuanSo_DaiDoi]
TO DISK = N'C:\Temp\QL_QuanSo_DaiDoi_Backup.bak'
WITH FORMAT, INIT, NAME = N'QLQS Đại Đội 159 - Full Backup', COMPRESSION, STATS = 10;
GO
*/
