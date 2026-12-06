-- ============================================================================
-- DỮ LIỆU MẪU GIẢ LẬP: ĐẠI ĐỘI 159 – TIỂU ĐOÀN 1
-- 1) Dữ liệu tháng 10/2026: Khớp 100% kết quả chứng minh SQL trong báo cáo BT3
-- 2) Dữ liệu vận hành hiện tại (12/2026): Đủ tình huống Demo Mục 5 PDF
--    (Nhập liệu, Kế hoạch & Thực tế, Cảnh báo ISR, Phân quyền, Riêng tư, Tự động hóa)
-- ============================================================================
SET XACT_ABORT ON;

IF NOT EXISTS (SELECT 1 FROM dbo.DONVI)
BEGIN
    INSERT INTO dbo.THERANGOAI (sothe, tinhtrang, ma_qr) VALUES
    (N'T01', N'Sẵn sàng', 'QR-C159-THE-01'),
    (N'T02', N'Sẵn sàng', 'QR-C159-THE-02'),
    (N'T03', N'Sẵn sàng', 'QR-C159-THE-03'),
    (N'T04', N'Đang cấp', 'QR-C159-THE-04'),
    (N'T05', N'Hỏng',     'QR-C159-THE-05');

    INSERT INTO dbo.DONVI (madv, tendv, loaidv) VALUES
    (N'DV01', N'CNTT 1',    N'Lớp'),
    (N'DV02', N'CNTT 2',    N'Lớp'),
    (N'DV03', N'CNTT 3',    N'Lớp'),
    (N'DV04', N'TLHQ',      N'Lớp'),
    (N'DV05', N'Chỉ huy c', N'Chỉ huy');

    INSERT INTO dbo.QUANNHAN (maqn, madv, hoten, capbac, doituong, chucvu, ngaysinh, quequan, sdt, trangthai) VALUES
    (N'QN01', N'DV01', N'Nguyễn Văn An',    N'Thượng sĩ',  N'HV', N'Lớp trưởng',          '2005-03-12', N'Nam Định',   N'0981000101', N'Đang quản lý'),
    (N'QN02', N'DV01', N'Trần Minh Bảo',    N'Trung sĩ',   N'HV', N'Học viên',            '2005-07-02', N'Thái Bình',  N'0981000102', N'Đang quản lý'),
    (N'QN03', N'DV01', N'Lê Quang Cường',   N'Trung sĩ',   N'HV', N'Học viên',            '2005-11-20', N'Hà Nam',     N'0981000103', N'Đang quản lý'),
    (N'QN04', N'DV03', N'Phạm Đức Dũng',    N'Hạ sĩ',      N'HV', N'Học viên',            '2006-01-15', N'Ninh Bình',  N'0981000104', N'Đang quản lý'),
    (N'QN05', N'DV02', N'Hoàng Văn Hải',    N'Thượng sĩ',  N'HV', N'Lớp trưởng',          '2005-02-08', N'Nghệ An',    N'0981000105', N'Đang quản lý'),
    (N'QN06', N'DV02', N'Đỗ Thành Long',    N'Trung sĩ',   N'HV', N'Lớp phó',             '2005-09-30', N'Hải Dương',  N'0981000106', N'Đang quản lý'),
    (N'QN07', N'DV02', N'Bùi Tiến Mạnh',    N'Trung sĩ',   N'HV', N'Học viên',            '2005-05-21', N'Hưng Yên',   N'0981000107', N'Đang quản lý'),
    (N'QN08', N'DV02', N'Ngô Quốc Nam',     N'Trung úy',   N'SQ', N'Học viên',            '1999-04-11', N'Thanh Hóa',  N'0981000108', N'Đang quản lý'),
    (N'QN09', N'DV03', N'Vũ Hữu Phúc',      N'Thượng sĩ',  N'HV', N'Lớp trưởng',          '2005-08-19', N'Hà Tĩnh',    N'0981000109', N'Đang quản lý'),
    (N'QN10', N'DV03', N'Đặng Văn Quân',    N'Trung sĩ',   N'HV', N'Học viên',            '2005-12-01', N'Phú Thọ',    N'0981000110', N'Đang quản lý'),
    (N'QN11', N'DV03', N'Trịnh Minh Sơn',   N'Hạ sĩ',      N'HV', N'Học viên',            '2006-02-14', N'Bắc Ninh',   N'0981000111', N'Đã chuyển đi'),
    (N'QN12', N'DV04', N'Phan Văn Tài',     N'Thiếu úy',   N'SQ', N'Lớp trưởng',          '2000-06-25', N'Quảng Bình', N'0981000112', N'Đang quản lý'),
    (N'QN13', N'DV04', N'Lý Công Thành',    N'Thiếu úy',   N'SQ', N'Học viên',            '2000-10-03', N'Lạng Sơn',   N'0981000113', N'Đang quản lý'),
    (N'QN14', N'DV04', N'Mai Đức Toàn',     N'Trung sĩ',   N'HV', N'Học viên',            '2005-04-17', N'Hòa Bình',   N'0981000114', N'Đang quản lý'),
    (N'QN15', N'DV04', N'Cao Văn Tuấn',     N'Trung sĩ',   N'HV', N'Học viên',            '2005-01-09', N'Vĩnh Phúc',  N'0981000115', N'Đang quản lý'),
    (N'QN16', N'DV05', N'Nguyễn Hữu Việt',  N'Đại úy',     N'SQ', N'Đại đội trưởng',      '1990-09-09', N'Hà Nội',     N'0912000016', N'Đang quản lý'),
    (N'QN17', N'DV05', N'Trần Quốc Vinh',   N'Đại úy',     N'SQ', N'Chính trị viên',      '1991-03-27', N'Nam Định',   N'0912000017', N'Đang quản lý'),
    (N'QN18', N'DV05', N'Lê Văn Xuân',      N'Thượng úy',  N'SQ', N'Phó đại đội trưởng',  '1994-12-05', N'Thái Bình',  N'0912000018', N'Đang quản lý'),
    (N'QN19', N'DV03', N'Hồ Minh Khoa',     N'Trung sĩ',   N'HV', N'Học viên',            '2005-10-10', N'Quảng Trị',  N'0981000119', N'Đang quản lý');

    -- Lịch sử biến động chuẩn BT3
    INSERT INTO dbo.BIENDONG (mabd, maqn, madvcu, madvmoi, loaibd, soqd, ngayhieuluc, chucvucu, chucvumoi, ghichu, trangthai_apdung) VALUES
    (N'BD001', N'QN01', NULL, N'DV01', N'Điều chuyển đến', N'QĐ 215/QĐ-HV', '2026-08-20', NULL, N'Lớp trưởng', N'Biên chế đầu khóa', N'DA_AP_DUNG'),
    (N'BD002', N'QN02', NULL, N'DV01', N'Điều chuyển đến', N'QĐ 215/QĐ-HV', '2026-08-20', NULL, N'Học viên', N'Biên chế đầu khóa', N'DA_AP_DUNG'),
    (N'BD003', N'QN03', NULL, N'DV01', N'Điều chuyển đến', N'QĐ 215/QĐ-HV', '2026-08-20', NULL, N'Học viên', N'Biên chế đầu khóa', N'DA_AP_DUNG'),
    (N'BD004', N'QN04', NULL, N'DV01', N'Điều chuyển đến', N'QĐ 215/QĐ-HV', '2026-08-20', NULL, N'Học viên', N'Biên chế đầu khóa', N'DA_AP_DUNG'),
    (N'BD005', N'QN05', NULL, N'DV02', N'Điều chuyển đến', N'QĐ 215/QĐ-HV', '2026-08-20', NULL, N'Lớp trưởng', N'Biên chế đầu khóa', N'DA_AP_DUNG'),
    (N'BD006', N'QN06', NULL, N'DV02', N'Điều chuyển đến', N'QĐ 215/QĐ-HV', '2026-08-20', NULL, N'Học viên', N'Biên chế đầu khóa', N'DA_AP_DUNG'),
    (N'BD007', N'QN07', NULL, N'DV02', N'Điều chuyển đến', N'QĐ 215/QĐ-HV', '2026-08-20', NULL, N'Học viên', N'Biên chế đầu khóa', N'DA_AP_DUNG'),
    (N'BD008', N'QN08', NULL, N'DV02', N'Điều chuyển đến', N'QĐ 215/QĐ-HV', '2026-08-20', NULL, N'Học viên', N'Biên chế đầu khóa', N'DA_AP_DUNG'),
    (N'BD009', N'QN09', NULL, N'DV03', N'Điều chuyển đến', N'QĐ 215/QĐ-HV', '2026-08-20', NULL, N'Lớp trưởng', N'Biên chế đầu khóa', N'DA_AP_DUNG'),
    (N'BD010', N'QN10', NULL, N'DV03', N'Điều chuyển đến', N'QĐ 215/QĐ-HV', '2026-08-20', NULL, N'Học viên', N'Biên chế đầu khóa', N'DA_AP_DUNG'),
    (N'BD011', N'QN11', NULL, N'DV03', N'Điều chuyển đến', N'QĐ 215/QĐ-HV', '2026-08-20', NULL, N'Học viên', N'Biên chế đầu khóa', N'DA_AP_DUNG'),
    (N'BD012', N'QN12', NULL, N'DV04', N'Điều chuyển đến', N'QĐ 215/QĐ-HV', '2026-08-20', NULL, N'Lớp trưởng', N'Biên chế đầu khóa', N'DA_AP_DUNG'),
    (N'BD013', N'QN13', NULL, N'DV04', N'Điều chuyển đến', N'QĐ 215/QĐ-HV', '2026-08-20', NULL, N'Học viên', N'Biên chế đầu khóa', N'DA_AP_DUNG'),
    (N'BD014', N'QN14', NULL, N'DV04', N'Điều chuyển đến', N'QĐ 215/QĐ-HV', '2026-08-20', NULL, N'Học viên', N'Biên chế đầu khóa', N'DA_AP_DUNG'),
    (N'BD015', N'QN15', NULL, N'DV04', N'Điều chuyển đến', N'QĐ 215/QĐ-HV', '2026-08-20', NULL, N'Học viên', N'Biên chế đầu khóa', N'DA_AP_DUNG'),
    (N'BD016', N'QN16', NULL, N'DV05', N'Điều chuyển đến', N'QĐ 198/QĐ-HV', '2026-08-15', NULL, N'Đại đội trưởng', NULL, N'DA_AP_DUNG'),
    (N'BD017', N'QN17', NULL, N'DV05', N'Điều chuyển đến', N'QĐ 198/QĐ-HV', '2026-08-15', NULL, N'Chính trị viên', NULL, N'DA_AP_DUNG'),
    (N'BD018', N'QN18', NULL, N'DV05', N'Điều chuyển đến', N'QĐ 198/QĐ-HV', '2026-08-15', NULL, N'Phó đại đội trưởng', NULL, N'DA_AP_DUNG'),
    (N'BD019', N'QN06', NULL, NULL,   N'Thay đổi chức vụ', N'QĐ 27/QĐ-d1',  '2026-10-05', N'Học viên', N'Lớp phó', NULL, N'DA_AP_DUNG'),
    (N'BD020', N'QN19', NULL, N'DV03', N'Điều chuyển đến', N'QĐ 241/QĐ-HV', '2026-10-12', NULL, N'Học viên', N'Chuyển từ đại đội 157', N'DA_AP_DUNG'),
    (N'BD021', N'QN04', N'DV01', N'DV03', N'Chuyển lớp',    N'QĐ 31/QĐ-d1',  '2026-10-15', NULL, NULL, N'Cân đối quân số các lớp', N'DA_AP_DUNG'),
    (N'BD022', N'QN11', N'DV03', NULL,   N'Điều chuyển đi', N'QĐ 256/QĐ-HV', '2026-10-25', NULL, NULL, N'Chuyển về đại đội 155', N'DA_AP_DUNG');

    -- Dữ liệu tháng 10/2026 chuẩn BT3 + Dữ liệu vận hành tháng 12/2026 để Demo trực tiếp
    INSERT INTO dbo.DANGKYRANGOAI (madkrn, maqn, sothe, ngaydk, lydo, tgdi, tghenve, tgve, chihuyduyet, ghichu, trangthai_luot) VALUES
    (N'RN001', N'QN02', N'T01', '2026-10-24', N'Mua đồ dùng cá nhân', '2026-10-24 08:00', '2026-10-24 11:00', '2026-10-24 10:45', N'Lê Văn Xuân', NULL, N'DA_VE'),
    (N'RN002', N'QN06', N'T02', '2026-10-24', N'Gặp gia đình',         '2026-10-24 13:30', '2026-10-24 17:00', '2026-10-24 17:25', N'Lê Văn Xuân', N'Về muộn', N'DA_VE'),
    (N'RN003', N'QN14', N'T03', '2026-10-24', N'Đi ngân hàng',         '2026-10-24 19:30', '2026-10-24 21:30', '2026-10-24 21:20', N'Trần Quốc Vinh', NULL, N'DA_VE'),
    (N'RN004', N'QN09', NULL,   '2026-10-24', N'Việc riêng',           NULL,               '2026-10-24 21:00', NULL,               NULL, N'Không duyệt', N'TU_CHOI'),
    (N'RN005', N'QN03', N'T01', '2026-10-25', N'Mua đồ dùng cá nhân', '2026-10-25 07:30', '2026-10-25 11:30', '2026-10-25 11:10', N'Lê Văn Xuân', NULL, N'DA_VE'),
    (N'RN006', N'QN13', NULL,   '2026-10-22', N'Đi phép',              '2026-10-22 07:00', '2026-10-27 17:00', '2026-10-27 16:30', N'Nguyễn Hữu Việt', N'Nghỉ phép 5 ngày', N'DA_VE'),
    -- Tình huống Demo hiện tại (12/2026): 1 đang ra ngoài quá giờ (T04), 1 chờ chỉ huy duyệt, 1 đã duyệt chờ cấp thẻ
    (N'RN007', N'QN07', N'T04', '2026-12-05', N'Mua tài liệu học tập', '2026-12-05 14:00', '2026-12-05 17:30', NULL,               N'Lê Văn Xuân', N'Cần theo dõi quá giờ hẹn', N'DANG_VANG'),
    (N'RN008', N'QN02', NULL,   '2026-12-05', N'Gửi bưu phẩm gia đình','2026-12-05 19:00', '2026-12-05 21:00', '2026-12-05 21:20', N'Trần Quốc Vinh', N'Về muộn', N'DA_VE'),
    (N'RN009', N'QN04', NULL,   '2026-12-05', N'Khám kính mắt cá nhân', NULL,              '2026-12-06 11:30', NULL,               NULL, NULL, N'CHO_DUYET'),
    (N'RN010', N'QN14', NULL,   '2026-12-05', N'Rút tiền ngân hàng',    NULL,              '2026-12-06 10:30', NULL,               N'Nguyễn Hữu Việt', NULL, N'DA_DUYET');

    INSERT INTO dbo.DANGKYKHAMBENH (makb, maqn, ngaykham, canbenh, chihuyduyet, ketluanqy, tgvao, tgra, trangthai_luot, muc_riengtu, noi_dieu_tri) VALUES
    (N'KB001', N'QN10', '2026-10-23', N'Sốt cao',        N'Lê Văn Xuân',     N'Sốt virus, điều trị tại bệnh xá',            '2026-10-23 10:00', '2026-10-26 08:00', N'DA_VE',     N'THONG_THUONG', N'BENH_XA'),
    (N'KB002', N'QN01', '2026-10-24', N'Đau dạ dày',     N'Nguyễn Hữu Việt', N'Viêm dạ dày nhẹ, cấp thuốc, không điều trị', NULL,               '2026-10-24 09:30', N'DA_VE',     N'NHAY_CAM',     N'QUAN_Y'),
    (N'KB003', N'QN15', '2026-10-27', N'Đau khớp gối',   N'Lê Văn Xuân',     N'Chuyển bệnh viện kiểm tra',                  '2026-10-27 14:00', NULL,               N'DANG_VANG', N'NHAY_CAM',     N'BENH_VIEN'),
    -- Cụm ca bệnh sốt cúm tại lớp CNTT 1 tháng 12/2026 phục vụ Demo ISR Intelligence
    (N'KB004', N'QN01', '2026-12-03', N'Sốt siêu vi, ho', N'Lê Văn Xuân',    N'Cúm A nhẹ, cấp thuốc theo dõi tại đơn vị',   NULL,               '2026-12-03 10:30', N'DA_VE',     N'THONG_THUONG', N'QUAN_Y'),
    (N'KB005', N'QN02', '2026-12-04', N'Sốt cao, viêm họng', N'Lê Văn Xuân', N'Nghi cúm mùa, cấp thuốc hạ sốt',             NULL,               '2026-12-04 11:00', N'DA_VE',     N'THONG_THUONG', N'QUAN_Y'),
    (N'KB006', N'QN03', '2026-12-05', N'Sốt cao 39 độ, đau đầu', N'Nguyễn Hữu Việt', N'Theo dõi sốt virus tại bệnh xá tiểu đoàn', '2026-12-05 09:00', NULL,          N'DANG_VANG', N'NHAY_CAM',     N'BENH_XA');

    INSERT INTO dbo.DANGKYTIEPKHACH (matk, maqn, ngaytiep, giodi, giove, vitri, quanhe, chihuyduyet, trangthai_luot, ten_khach, gio_hen_ketthuc) VALUES
    (N'TK001', N'QN05', '2026-10-24', '14:00', '16:30', N'Nhà khách đơn vị',            N'Bố mẹ',    N'Trần Quốc Vinh', N'DA_VE',    N'Ông Hoàng Văn Bình', '17:00'),
    (N'TK002', N'QN12', '2026-10-25', '08:30', '10:00', N'Nhà khách đơn vị',            N'Vợ',       N'Lê Văn Xuân',    N'DA_VE',    N'Chị Nguyễn Thu Hà',  '10:30'),
    (N'TK003', N'QN19', '2026-10-25', '15:00', '16:45', N'Phòng tiếp khách tiểu đoàn',  N'Anh trai', N'Lê Văn Xuân',    N'DA_VE',    N'Anh Hồ Minh Khôi',   '17:00'),
    (N'TK004', N'QN08', '2026-12-05', NULL,    NULL,    N'Nhà khách đơn vị',            N'Bố đẻ',    NULL,              N'CHO_DUYET',N'Ông Ngô Quốc Bảo',   '17:00');

    INSERT INTO dbo.PHIEUHUYDONG (sophieu, matrucban, ngaylap, tennv, noidung, phamvi, diadiem, batdaudk, ketthucdk, chihuygiao, ketthuctt, trangthai, so_luong_yeucau, muc_khan_cap) VALUES
    (N'HD001', N'QN09', '2026-10-24', N'Trang trí hội trường',   N'Hỗ trợ trang trí hội trường cho lễ kỷ niệm',      N'Trong doanh trại', N'Hội trường A',              '2026-10-24 14:00', '2026-10-24 17:00', N'Lê Văn Xuân',     '2026-10-24 17:05', N'Đã kết thúc', 2, N'BINH_THUONG'),
    (N'HD002', N'QN05', '2026-10-24', N'Phục vụ sự kiện văn hóa',N'Hỗ trợ ban tổ chức sự kiện văn hóa của quận',     N'Ngoài doanh trại', N'Nhà văn hóa quận Cầu Giấy', '2026-10-24 18:30', '2026-10-24 23:00', N'Trần Quốc Vinh',  '2026-10-24 23:15', N'Đã kết thúc', 2, N'KHAN_CAP'),
    (N'HD003', N'QN05', '2026-12-05', N'Trực tăng cường cổng K2',N'Phối hợp vệ binh kiểm soát phương tiện ra vào',   N'Ngoài doanh trại', N'Cổng kiểm soát K2 Tiểu đoàn','2026-12-05 18:00', '2026-12-05 23:30', N'Nguyễn Hữu Việt', NULL,               N'Đang thực hiện', 2, N'KHAN_CAP');

    INSERT INTO dbo.CT_PHIEUHUYDONG (sophieu, maqn, giodi, giove, tinhtrang, ghichu) VALUES
    (N'HD001', N'QN02', '2026-10-24 14:00', '2026-10-24 17:05', N'Đã về', NULL),
    (N'HD001', N'QN04', '2026-10-24 14:00', '2026-10-24 17:05', N'Đã về', NULL),
    (N'HD002', N'QN07', '2026-10-24 18:30', '2026-10-24 23:10', N'Đã về', NULL),
    (N'HD002', N'QN15', '2026-10-24 18:30', '2026-10-24 23:10', N'Đã về', NULL),
    (N'HD002', N'QN06', NULL,               NULL,               N'Đã rút', N'Rút trước khi xuất phát, thay bằng đồng chí Tuấn'),
    (N'HD003', N'QN10', '2026-12-05 18:00', NULL,               N'Đang thực hiện', N'Xuất phát đúng giờ'),
    (N'HD003', N'QN13', '2026-12-05 18:00', NULL,               N'Đang thực hiện', N'Xuất phát đúng giờ');

    INSERT INTO dbo.GIAOCA (magc, matbgiao, matbnhan, ngaygiao, tongqs, sovang, lydovang, vukhi, hoatdong, phandoi, viecdotxuat, nhanxet, viectieptuc, bangiaososach, trucchihuy, trangthai_gc) VALUES
    (N'GC001', N'QN09', N'QN05', '2026-10-24 17:30', 19, 2, N'Bệnh xá: 1 (đ/c Quân); đi phép: 1 (đ/c Thành)',
     N'Không', N'Sinh hoạt ngày thứ bảy; tiếp khách; trang trí hội trường', N'Phân đội canh phòng làm nhiệm vụ đầy đủ, đúng giờ',
     N'Huy động 2 đ/c trang trí hội trường (HD001), đã kết thúc 17 giờ 05', N'Nội vụ các phòng gọn gàng; phòng lớp CNTT 3 còn để giày dép chưa đúng quy định',
     N'Theo dõi đ/c Quân điều trị tại bệnh xá; chuẩn bị lực lượng nhiệm vụ HD002 lúc 18 giờ 30', N'Sổ trực ban, 3 sổ đăng ký, 5 thẻ ra ngoài (1 thẻ hỏng)', N'Trần Quốc Vinh', N'DA_KY_DUYET'),
    (N'GC002', N'QN05', N'QN12', '2026-10-25 07:00', 18, 2, N'Bệnh xá: 1 (đ/c Quân); đi phép: 1 (đ/c Thành)',
     N'Không', N'Phục vụ sự kiện văn hóa quận (HD002); báo cáo quân số 22 giờ', N'Canh phòng ban đêm bảo đảm',
     N'HD002 phục vụ sự kiện văn hóa, kết thúc 23 giờ 15, đủ quân số', N'Tốt',
     N'Đ/c Sơn điều chuyển đi từ 25/10, cập nhật danh sách; lập báo cáo 13 giờ 30', N'Sổ trực ban, 3 sổ đăng ký, 5 thẻ ra ngoài (1 thẻ hỏng)', N'Lê Văn Xuân', N'DA_KY_DUYET'),
    (N'GC003', N'QN12', NULL,   '2026-12-05 17:30', 18, 5, N'Ra ngoài: 1 (đ/c Mạnh); Bệnh viện/Bệnh xá: 2 (đ/c Tuấn, đ/c Cường); Nhiệm vụ: 2 (đ/c Quân, đ/c Thành)',
     N'Không mang vũ khí ra ngoài', N'Huấn luyện điều lệnh đội ngũ; kiểm tra nội vụ sáng', N'Phân đội canh phòng đảm bảo an toàn',
     N'Triển khai phiếu huy động HD003 tăng cường cổng K2', N'Các lớp duy trì nghiêm chế độ ngày',
     N'Đôn đốc đ/c Mạnh quá giờ hẹn trả thẻ T04; theo dõi cụm sốt lớp CNTT 1', N'Đủ 4 sổ nghiệp vụ, 3 thẻ sẵn sàng, 1 thẻ đang cấp (T04), 1 thẻ hỏng (T05)', NULL, N'CHO_NHAN');

    INSERT INTO dbo.VIEC_TON_GIAOCA (magc, loai_viec, noi_dung, muc_uu_tien, trangthai_xuly) VALUES
    (N'GC003', N'THE_RA_NGOAI', N'Xác minh đ/c Bùi Tiến Mạnh (CNTT 2) chưa trả thẻ T04 đúng giờ hẹn 17:30', N'KHAN_CAP', N'CHUA_XU_LY'),
    (N'GC003', N'QUAN_Y',       N'Theo dõi sức khỏe đ/c Lê Quang Cường (CNTT 1) tại bệnh xá tiểu đoàn',     N'CAO',      N'CHUA_XU_LY'),
    (N'GC003', N'NHIEM_VU',     N'Đón và kiểm đếm 2 đ/c làm nhiệm vụ HD003 trở về lúc 23:30',                N'BINH_THUONG', N'CHUA_XU_LY');

    -- Kế hoạch quân số & trực SSCĐ (Mục 4.7 - Phân hệ Kế hoạch)
    INSERT INTO dbo.KEHOACH_QUANSO (makh, ngay_kh, madv, che_do_truc, noi_dung_kehoach, tyle_comat_min, hanmuc_rangoai_max, maqn_trucban_dukien, maqn_trucchihuy_dukien, nguoi_lap) VALUES
    (N'KH001', '2026-12-05', N'DV01', N'TANG_CUONG',  N'Huấn luyện chuyên ngành & tự học tối', 80, 1, N'QN05', N'QN16', N'Nguyễn Hữu Việt'),
    (N'KH002', '2026-12-05', N'DV02', N'TANG_CUONG',  N'Thực hành mạng máy tính & trực tuần',  80, 1, N'QN05', N'QN16', N'Nguyễn Hữu Việt'),
    (N'KH003', '2026-12-05', N'DV03', N'THUONG_XUYEN',N'Học tập chính trị & thể thao chiều',   75, 2, N'QN05', N'QN16', N'Nguyễn Hữu Việt'),
    (N'KH004', '2026-12-05', N'DV04', N'TANG_CUONG',  N'Bảo quản trang bị kỹ thuật',           80, 1, N'QN05', N'QN16', N'Nguyễn Hữu Việt'),
    (N'KH005', '2026-12-05', N'DV05', N'CAO_DIEM',    N'Trực chỉ huy đại đội sẵn sàng chiến đấu', 100, 0, N'QN05', N'QN16', N'Nguyễn Hữu Việt');

    -- Dữ liệu báo cáo quân số lớp trước 22h để Demo đối chiếu 01.04.01
    INSERT INTO dbo.BAO_QUANSO_LOP (ngay_bao, moc_bao, madv, qs_tong_bao, qs_comat_bao, qs_vang_bao, chitiet_vang_bao, maqn_loptruong, hoten_loptruong) VALUES
    ('2026-12-05', N'22h', N'DV01', 3, 2, 1, N'Bệnh xá: Lê Quang Cường', N'QN01', N'Nguyễn Văn An'),
    ('2026-12-05', N'22h', N'DV02', 4, 4, 0, N'Không vắng (Lớp trưởng chưa nắm đ/c Mạnh chưa về)', N'QN05', N'Hoàng Văn Hải'),
    ('2026-12-05', N'22h', N'DV03', 4, 3, 1, N'Nhiệm vụ: Đặng Văn Quân', N'QN09', N'Vũ Hữu Phúc'),
    ('2026-12-05', N'22h', N'DV04', 4, 2, 2, N'Bệnh viện: Cao Văn Tuấn; Nhiệm vụ: Lý Công Thành', N'QN12', N'Phan Văn Tài');

    -- Dữ liệu mẫu ISR Trinh sát & Cảnh báo Tình báo (Mục 4.6)
    INSERT INTO dbo.ISR_DIEMDANH_TRINHSAT (madot, thoigian, loai_trinhsat, madv, vi_tri, nguoi_thuchien, qs_hethong, qs_thucte, so_chenhlech, ds_chenhlech, ket_luan) VALUES
    (N'TS001', '2026-12-05 19:15', N'DIEM_DANH_DOT_XUAT', N'DV01', N'Phòng học tự học nhà B2', N'Lê Văn Xuân', 2, 2, 0, NULL, N'Khớp 100% quân số hệ thống (1 đ/c đang nằm bệnh xá)'),
    (N'TS002', '2026-12-05 19:30', N'QUET_THE_QR',        N'DV02', N'Cổng trực ban đại đội',   N'Hoàng Văn Hải', 3, 3, 0, N'Thẻ T04 chưa quét trả', N'Phát hiện thẻ T04 của đ/c Mạnh quá giờ hẹn 17:30');

    INSERT INTO dbo.ISR_CANHBAO_TINHBAO (macb, thoigian, phan_loai_isr, muc_do, madv, maqn, tieu_de, noi_dung, de_xuat_xuly, da_xuly) VALUES
    (N'CB001', '2026-12-05 17:45', N'SURVEILLANCE', N'NGHIEM_TRONG', N'DV02', N'QN07', N'Quân nhân quá giờ hẹn trả thẻ T04', N'Đ/c Bùi Tiến Mạnh (CNTT 2) ra ngoài lúc 14:00, hẹn về 17:30 nhưng chưa ghi nhận trả thẻ T04.', N'Yêu cầu Lớp trưởng CNTT 2 liên lạc xác minh ngay và báo cáo Trực chỉ huy.', 0),
    (N'CB002', '2026-12-05 09:30', N'INTELLIGENCE', N'CANH_BAO',     N'DV01', NULL,    N'Phát hiện cụm 3 ca sốt/cúm liên tiếp tại lớp CNTT 1', N'Trong 72 giờ qua (03/12 - 05/12), lớp CNTT 1 phát sinh 3/3 quân nhân (100% lớp) đi khám với triệu chứng Sốt cao, ho, nghi cúm siêu vi.', N'Đề nghị Chỉ huy báo Quân y Tiểu đoàn tổ chức đo thân nhiệt, khử khuẩn phòng ở lớp CNTT 1 và hạn chế tập trung đông người.', 0),
    (N'CB003', '2026-12-05 08:00', N'SURVEILLANCE', N'CANH_BAO',     N'DV04', N'QN15', N'Quân nhân điều trị dài ngày tại bệnh viện (>30 ngày)', N'Đ/c Cao Văn Tuấn (TLHQ) vào viện từ 27/10/2026 chưa có ngày ra viện.', N'Phân công cán bộ/lớp trưởng thăm hỏi, nắm tiến độ điều trị để lập kế hoạch học bù.', 0);
END;
GO
