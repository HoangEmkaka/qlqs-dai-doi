using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Qlqs.Api.Common;
using Qlqs.Api.Infrastructure;

namespace Qlqs.Api.Controllers;

public record BaoQuanSoLopDto(DateTime? NgayBao, string? MocBao, string Madv, int QsTongBao, int QsComatBao, int QsVangBao, string? ChitietVangBao);
public record ChotBaoCaoNgayDto(DateTime ThoiDiem, string MocBc, string? MaTrucBan, string? MaTrucChiHuy, string? LydoDieuChinh, string? Ghichu);
public record LopXacNhanMb04Dto(string Madv, bool DongY, string? Ghichu);

public record CreateGiaoCaDto(
    string? Matbgiao,
    DateTime? Ngaygiao,
    int Tongqs,
    int Sovang,
    string? Lydovang,
    string? Vukhi,
    string? Hoatdong,
    string? Phandoi,
    string? Viecdotxuat,
    string? Nhanxet,
    string? Viectieptuc,
    string? Bangiaososach,
    List<string>? DsViecTon
);
public record KiemTraGiaoCaDto(bool KhopThucTe, string? ChenhLech);
public record NhanPhienDto(string? Matbnhan);
public record XuLyViecTonDto(string KetQuaXuLy);

public record CreateBienDongDto(
    string? Maqn,
    string Loaibd,
    string Soqd,
    DateTime Ngayhieuluc,
    string? Madvcu,
    string? Madvmoi,
    string? Chucvucu,
    string? Chucvumoi,
    string? Ghichu,
    // Dùng khi Điều chuyển đến quân nhân mới chưa có trong K03
    string? HotenMoi,
    string? CapbacMoi,
    string? DoituongMoi,
    DateTime? NgaysinhMoi,
    string? QuequanMoi,
    string? SdtMoi,
    bool ApDungNgay = true
);

public record CreateBaoCaoThangDto(DateTime TuNgay, DateTime DenNgay, string? NguoiLap);
public record DuyetBaoCaoThangDto(bool DongY, string? LydoDieuChinh);

[Route("api")]
public class BaoCaoVaGiaoCaController : BaseApiController
{
    private readonly DbHelper _db;
    private readonly SecurityService _security;
    private readonly AuditAndGuardService _audit;

    public BaoCaoVaGiaoCaController(DbHelper db, SecurityService security, AuditAndGuardService audit)
    {
        _db = db;
        _security = security;
        _audit = audit;
    }

    // ========================================================================
    // QT04. TỔNG HỢP, BÁO CÁO QUÂN SỐ HẰNG NGÀY (MB04)
    // Bao gồm: 01.04.01, 01.04.02, 01.04.03, 01.04.04, 02.04.05, 03.04.06
    // ========================================================================
    [HttpPost("bao-cao-ngay/bao-quan-so-lop")]
    public async Task<IActionResult> BaoQuanSoLop([FromBody] BaoQuanSoLopDto dto)
    {
        RequireRoles(Roles.LopTruong, Roles.Admin);
        EnforceUnitScope(dto.Madv);
        if (dto.QsComatBao + dto.QsVangBao != dto.QsTongBao)
            throw AppException.BadRequest("Số có mặt + Số vắng phải bằng Tổng quân số lớp báo cáo.");

        var ngay = (dto.NgayBao ?? DateTime.Today).Date;
        var moc = string.IsNullOrWhiteSpace(dto.MocBao) ? "22h" : dto.MocBao.Trim();
        var hoten = CurrentUser.HoTen.Split('(')[0].Replace("Thượng sĩ ", "").Replace("Thiếu úy ", "").Trim();

        await _db.ExecuteAsync(@"
            DELETE FROM dbo.BAO_QUANSO_LOP WHERE ngay_bao = @ngay AND moc_bao = @moc AND madv = @madv;
            INSERT INTO dbo.BAO_QUANSO_LOP (ngay_bao, moc_bao, madv, qs_tong_bao, qs_comat_bao, qs_vang_bao, chitiet_vang_bao, maqn_loptruong, hoten_loptruong)
            VALUES (@ngay, @moc, @madv, @tong, @cm, @vang, @ct, @maqn, @hoten);",
            new { ngay, moc, madv = dto.Madv.Trim(), tong = dto.QsTongBao, cm = dto.QsComatBao, vang = dto.QsVangBao, ct = dto.ChitietVangBao, maqn = CurrentUser.MaQN, hoten });

        await _audit.WriteAuditAsync(CurrentUser, "BAO_QUAN_SO_LOP", "BAO_QUANSO_LOP", dto.Madv, $"Lớp báo quân số mốc {moc}: Tổng {dto.QsTongBao}, Vắng {dto.QsVangBao}");
        return OkResult(new { dto.Madv, ngay = ngay.ToString("yyyy-MM-dd"), moc }, "Đã gửi báo cáo quân số của lớp cho Trực ban đại đội.");
    }

    [HttpGet("bao-cao-ngay/doi-chieu")]
    public async Task<IActionResult> DoiChieuQuanSoCacLop([FromQuery] DateTime? thoiDiem = null, [FromQuery] string moc = "22h")
    {
        RequireRoles(Roles.InternalStaff);
        // 01.04.01. Đối chiếu quân số các lớp với sổ đăng ký và phiếu huy động
        var td = thoiDiem ?? DateTime.Now;
        var sysRows = await _db.ExecuteSpAsync("dbo.sp_MB04_ChiTietQuanSo", new { ThoiDiem = td });
        var lopBao = await _db.QueryListAsync("SELECT * FROM dbo.BAO_QUANSO_LOP WHERE ngay_bao = @ngay AND moc_bao = @moc",
            new { ngay = td.Date, moc });

        var lopMap = lopBao.ToDictionary(x => x["madv"]!.ToString()!, x => x, StringComparer.OrdinalIgnoreCase);
        var reconciled = new List<object>();

        foreach (var r in sysRows)
        {
            var madv = r["MaDV"]?.ToString() ?? "";
            if (madv == "TONG") continue;
            if (CurrentUser.VaiTro == Roles.LopTruong && !string.Equals(madv, CurrentUser.MaDVPhamVi, StringComparison.OrdinalIgnoreCase))
                continue;
            var qsCong = Convert.ToInt32(r["QS_Cong"] ?? 0);
            var vangCong = Convert.ToInt32(r["Vang_Cong"] ?? 0);
            lopMap.TryGetValue(madv, out var bao);

            int? lopQs = bao != null ? Convert.ToInt32(bao["qs_tong_bao"]) : null;
            int? lopVang = bao != null ? Convert.ToInt32(bao["qs_vang_bao"]) : null;
            bool coChenhLech = bao != null && (lopQs != qsCong || lopVang != vangCong);

            reconciled.Add(new
            {
                madv,
                donVi = r["DonVi"],
                qsSq = r["QS_SQ"],
                qsHv = r["QS_HV"],
                qsCong,
                cmSq = r["CM_SQ"],
                cmHv = r["CM_HV"],
                cmCong = r["CM_Cong"],
                vangSq = r["Vang_SQ"],
                vangHv = r["Vang_HV"],
                vangCong,
                lyDoVangHeThong = r["LyDoVang"],
                lopTruong = r["LopTruong"],
                ghiChu = r["GhiChu"],
                daBaoCao = bao != null,
                lopBaoTong = lopQs,
                lopBaoVang = lopVang,
                chiTietLopBao = bao?["chitiet_vang_bao"],
                coChenhLech
            });
        }

        var tongRow = sysRows.FirstOrDefault(x => x["MaDV"]?.ToString() == "TONG");
        return OkResult(new { thoiDiem = td.ToString("yyyy-MM-dd HH:mm"), moc, chiTietDonVi = reconciled, dongTong = tongRow },
            "Kết quả đối chiếu quân số các lớp với sổ nghiệp vụ (01.04.01).");
    }

    [HttpGet("bao-cao-ngay")]
    public async Task<IActionResult> GetDanhSachBaoCaoNgay([FromQuery] string? search = null, [FromQuery] int? page = null, [FromQuery] int? pageSize = null, [FromQuery] bool? all = null)
    {
        RequireRoles(Roles.InternalStaff);
        var (p, ps) = ParsePaging(page, pageSize, all);
        const string fromWhere = @"
            FROM dbo.BAOCAO_QUANSO_NGAY b
            INNER JOIN dbo.QUANNHAN tb ON tb.maqn = b.maqn_trucban
            LEFT JOIN dbo.QUANNHAN ch ON ch.maqn = b.maqn_trucchihuy
            WHERE (@search IS NULL OR @search = '' OR b.moc_bc LIKE N'%' + @search + N'%' OR tb.hoten LIKE N'%' + @search + N'%' OR b.trangthai_bc LIKE N'%' + @search + N'%')";
        var paged = await _db.QueryPagedAsync(
            $"SELECT COUNT(*) {fromWhere}",
            $@"SELECT b.*, tb.hoten AS hotenTrucBan, ch.hoten AS hotenTrucChiHuy,
                      (SELECT COUNT(*) FROM dbo.CT_BAOCAO_NGAY_DONVI c WHERE c.mabc = b.mabc AND c.loptruong_xacnhan = 1) AS soDonViDaKy,
                      (SELECT COUNT(*) FROM dbo.CT_BAOCAO_NGAY_DONVI c WHERE c.mabc = b.mabc) AS tongDonVi
               {fromWhere}",
            "b.ngay_bc DESC, b.moc_bc DESC, b.phien_ban DESC",
            new { search = search?.Trim() },
            p, ps);
        return OkPaged(paged);
    }

    [HttpGet("bao-cao-ngay/{mabc}")]
    public async Task<IActionResult> GetChiTietBaoCaoNgay(string mabc)
    {
        RequireRoles(Roles.InternalStaff);
        var header = await _db.QueryFirstOrDefaultAsync(@"
            SELECT b.*, tb.hoten AS hotenTrucBan, ch.hoten AS hotenTrucChiHuy
            FROM dbo.BAOCAO_QUANSO_NGAY b
            INNER JOIN dbo.QUANNHAN tb ON tb.maqn = b.maqn_trucban
            LEFT JOIN dbo.QUANNHAN ch ON ch.maqn = b.maqn_trucchihuy
            WHERE b.mabc = @mabc", new { mabc })
            ?? throw AppException.NotFound("Không tìm thấy sổ tổng hợp báo cáo quân số.");

        var details = await _db.QueryListAsync("SELECT * FROM dbo.CT_BAOCAO_NGAY_DONVI WHERE mabc = @mabc ORDER BY madv", new { mabc });
        return OkResult(new { baoCao = header, chiTietDonVi = details }, "Chi tiết Sổ tổng hợp báo cáo quân số MB04 (01.04.04).");
    }

    [HttpPost("bao-cao-ngay/chot")]
    public async Task<IActionResult> ChotBaoCaoNgay([FromBody] ChotBaoCaoNgayDto dto)
    {
        // 01.04.02 (Chốt mốc 22h) & 01.04.03 (Chốt mốc 13h30 - Không ghi đè mốc 22h!)
        RequireRoles(Roles.TrucBan, Roles.Admin);
        if (dto.MocBc != "22h" && dto.MocBc != "13h30")
            throw AppException.BadRequest("Mốc báo cáo chỉ nhận giá trị '22h' hoặc '13h30'.");

        var sysRows = await _db.ExecuteSpAsync("dbo.sp_MB04_ChiTietQuanSo", new { ThoiDiem = dto.ThoiDiem });
        var tongRow = sysRows.First(x => x["MaDV"]?.ToString() == "TONG");

        var createdMabc = await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var ngay = dto.ThoiDiem.Date;
            var existing = await _db.QueryFirstOrDefaultAsync(@"
                SELECT TOP 1 mabc, phien_ban FROM dbo.BAOCAO_QUANSO_NGAY WITH (UPDLOCK, HOLDLOCK)
                WHERE ngay_bc = @ngay AND moc_bc = @moc
                ORDER BY phien_ban DESC", new { ngay, moc = dto.MocBc }, conn, tx);

            int phienBan = 1;
            string? mabcGoc = null;
            if (existing != null)
            {
                if (string.IsNullOrWhiteSpace(dto.LydoDieuChinh))
                    throw AppException.Conflict($"Báo cáo ngày {ngay:dd/MM/yyyy} mốc {dto.MocBc} đã được chốt (mã {existing["mabc"]}). Theo quy tắc Snapshot, không được ghi đè — vui lòng nhập Lý do điều chỉnh để tạo phiên bản mới!", "SNAPSHOT_LOCKED");

                phienBan = Convert.ToInt32(existing["phien_ban"]) + 1;
                mabcGoc = existing["mabc"]!.ToString();
            }

            var mabc = $"BC{ngay:MMdd}_{dto.MocBc}_V{phienBan}";
            var tongQs = Convert.ToInt32(tongRow["QS_Cong"]);
            var tongCm = Convert.ToInt32(tongRow["CM_Cong"]);
            var tongVang = Convert.ToInt32(tongRow["Vang_Cong"]);
            var maTb = dto.MaTrucBan ?? CurrentUser.MaQN ?? "QN05";
            var hash = _security.ComputeSha256($"{mabc}|{ngay:yyyy-MM-dd}|{dto.MocBc}|{phienBan}|{tongQs}|{tongCm}|{tongVang}");

            await _db.ExecuteAsync(@"
                INSERT INTO dbo.BAOCAO_QUANSO_NGAY
                    (mabc, ngay_bc, moc_bc, phien_ban, mabc_goc, lydo_dieuchinh, thoidiem_chot, maqn_trucban, maqn_trucchihuy, tong_qs, tong_comat, tong_vang, trangthai_bc, integrity_hash, ghichu)
                VALUES
                    (@mabc, @ngay, @moc, @pb, @goc, @lydo, @td, @tb, @ch, @qs, @cm, @vang, N'CHO_LOP_KY', @hash, @ghichu)",
                new
                {
                    mabc,
                    ngay,
                    moc = dto.MocBc,
                    pb = phienBan,
                    goc = mabcGoc,
                    lydo = dto.LydoDieuChinh?.Trim(),
                    td = dto.ThoiDiem,
                    tb = maTb,
                    ch = string.IsNullOrWhiteSpace(dto.MaTrucChiHuy) ? null : dto.MaTrucChiHuy.Trim(),
                    qs = tongQs,
                    cm = tongCm,
                    vang = tongVang,
                    hash,
                    ghichu = dto.Ghichu?.Trim()
                }, conn, tx);

            foreach (var r in sysRows.Where(x => x["MaDV"]?.ToString() != "TONG"))
            {
                var madv = r["MaDV"]!.ToString()!;
                var isChiHuyUnit = madv == "DV05";
                await _db.ExecuteAsync(@"
                    INSERT INTO dbo.CT_BAOCAO_NGAY_DONVI
                        (mabc, madv, tendv, qs_sq, qs_hv, cm_sq, cm_hv, vang_sq, vang_hv, lydo_vang, loptruong_xacnhan, hoten_loptruong, tg_xacnhan, ghichu)
                    VALUES
                        (@mabc, @madv, @tendv, @qssq, @qshv, @cmsq, @cmhv, @vsq, @vhv, @lydo, @autoKy, @lt, @tgKy, @gc)",
                    new
                    {
                        mabc,
                        madv,
                        tendv = r["DonVi"],
                        qssq = r["QS_SQ"],
                        qshv = r["QS_HV"],
                        cmsq = r["CM_SQ"],
                        cmhv = r["CM_HV"],
                        vsq = r["Vang_SQ"],
                        vhv = r["Vang_HV"],
                        lydo = r["LyDoVang"],
                        autoKy = isChiHuyUnit ? 1 : 0,
                        lt = r["LopTruong"],
                        tgKy = isChiHuyUnit ? (DateTime?)DateTime.Now : null,
                        gc = r["GhiChu"]
                    }, conn, tx);
            }

            var code = dto.MocBc == "22h" ? "01.04.02_LAP_MB04_22H" : "01.04.03_LAP_MB04_13H30";
            await _audit.WriteAuditAsync(CurrentUser, code, "BAOCAO_QUANSO_NGAY", mabc, $"Chốt Snapshot MB04 mốc {dto.MocBc} (V{phienBan}): QS={tongQs}, CM={tongCm}, V={tongVang}", conn, tx);
            return mabc;
        });

        return OkResult(new { mabc = createdMabc }, $"Đã chốt Sổ tổng hợp báo cáo quân số mốc {dto.MocBc} (mã {createdMabc}) và chuyển các lớp ký xác nhận.");
    }

    [HttpPost("bao-cao-ngay/{mabc}/lop-xac-nhan")]
    public async Task<IActionResult> LopTruongXacNhanMb04(string mabc, [FromBody] LopXacNhanMb04Dto dto)
    {
        // 02.04.05. Xác nhận quân số của lớp trên Sổ tổng hợp
        RequireRoles(Roles.LopTruong, Roles.Admin);
        EnforceUnitScope(dto.Madv);

        if (!dto.DongY)
        {
            await _db.ExecuteAsync("UPDATE dbo.BAOCAO_QUANSO_NGAY SET trangthai_bc = N'CAN_DOI_CHIEU_LAI', ghichu = @gc WHERE mabc = @mabc",
                new { mabc, gc = $"Lớp {dto.Madv} yêu cầu đối chiếu lại: {dto.Ghichu}" });
            return OkResult(new { mabc, dto.Madv, dongY = false }, "Đã gửi yêu cầu đối chiếu lại số liệu cho Trực ban đại đội.");
        }

        var rows = await _db.ExecuteAsync(@"
            UPDATE dbo.CT_BAOCAO_NGAY_DONVI
            SET loptruong_xacnhan = 1, tg_xacnhan = SYSDATETIME(), ghichu = COALESCE(@gc, ghichu)
            WHERE mabc = @mabc AND madv = @madv",
            new { mabc, madv = dto.Madv.Trim(), gc = dto.Ghichu });
        if (rows == 0) throw AppException.NotFound("Không tìm thấy dòng đơn vị trên Sổ tổng hợp.");

        var unconfirmed = await _db.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM dbo.CT_BAOCAO_NGAY_DONVI WHERE mabc = @mabc AND loptruong_xacnhan = 0", new { mabc });
        if (unconfirmed == 0)
            await _db.ExecuteAsync("UPDATE dbo.BAOCAO_QUANSO_NGAY SET trangthai_bc = N'CHO_CHIHUY_KY' WHERE mabc = @mabc", new { mabc });

        await _audit.WriteAuditAsync(CurrentUser, "02.04.05_LOP_KY_MB04", "CT_BAOCAO_NGAY_DONVI", $"{mabc}:{dto.Madv}", $"Lớp trưởng xác nhận quân số đơn vị {dto.Madv}");
        return OkResult(new { mabc, dto.Madv, conChuaKy = unconfirmed }, "Đã ký xác nhận quân số của lớp trên Sổ tổng hợp (02.04.05).");
    }

    [HttpPost("bao-cao-ngay/{mabc}/chihuy-ky")]
    public async Task<IActionResult> ChiHuyKyXacNhanMb04(string mabc)
    {
        // 03.04.06. Ký xác nhận Sổ tổng hợp báo cáo quân số (Chặn nếu còn lớp chưa xác nhận!)
        RequireRoles(Roles.CommandOnly);
        var unconfirmed = await _db.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM dbo.CT_BAOCAO_NGAY_DONVI WHERE mabc = @mabc AND loptruong_xacnhan = 0", new { mabc });
        if (unconfirmed > 0)
            throw AppException.Conflict($"Chưa thể ký duyệt! Còn {unconfirmed} đơn vị chưa có Lớp trưởng ký xác nhận trên Sổ tổng hợp (quy tắc 03.04.06).", "CLASS_NOT_CONFIRMED");

        await _db.ExecuteAsync(@"
            UPDATE dbo.BAOCAO_QUANSO_NGAY
            SET trangthai_bc = N'DA_KY_DUYET', maqn_trucchihuy = @ch, tg_chihuy_ky = SYSDATETIME()
            WHERE mabc = @mabc", new { mabc, ch = CurrentUser.MaQN ?? "QN16" });

        await _audit.WriteAuditAsync(CurrentUser, "03.04.06_CHIHUY_KY_MB04", "BAOCAO_QUANSO_NGAY", mabc, "Trực chỉ huy ký xác nhận hoàn tất Sổ tổng hợp MB04");
        return OkResult(new { mabc }, "Trực chỉ huy đã ký xác nhận Sổ tổng hợp báo cáo quân số hằng ngày (03.04.06).");
    }

    // ========================================================================
    // QT05. GIAO CA TRỰC BAN (MB05)
    // Bao gồm: 01.05.01, 01.05.02, 01.05.03, 03.05.04
    // ========================================================================
    [HttpGet("giao-ca/tu-dong-tong-hop")]
    public async Task<IActionResult> TuDongTongHopGiaoCa()
    {
        RequireRoles(Roles.CommandAndDuty);
        var now = DateTime.Now;
        var mb04 = await _db.ExecuteSpAsync("dbo.sp_MB04_ChiTietQuanSo", new { ThoiDiem = now });
        var tongRow = mb04.First(x => x["MaDV"]?.ToString() == "TONG");
        var lyDoList = mb04.Where(x => x["MaDV"]?.ToString() != "TONG" && x["LyDoVang"] != null)
            .Select(x => $"{x["DonVi"]}: {x["LyDoVang"]}").ToList();

        var activeCards = await _db.QueryListAsync("SELECT sothe, tinhtrang FROM dbo.THERANGOAI");
        var tasksToday = await _db.QueryListAsync("SELECT sophieu, tennv, trangthai FROM dbo.PHIEUHUYDONG WHERE ngaylap >= DATEADD(DAY, -1, CAST(GETDATE() AS DATE))");
        var overdue = await _db.QueryListAsync(@"
            SELECT r.madkrn, q.hoten, r.sothe, r.tghenve
            FROM dbo.DANGKYRANGOAI r INNER JOIN dbo.QUANNHAN q ON q.maqn = r.maqn
            WHERE r.tgdi IS NOT NULL AND r.tgve IS NULL");

        var viecTiepTucItems = overdue.Select(o => $"Theo dõi đ/c {o["hoten"]} ra ngoài (thẻ {o["sothe"] ?? "-"}, hẹn về {o["tghenve"]})").ToList();
        foreach (var t in tasksToday.Where(t => t["trangthai"]?.ToString() != "Đã kết thúc"))
            viecTiepTucItems.Add($"Tiếp tục theo dõi nhiệm vụ {t["sophieu"]} - {t["tennv"]} ({t["trangthai"]})");

        return OkResult(new
        {
            tongqs = Convert.ToInt32(tongRow["QS_Cong"]),
            comat = Convert.ToInt32(tongRow["CM_Cong"]),
            sovang = Convert.ToInt32(tongRow["Vang_Cong"]),
            lydovang = lyDoList.Count > 0 ? string.Join(" | ", lyDoList) : "Đủ quân số",
            viecdotxuat = tasksToday.Count > 0
                ? string.Join("; ", tasksToday.Select(t => $"{t["sophieu"]}: {t["tennv"]} ({t["trangthai"]})"))
                : "Không phát sinh nhiệm vụ đột xuất",
            viectieptuc = viecTiepTucItems.Count > 0 ? string.Join("; ", viecTiepTucItems) : "Duy trì chế độ trực thường xuyên",
            bangiaososach = $"Sổ trực ban, 3 sổ đăng ký, {activeCards.Count} thẻ ra ngoài ({activeCards.Count(c => c["tinhtrang"]?.ToString() == "Đang cấp")} đang cấp, {activeCards.Count(c => c["tinhtrang"]?.ToString() == "Hỏng")} hỏng)",
            goiYViecTon = viecTiepTucItems
        }, "Dữ liệu tự động tổng hợp cho Sổ giao ca trực ban (01.05.01).");
    }

    [HttpGet("giao-ca")]
    public async Task<IActionResult> GetDanhSachGiaoCa([FromQuery] string? search = null, [FromQuery] int? page = null, [FromQuery] int? pageSize = null, [FromQuery] bool? all = null)
    {
        RequireRoles(Roles.CommandAndDuty);
        var (p, ps) = ParsePaging(page, pageSize, all);
        const string fromWhere = @"
            FROM dbo.GIAOCA g
            INNER JOIN dbo.QUANNHAN tg ON tg.maqn = g.matbgiao
            LEFT JOIN dbo.QUANNHAN tn ON tn.maqn = g.matbnhan
            WHERE (@search IS NULL OR @search = '' OR tg.hoten LIKE N'%' + @search + N'%' OR tn.hoten LIKE N'%' + @search + N'%' OR g.nhanxet LIKE N'%' + @search + N'%' OR g.hoatdong LIKE N'%' + @search + N'%')";
        var paged = await _db.QueryPagedAsync(
            $"SELECT COUNT(*) {fromWhere}",
            $@"SELECT g.*, tg.hoten AS hotenGiao, tn.hoten AS hotenNhan,
                      (SELECT COUNT(*) FROM dbo.VIEC_TON_GIAOCA v WHERE v.magc = g.magc AND v.trangthai_xuly = N'CHUA_XU_LY') AS soViecTonChuaXong
               {fromWhere}",
            "g.ngaygiao DESC, g.magc DESC",
            new { search = search?.Trim() },
            p, ps);
        return OkPaged(paged);
    }

    [HttpGet("giao-ca/{magc}/mb05")]
    public async Task<IActionResult> PrintMb05(string magc)
    {
        RequireRoles(Roles.CommandAndDuty);
        var row = (await _db.ExecuteSpAsync("dbo.sp_MB05_SoGiaoCa", new { MaGiaoCa = magc })).FirstOrDefault()
            ?? throw AppException.NotFound("Không tìm thấy sổ giao ca.");
        var viecTon = await _db.QueryListAsync("SELECT * FROM dbo.VIEC_TON_GIAOCA WHERE magc = @magc", new { magc });
        return OkResult(new { soGiaoCa = row, viecTon }, "Kết xuất Sổ giao ca trực ban MB05.");
    }

    [HttpPost("giao-ca")]
    public async Task<IActionResult> CreateGiaoCa([FromBody] CreateGiaoCaDto dto)
    {
        // 01.05.01. Lập Sổ giao ca trực ban (MB05)
        RequireRoles(Roles.TrucBan, Roles.Admin);
        if (dto.Sovang > dto.Tongqs)
            throw AppException.BadRequest("Số vắng mặt không được lớn hơn tổng quân số (CK_GC_Vang).");

        var magc = await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var id = await _audit.NextCodeAsync(conn, tx, "GIAOCA", "magc", "GC", 3);
            var matbgiao = dto.Matbgiao ?? CurrentUser.MaQN ?? "QN05";
            var ngay = dto.Ngaygiao ?? DateTime.Now;
            var hash = _security.ComputeSha256($"{id}|{matbgiao}|{dto.Tongqs}|{dto.Sovang}|{ngay:O}");

            await _db.ExecuteAsync(@"
                INSERT INTO dbo.GIAOCA
                    (magc, matbgiao, matbnhan, ngaygiao, tongqs, sovang, lydovang, vukhi, hoatdong, phandoi, viecdotxuat, nhanxet, viectieptuc, bangiaososach, trangthai_gc, integrity_hash)
                VALUES
                    (@id, @giao, NULL, @ngay, @tong, @vang, @lydo, @vk, @hd, @pd, @vdx, @nx, @vtt, @bg, N'CHO_NHAN', @hash)",
                new
                {
                    id,
                    giao = matbgiao,
                    ngay,
                    tong = dto.Tongqs,
                    vang = dto.Sovang,
                    lydo = dto.Lydovang,
                    vk = dto.Vukhi ?? "Không",
                    hd = dto.Hoatdong,
                    pd = dto.Phandoi,
                    vdx = dto.Viecdotxuat,
                    nx = dto.Nhanxet,
                    vtt = dto.Viectieptuc,
                    bg = dto.Bangiaososach,
                    hash
                }, conn, tx);

            if (dto.DsViecTon != null)
            {
                foreach (var v in dto.DsViecTon.Where(x => !string.IsNullOrWhiteSpace(x)))
                {
                    await _db.ExecuteAsync(@"
                        INSERT INTO dbo.VIEC_TON_GIAOCA (magc, loai_viec, noi_dung, muc_uu_tien, trangthai_xuly)
                        VALUES (@id, N'BAN_GIAO_CA', @nd, N'CAO', N'CHUA_XU_LY')",
                        new { id, nd = v.Trim() }, conn, tx);
                }
            }

            await _audit.WriteAuditAsync(CurrentUser, "01.05.01_LAP_SO_GIAO_CA", "GIAOCA", id, $"Lập sổ giao ca MB05 (Tổng QS {dto.Tongqs}, Vắng {dto.Sovang})", conn, tx);
            return id;
        });

        return OkResult(new { magc }, "Đã lập Sổ giao ca trực ban MB05 và chuyển trực ban nhận phiên kiểm tra (01.05.01).");
    }

    [HttpPost("giao-ca/{magc}/kiem-tra")]
    public async Task<IActionResult> KiemTraGiaoCa(string magc, [FromBody] KiemTraGiaoCaDto dto)
    {
        // 01.05.02. Kiểm tra nội dung giao ca
        RequireRoles(Roles.TrucBan, Roles.Admin);
        var tt = dto.KhopThucTe ? "CHO_NHAN" : "CO_CHENH_LECH";
        var cl = dto.KhopThucTe ? null : dto.ChenhLech?.Trim();
        await _db.ExecuteAsync("UPDATE dbo.GIAOCA SET trangthai_gc = @tt, chenhlech_gc = @cl WHERE magc = @magc", new { magc, tt, cl });
        await _audit.WriteAuditAsync(CurrentUser, "01.05.02_KIEM_TRA_GIAO_CA", "GIAOCA", magc, dto.KhopThucTe ? "Khớp thực tế" : $"Phát hiện chênh lệch: {cl}");
        return OkResult(new { magc, dto.KhopThucTe }, dto.KhopThucTe
            ? "Đã kiểm tra khớp thực tế, sẵn sàng ký nhận phiên (01.05.02)."
            : "Đã ghi nhận chênh lệch giao ca vào sổ để hai phiên xác minh (01.05.02).");
    }

    [HttpPost("giao-ca/{magc}/nhan-phien")]
    public async Task<IActionResult> TiepNhanPhienTruc(string magc, [FromBody] NhanPhienDto dto)
    {
        // 01.05.03. Tiếp nhận phiên trực
        RequireRoles(Roles.TrucBan, Roles.Admin);
        var gc = await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.GIAOCA WHERE magc = @magc", new { magc })
            ?? throw AppException.NotFound("Không tìm thấy sổ giao ca.");

        if (gc["trangthai_gc"]?.ToString() == "CO_CHENH_LECH")
            throw AppException.Conflict("Còn chênh lệch giao ca chưa được xác minh thống nhất, chưa thể ký nhận phiên (01.05.03).");

        var matbnhan = dto.Matbnhan ?? CurrentUser.MaQN ?? "QN12";
        if (string.Equals(matbnhan, gc["matbgiao"]?.ToString(), StringComparison.OrdinalIgnoreCase))
            throw AppException.BadRequest("Trực ban nhận phiên phải khác trực ban giao phiên (CK_GC_Nhan).");

        await _db.ExecuteAsync(@"
            UPDATE dbo.GIAOCA
            SET matbnhan = @nhan, tg_nhanphien = SYSDATETIME(), trangthai_gc = N'DA_NHAN'
            WHERE magc = @magc", new { magc, nhan = matbnhan });
        await _audit.WriteAuditAsync(CurrentUser, "01.05.03_NHAN_PHIEN_TRUC", "GIAOCA", magc, $"Trực ban {matbnhan} ký nhận phiên");
        return OkResult(new { magc, matbnhan }, "Đã ký nhận phiên trực và trình Trực chỉ huy ký xác nhận (01.05.03).");
    }

    [HttpPost("giao-ca/{magc}/chihuy-ky")]
    public async Task<IActionResult> ChiHuyKyGiaoCa(string magc)
    {
        // 03.05.04. Ký xác nhận Sổ giao ca trực ban
        RequireRoles(Roles.CommandOnly);
        var gc = await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.GIAOCA WHERE magc = @magc", new { magc })
            ?? throw AppException.NotFound("Không tìm thấy sổ giao ca.");

        if (gc["matbnhan"] == null || gc["trangthai_gc"]?.ToString() == "CO_CHENH_LECH")
            throw AppException.Conflict("Sổ giao ca chưa có trực ban nhận phiên hoặc còn chênh lệch, chưa thể ký xác nhận (03.05.04).");

        var tenCh = CurrentUser.HoTen.Split('(')[0].Replace("Đại úy ", "").Replace("Thượng úy ", "").Trim();
        var hash = _security.ComputeSha256($"{magc}|{gc["matbgiao"]}|{gc["matbnhan"]}|{gc["tongqs"]}|{gc["sovang"]}|{tenCh}");

        await _db.ExecuteAsync(@"
            UPDATE dbo.GIAOCA
            SET trucchihuy = @ch, maqn_chihuy = @mach, tg_chihuy_ky = SYSDATETIME(), trangthai_gc = N'DA_KY_DUYET', integrity_hash = @hash
            WHERE magc = @magc", new { magc, ch = tenCh, mach = CurrentUser.MaQN, hash });
        await _audit.WriteAuditAsync(CurrentUser, "03.05.04_CHIHUY_KY_GIAO_CA", "GIAOCA", magc, $"Trực chỉ huy {tenCh} ký xác nhận sổ giao ca");
        return OkResult(new { magc, trucchihuy = tenCh }, "Trực chỉ huy đã ký xác nhận Sổ giao ca trực ban (03.05.04).");
    }

    [HttpPatch("giao-ca/viec-ton/{maviec:int}")]
    public async Task<IActionResult> XuLyViecTon(int maviec, [FromBody] XuLyViecTonDto dto)
    {
        RequireRoles(Roles.CommandAndDuty);
        await _db.ExecuteAsync(@"
            UPDATE dbo.VIEC_TON_GIAOCA
            SET trangthai_xuly = N'DA_HOAN_THANH', ketqua_xuly = @kq, nguoi_xuly = @nguoi, tg_hoanthanh = SYSDATETIME()
            WHERE maviec = @maviec",
            new { maviec, kq = dto.KetQuaXuLy, nguoi = CurrentUser.ShortName });
        return OkResult(new { maviec }, "Đã đánh dấu hoàn thành việc cần tiếp tục giải quyết.");
    }

    // ========================================================================
    // QT07. QUẢN LÝ BIẾN ĐỘNG QUÂN NHÂN & BÁO CÁO THÁNG (MB07, MB08)
    // Bao gồm: 03.07.01, 03.07.02, 01.07.03, 03.07.04
    // ========================================================================
    [HttpGet("bien-dong")]
    public async Task<IActionResult> GetBienDong([FromQuery] string? search = null, [FromQuery] int? page = null, [FromQuery] int? pageSize = null, [FromQuery] bool? all = null)
    {
        RequireRoles(Roles.CommandAndDuty);
        var (p, ps) = ParsePaging(page, pageSize, all);
        const string fromWhere = @"
            FROM dbo.BIENDONG b
            INNER JOIN dbo.QUANNHAN q ON q.maqn = b.maqn
            LEFT JOIN dbo.DONVI dc ON dc.madv = b.madvcu
            LEFT JOIN dbo.DONVI dm ON dm.madv = b.madvmoi
            WHERE (@search IS NULL OR @search = '' OR q.hoten LIKE N'%' + @search + N'%' OR b.loaibd LIKE N'%' + @search + N'%' OR b.soqd LIKE N'%' + @search + N'%' OR dc.tendv LIKE N'%' + @search + N'%' OR dm.tendv LIKE N'%' + @search + N'%')";
        var paged = await _db.QueryPagedAsync(
            $"SELECT COUNT(*) {fromWhere}",
            $@"SELECT b.*, q.hoten, q.capbac, dc.tendv AS tenDonViCu, dm.tendv AS tenDonViMoi
               {fromWhere}",
            "b.ngayhieuluc DESC, b.mabd DESC",
            new { search = search?.Trim() },
            p, ps);
        return OkPaged(paged);
    }

    [HttpPost("bien-dong")]
    public async Task<IActionResult> LuuQuyetDinhBienDong([FromBody] CreateBienDongDto dto)
    {
        // 03.07.01 (Lưu Quyết định biến động MB08) & 03.07.02 (Cập nhật hồ sơ quân nhân theo biến động)
        RequireRoles(Roles.CommandOnly);
        if (string.IsNullOrWhiteSpace(dto.Soqd))
            throw AppException.BadRequest("Thiếu Số quyết định biến động — yêu cầu cấp trên bổ sung căn cứ (03.07.01).");

        var res = await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            string maqn = dto.Maqn?.Trim().ToUpperInvariant() ?? "";
            if (dto.Loaibd == "Điều chuyển đến")
            {
                if (string.IsNullOrWhiteSpace(dto.Madvmoi))
                    throw AppException.BadRequest("Điều chuyển đến bắt buộc phải chọn Đơn vị mới.");

                var existingQn = string.IsNullOrEmpty(maqn) ? null : await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.QUANNHAN WHERE maqn = @maqn", new { maqn }, conn, tx);
                if (existingQn == null)
                {
                    if (string.IsNullOrWhiteSpace(dto.HotenMoi))
                        throw AppException.BadRequest("Quân nhân mới điều chuyển đến chưa có trong K03 — vui lòng nhập Họ tên, Cấp bậc, Đối tượng.");

                    maqn = string.IsNullOrEmpty(maqn) ? await _audit.NextCodeAsync(conn, tx, "QUANNHAN", "maqn", "QN", 2) : maqn;
                    await _db.ExecuteAsync(@"
                        INSERT INTO dbo.QUANNHAN (maqn, madv, hoten, capbac, doituong, chucvu, ngaysinh, quequan, sdt, sdt_enc, quequan_enc, trangthai)
                        VALUES (@maqn, @madv, @hoten, @cb, @dt, @cv, @ns, @qq, @sdtMask, @sdtEnc, @qqEnc, N'Đang quản lý')",
                        new
                        {
                            maqn,
                            madv = dto.Madvmoi.Trim(),
                            hoten = dto.HotenMoi.Trim(),
                            cb = dto.CapbacMoi ?? "Hạ sĩ",
                            dt = dto.DoituongMoi ?? "HV",
                            cv = dto.Chucvumoi ?? "Học viên",
                            ns = dto.NgaysinhMoi,
                            qq = dto.QuequanMoi,
                            sdtMask = SecurityService.MaskPhone(dto.SdtMoi, Roles.TrucBan),
                            sdtEnc = _security.EncryptField(dto.SdtMoi),
                            qqEnc = _security.EncryptField(dto.QuequanMoi)
                        }, conn, tx);
                }
            }

            if (string.IsNullOrEmpty(maqn))
                throw AppException.BadRequest("Mã quân nhân biến động là bắt buộc.");

            var qn = await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.QUANNHAN WITH (UPDLOCK, HOLDLOCK) WHERE maqn = @maqn", new { maqn }, conn, tx)
                ?? throw AppException.NotFound("Không tìm thấy hồ sơ quân nhân.");

            var madvcu = dto.Loaibd == "Điều chuyển đến" ? null : (dto.Madvcu ?? qn["madv"]?.ToString());
            var madvmoi = dto.Loaibd == "Điều chuyển đi" ? null : dto.Madvmoi;
            var cvcu = dto.Loaibd == "Điều chuyển đến" ? null : (dto.Chucvucu ?? qn["chucvu"]?.ToString());

            if (dto.Loaibd == "Chuyển lớp" && string.Equals(madvcu, madvmoi, StringComparison.OrdinalIgnoreCase))
                throw AppException.BadRequest("Chuyển lớp yêu cầu Đơn vị mới phải khác Đơn vị cũ (CK_BD_Loai).");

            var mabd = await _audit.NextCodeAsync(conn, tx, "BIENDONG", "mabd", "BD", 3);
            var hash = _security.ComputeSha256($"{mabd}|{maqn}|{dto.Loaibd}|{dto.Soqd.Trim()}|{dto.Ngayhieuluc:yyyy-MM-dd}");

            bool applied = false;
            if (dto.ApDungNgay && dto.Ngayhieuluc.Date <= DateTime.Today)
            {
                await ApplyBienDongInternalAsync(conn, tx, maqn, dto.Loaibd, madvmoi, dto.Chucvumoi);
                applied = true;
            }

            await _db.ExecuteAsync(@"
                INSERT INTO dbo.BIENDONG
                    (mabd, maqn, madvcu, madvmoi, loaibd, soqd, ngayhieuluc, chucvucu, chucvumoi, ghichu, trangthai_apdung, tg_apdung, nguoi_luu, integrity_hash)
                VALUES
                    (@mabd, @maqn, @madvcu, @madvmoi, @loaibd, @soqd, @ngay, @cvcu, @cvmoi, @ghichu, @tt, @tgap, @nguoi, @hash)",
                new
                {
                    mabd,
                    maqn,
                    madvcu,
                    madvmoi,
                    loaibd = dto.Loaibd,
                    soqd = dto.Soqd.Trim(),
                    ngay = dto.Ngayhieuluc.Date,
                    cvcu,
                    cvmoi = dto.Chucvumoi,
                    ghichu = dto.Ghichu,
                    tt = applied ? "DA_AP_DUNG" : "CHO_AP_DUNG",
                    tgap = applied ? (DateTime?)DateTime.Now : null,
                    nguoi = CurrentUser.MaQN,
                    hash
                }, conn, tx);

            await _audit.WriteAuditAsync(CurrentUser, "03.07.01_LUU_QUYET_DINH_MB08", "BIENDONG", mabd, $"{dto.Loaibd} ({dto.Soqd}) cho {maqn}", conn, tx);
            return new { mabd, maqn, applied };
        });

        return OkResult(res, res.applied
            ? "Đã lưu Quyết định biến động MB08 và cập nhật hồ sơ quân nhân (03.07.01 & 03.07.02)."
            : "Đã lưu Quyết định biến động MB08 (chờ đến ngày hiệu lực để áp dụng).");
    }

    [HttpPost("bien-dong/{mabd}/ap-dung")]
    public async Task<IActionResult> ApDungBienDong(string mabd)
    {
        // 03.07.02. Cập nhật hồ sơ quân nhân theo biến động
        RequireRoles(Roles.CommandOnly);
        await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var bd = await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.BIENDONG WITH (UPDLOCK, HOLDLOCK) WHERE mabd = @mabd", new { mabd }, conn, tx)
                ?? throw AppException.NotFound("Không tìm thấy quyết định biến động.");
            if (bd["trangthai_apdung"]?.ToString() == "DA_AP_DUNG")
                throw AppException.Conflict("Quyết định biến động này đã được áp dụng vào hồ sơ quân nhân.");

            await ApplyBienDongInternalAsync(conn, tx, bd["maqn"]!.ToString()!, bd["loaibd"]!.ToString()!, bd["madvmoi"]?.ToString(), bd["chucvumoi"]?.ToString());
            await _db.ExecuteAsync("UPDATE dbo.BIENDONG SET trangthai_apdung = N'DA_AP_DUNG', tg_apdung = SYSDATETIME() WHERE mabd = @mabd", new { mabd }, conn, tx);
            await _audit.WriteAuditAsync(CurrentUser, "03.07.02_CAP_NHAT_HO_SO_BD", "QUANNHAN", bd["maqn"]?.ToString(), $"Áp dụng biến động {mabd}", conn, tx);
            return true;
        });

        return OkResult(new { mabd }, "Đã cập nhật hồ sơ quân nhân theo quyết định biến động (03.07.02).");
    }

    private async Task ApplyBienDongInternalAsync(Microsoft.Data.SqlClient.SqlConnection conn, Microsoft.Data.SqlClient.SqlTransaction tx, string maqn, string loaibd, string? madvmoi, string? chucvumoi)
    {
        if (loaibd == "Điều chuyển đi")
        {
            // Kiểm tra còn lượt chưa kết thúc trong K04, K05, K06, K08 thì chặn cảnh báo xử lý trước (đặc tả 03.07.02)
            await _audit.AssertSoldierAvailableAsync(conn, tx, maqn);
            await _db.ExecuteAsync("UPDATE dbo.QUANNHAN SET trangthai = N'Đã chuyển đi', ngay_capnhat = SYSDATETIME() WHERE maqn = @maqn", new { maqn }, conn, tx);
        }
        else if (loaibd == "Chuyển lớp" && !string.IsNullOrEmpty(madvmoi))
        {
            await _db.ExecuteAsync("UPDATE dbo.QUANNHAN SET madv = @madv, ngay_capnhat = SYSDATETIME() WHERE maqn = @maqn", new { maqn, madv = madvmoi }, conn, tx);
        }
        else if (loaibd == "Thay đổi chức vụ" && !string.IsNullOrEmpty(chucvumoi))
        {
            await _db.ExecuteAsync("UPDATE dbo.QUANNHAN SET chucvu = @cv, ngay_capnhat = SYSDATETIME() WHERE maqn = @maqn", new { maqn, cv = chucvumoi }, conn, tx);
        }
        else if (loaibd == "Điều chuyển đến" && !string.IsNullOrEmpty(madvmoi))
        {
            await _db.ExecuteAsync("UPDATE dbo.QUANNHAN SET madv = @madv, chucvu = COALESCE(@cv, chucvu), trangthai = N'Đang quản lý', ngay_capnhat = SYSDATETIME() WHERE maqn = @maqn",
                new { maqn, madv = madvmoi, cv = chucvumoi }, conn, tx);
        }
    }

    [HttpGet("bao-cao-thang/xem-truoc")]
    public async Task<IActionResult> XemTruocBaoCaoThang([FromQuery] DateTime? tuNgay = null, [FromQuery] DateTime? denNgay = null)
    {
        RequireRoles(Roles.CommandAndDuty);
        var from = tuNgay ?? new DateTime(2026, 10, 1);
        var to = denNgay ?? new DateTime(2026, 10, 31);
        var nguoiLap = CurrentUser.HoTen.Split('(')[0].Trim();

        var p0 = (await _db.ExecuteSpAsync("dbo.sp_MB07_ThongTinBaoCao", new { TuNgay = from, DenNgay = to, NguoiLap = nguoiLap })).FirstOrDefault();
        var p1 = await _db.ExecuteSpAsync("dbo.sp_MB07_QuanSoBienDong", new { TuNgay = from, DenNgay = to });
        var p2 = await _db.ExecuteSpAsync("dbo.sp_MB07_TinhHinhVangMat", new { TuNgay = from, DenNgay = to });
        var p3 = await _db.ExecuteSpAsync("dbo.sp_MB07_DanhSachBienDong", new { TuNgay = from, DenNgay = to });

        return OkResult(new { thongTin = p0, phan1QuanSoBienDong = p1, phan2TinhHinhVangMat = p2, phan3DanhSachBienDong = p3 },
            $"Tổng hợp dữ liệu Báo cáo quân số và biến động tháng MB07 ({from:dd/MM/yyyy} - {to:dd/MM/yyyy}).");
    }

    [HttpGet("bao-cao-thang")]
    public async Task<IActionResult> GetDanhSachBaoCaoThang([FromQuery] string? search = null, [FromQuery] int? page = null, [FromQuery] int? pageSize = null, [FromQuery] bool? all = null)
    {
        RequireRoles(Roles.CommandAndDuty);
        var (p, ps) = ParsePaging(page, pageSize, all);
        const string fromWhere = @"
            FROM dbo.BAOCAO_THANG_SNAPSHOT
            WHERE (@search IS NULL OR @search = '' OR sohieu_bc LIKE N'%' + @search + N'%' OR nguoi_lap LIKE N'%' + @search + N'%' OR trangthai LIKE N'%' + @search + N'%')";
        var paged = await _db.QueryPagedAsync(
            $"SELECT COUNT(*) {fromWhere}",
            $@"SELECT mabc_thang, sohieu_bc, tu_ngay, den_ngay, nguoi_lap, chihuy_duyet, trangthai, lydo_dieu_chinh, ngay_lap, tg_duyet, integrity_hash
               {fromWhere}",
            "ngay_lap DESC",
            new { search = search?.Trim() },
            p, ps);
        return OkPaged(paged);
    }

    [HttpGet("bao-cao-thang/{mabcThang}")]
    public async Task<IActionResult> GetChiTietBaoCaoThang(string mabcThang)
    {
        RequireRoles(Roles.CommandAndDuty);
        var row = await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.BAOCAO_THANG_SNAPSHOT WHERE mabc_thang = @mabcThang", new { mabcThang })
            ?? throw AppException.NotFound("Không tìm thấy báo cáo tháng.");
        return OkResult(new
        {
            info = row,
            phan1QuanSoBienDong = JsonSerializer.Deserialize<object>(row["json_quan_so"]!.ToString()!),
            phan2TinhHinhVangMat = JsonSerializer.Deserialize<object>(row["json_vang_mat"]!.ToString()!),
            phan3DanhSachBienDong = JsonSerializer.Deserialize<object>(row["json_bien_dong"]!.ToString()!)
        });
    }

    [HttpPost("bao-cao-thang")]
    public async Task<IActionResult> LapBaoCaoThang([FromBody] CreateBaoCaoThangDto dto)
    {
        // 01.07.03. Lập Báo cáo quân số và biến động tháng (MB07)
        RequireRoles(Roles.TrucBan, Roles.Admin);
        var nguoiLap = string.IsNullOrWhiteSpace(dto.NguoiLap)
            ? CurrentUser.HoTen.Split('(')[0].Replace("Thượng sĩ ", "").Trim()
            : dto.NguoiLap.Trim();

        var p1 = await _db.ExecuteSpAsync("dbo.sp_MB07_QuanSoBienDong", new { TuNgay = dto.TuNgay.Date, DenNgay = dto.DenNgay.Date });
        var p2 = await _db.ExecuteSpAsync("dbo.sp_MB07_TinhHinhVangMat", new { TuNgay = dto.TuNgay.Date, DenNgay = dto.DenNgay.Date });
        var p3 = await _db.ExecuteSpAsync("dbo.sp_MB07_DanhSachBienDong", new { TuNgay = dto.TuNgay.Date, DenNgay = dto.DenNgay.Date });

        var mabcThang = await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var id = await _audit.NextCodeAsync(conn, tx, "BAOCAO_THANG_SNAPSHOT", "mabc_thang", "BCT", 3);
            var sohieu = $"BC-QS-{dto.DenNgay:yyyyMM}";
            var j1 = JsonSerializer.Serialize(p1);
            var j2 = JsonSerializer.Serialize(p2);
            var j3 = JsonSerializer.Serialize(p3);
            var hash = _security.ComputeSha256($"{id}|{sohieu}|{j1}|{j2}|{j3}");

            await _db.ExecuteAsync(@"
                INSERT INTO dbo.BAOCAO_THANG_SNAPSHOT
                    (mabc_thang, sohieu_bc, tu_ngay, den_ngay, nguoi_lap, maqn_nguoilap, trangthai, json_quan_so, json_vang_mat, json_bien_dong, integrity_hash)
                VALUES
                    (@id, @sohieu, @tu, @den, @nguoi, @maqn, N'CHO_DUYET', @j1, @j2, @j3, @hash)",
                new { id, sohieu, tu = dto.TuNgay.Date, den = dto.DenNgay.Date, nguoi = nguoiLap, maqn = CurrentUser.MaQN, j1, j2, j3, hash }, conn, tx);

            await _audit.WriteAuditAsync(CurrentUser, "01.07.03_LAP_BAO_CAO_THANG_MB07", "BAOCAO_THANG_SNAPSHOT", id, $"Lập MB07 kỳ {dto.TuNgay:dd/MM}-{dto.DenNgay:dd/MM/yyyy}", conn, tx);
            return id;
        });

        return OkResult(new { mabcThang }, "Đã lập Báo cáo quân số và biến động tháng MB07 trình Ban chỉ huy duyệt (01.07.03).");
    }

    [HttpPost("bao-cao-thang/{mabcThang}/duyet")]
    public async Task<IActionResult> KyDuyetBaoCaoThang(string mabcThang, [FromBody] DuyetBaoCaoThangDto dto)
    {
        // 03.07.04. Ký duyệt Báo cáo quân số và biến động tháng
        RequireRoles(Roles.CommandOnly);
        var tenCh = CurrentUser.HoTen.Split('(')[0].Replace("Đại úy ", "").Replace("Thượng úy ", "").Trim();
        var tt = dto.DongY ? "DA_KY_DUYET" : "YEU_CAU_DIEU_CHINH";
        var rows = await _db.ExecuteAsync(@"
            UPDATE dbo.BAOCAO_THANG_SNAPSHOT
            SET trangthai = @tt, chihuy_duyet = @ch, maqn_chihuy = @mach, lydo_dieu_chinh = @lydo, tg_duyet = SYSDATETIME()
            WHERE mabc_thang = @mabcThang",
            new { mabcThang, tt, ch = dto.DongY ? tenCh : null, mach = CurrentUser.MaQN, lydo = dto.LydoDieuChinh });
        if (rows == 0) throw AppException.NotFound("Không tìm thấy báo cáo tháng.");

        await _audit.WriteAuditAsync(CurrentUser, "03.07.04_DUYET_MB07", "BAOCAO_THANG_SNAPSHOT", mabcThang, dto.DongY ? "Ký duyệt gửi cấp trên" : $"Yêu cầu điều chỉnh: {dto.LydoDieuChinh}");
        return OkResult(new { mabcThang, dongY = dto.DongY }, dto.DongY
            ? "Ban chỉ huy đã ký duyệt Báo cáo quân số và biến động tháng MB07 để gửi Tiểu đoàn 1 (03.07.04)."
            : "Đã trả lại Báo cáo tháng kèm yêu cầu điều chỉnh số liệu.");
    }
}
