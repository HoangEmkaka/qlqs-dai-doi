using Microsoft.AspNetCore.Mvc;
using Qlqs.Api.Common;
using Qlqs.Api.Infrastructure;

namespace Qlqs.Api.Controllers;

public record CreateNhiemVuDto(
    string Tennv,
    string? Noidung,
    string Phamvi,
    string? Diadiem,
    DateTime Batdaudk,
    DateTime? Ketthucdk,
    string? Chihuygiao,
    int? SoLuongYeucau,
    string? MucKhanCap,
    List<string>? DsMaqn
);

public record ChonQuanNhanDto(List<string> DsMaqn);
public record XuatPhatDto(DateTime? Giodi, List<string>? DsMaqnCoMat);
public record ThayDoiLucLuongDto(string LoaiThayDoi, string Maqn, string? Ghichu, DateTime? Giodi);
public record GhiNhanVeNvDto(string Maqn, DateTime? Giove);
public record KetThucNvDto(DateTime? Ketthuctt);

[Route("api/nhiem-vu")]
public class NhiemVuController : BaseApiController
{
    private readonly DbHelper _db;
    private readonly AuditAndGuardService _audit;

    public NhiemVuController(DbHelper db, AuditAndGuardService audit)
    {
        _db = db;
        _audit = audit;
    }

    // ========================================================================
    // QT06. HUY ĐỘNG LỰC LƯỢNG LÀM NHIỆM VỤ ĐỘT XUẤT (MB06)
    // Bao gồm: 03.06.01, 02.06.02, 01.06.03, 01.06.04, 01.06.05, 01.06.06, 01.06.07
    // ========================================================================
    [HttpGet]
    public async Task<IActionResult> GetDanhSach(
        [FromQuery] string? trangthai = null,
        [FromQuery] string? search = null,
        [FromQuery] int? page = null,
        [FromQuery] int? pageSize = null,
        [FromQuery] bool? all = null)
    {
        var (p, ps) = ParsePaging(page, pageSize, all);
        var ownMaqn = CurrentUser.VaiTro == Roles.QuanNhan ? (CurrentUser.MaQN ?? "__NONE__") : null;
        const string fromWhere = @"
            FROM dbo.PHIEUHUYDONG p
            INNER JOIN dbo.QUANNHAN tb ON tb.maqn = p.matrucban
            WHERE (@ownMaqn IS NULL OR EXISTS (SELECT 1 FROM dbo.CT_PHIEUHUYDONG c WHERE c.sophieu = p.sophieu AND c.maqn = @ownMaqn))
              AND (@tt IS NULL OR @tt = '' OR p.trangthai = @tt)
              AND (@search IS NULL OR @search = '' OR p.tennv LIKE N'%' + @search + N'%' OR p.diadiem LIKE N'%' + @search + N'%' OR p.phamvi LIKE N'%' + @search + N'%' OR tb.hoten LIKE N'%' + @search + N'%')";
        var paged = await _db.QueryPagedAsync(
            $"SELECT COUNT(*) {fromWhere}",
            $@"SELECT p.sophieu, p.matrucban, tb.hoten AS hotenTrucBan, p.ngaylap, p.tennv, p.noidung,
                      p.phamvi, p.diadiem, p.batdaudk, p.ketthucdk, p.chihuygiao, p.ketthuctt, p.trangthai,
                      p.so_luong_yeucau, p.muc_khan_cap, p.nguon_tao,
                      (SELECT COUNT(*) FROM dbo.CT_PHIEUHUYDONG c WHERE c.sophieu = p.sophieu AND c.tinhtrang <> N'Đã rút') AS tongSoNguoi,
                      (SELECT COUNT(*) FROM dbo.CT_PHIEUHUYDONG c WHERE c.sophieu = p.sophieu AND c.tinhtrang = N'Đang thực hiện') AS soDangThucHien
               {fromWhere}",
            "p.ngaylap DESC, p.sophieu DESC",
            new { ownMaqn, tt = trangthai, search = search?.Trim() },
            p, ps);
        return OkPaged(paged);
    }

    [HttpGet("{sophieu}")]
    public async Task<IActionResult> GetChiTiet(string sophieu)
    {
        var info = await _db.QueryFirstOrDefaultAsync(@"
            SELECT p.*, tb.hoten AS hotenTrucBan
            FROM dbo.PHIEUHUYDONG p
            INNER JOIN dbo.QUANNHAN tb ON tb.maqn = p.matrucban
            WHERE p.sophieu = @sophieu", new { sophieu })
            ?? throw AppException.NotFound("Không tìm thấy phiếu huy động.");

        var members = await _db.QueryListAsync(@"
            SELECT c.sophieu, c.maqn, q.hoten, q.capbac, q.madv, d.tendv AS lop,
                   c.giodi, c.giove, c.tinhtrang, c.ghichu
            FROM dbo.CT_PHIEUHUYDONG c
            INNER JOIN dbo.QUANNHAN q ON q.maqn = c.maqn
            INNER JOIN dbo.DONVI d ON d.madv = q.madv
            WHERE c.sophieu = @sophieu
            ORDER BY c.maqn", new { sophieu });

        if (CurrentUser.VaiTro == Roles.QuanNhan &&
            !members.Any(m => string.Equals(m["maqn"]?.ToString(), CurrentUser.MaQN, StringComparison.OrdinalIgnoreCase)))
        {
            throw AppException.Forbidden("Bạn không thuộc danh sách thực hiện nhiệm vụ này.");
        }

        return OkResult(new { phieu = info, chiTiet = members });
    }

    [HttpGet("{sophieu}/mb06")]
    public async Task<IActionResult> PrintMb06(string sophieu)
    {
        RequireRoles(Roles.CommandAndDuty);
        var header = (await _db.ExecuteSpAsync("dbo.sp_MB06_ThongTinPhieu", new { SoPhieu = sophieu })).FirstOrDefault()
            ?? throw AppException.NotFound("Không tìm thấy phiếu huy động.");
        var details = await _db.ExecuteSpAsync("dbo.sp_MB06_ChiTietLucLuong", new { SoPhieu = sophieu });
        return OkResult(new { thongTinPhieu = header, chiTietLucLuong = details }, "Kết xuất Phiếu huy động lực lượng MB06.");
    }

    [HttpPost]
    public async Task<IActionResult> CreatePhieuHuyDong([FromBody] CreateNhiemVuDto dto)
    {
        // 03.06.01 (Giao nhiệm vụ đột xuất) & 01.06.03 (Lập Phiếu huy động MB06)
        RequireRoles(Roles.CommandAndDuty);
        if (string.IsNullOrWhiteSpace(dto.Tennv))
            throw AppException.BadRequest("Tên nhiệm vụ là bắt buộc.");
        if (dto.Phamvi == "Ngoài doanh trại" && string.IsNullOrWhiteSpace(dto.Diadiem))
            throw AppException.BadRequest("Nhiệm vụ ngoài doanh trại bắt buộc phải có địa điểm thực hiện (01.06.03 / CK_PHD_DiaDiem).");

        var sophieu = await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var id = await _audit.NextCodeAsync(conn, tx, "PHIEUHUYDONG", "sophieu", "HD", 3);
            var maTrucBan = CurrentUser.MaQN ?? "QN05";
            var chihuy = !string.IsNullOrWhiteSpace(dto.Chihuygiao)
                ? dto.Chihuygiao.Trim()
                : CurrentUser.HoTen.Split('(')[0].Replace("Đại úy ", "").Replace("Thượng úy ", "").Trim();

            await _db.ExecuteAsync(@"
                INSERT INTO dbo.PHIEUHUYDONG
                    (sophieu, matrucban, ngaylap, tennv, noidung, phamvi, diadiem, batdaudk, ketthucdk, chihuygiao, trangthai, so_luong_yeucau, muc_khan_cap, maqn_chihuy_giao)
                VALUES
                    (@id, @matb, CAST(GETDATE() AS DATE), @tennv, @noidung, @phamvi, @diadiem, @bddk, @ktdk, @chihuy, N'Đã phân công', @sl, @kc, @mach)",
                new
                {
                    id,
                    matb = maTrucBan,
                    tennv = dto.Tennv.Trim(),
                    noidung = dto.Noidung?.Trim(),
                    phamvi = dto.Phamvi.Trim(),
                    diadiem = dto.Diadiem?.Trim(),
                    bddk = dto.Batdaudk,
                    ktdk = dto.Ketthucdk,
                    chihuy,
                    sl = dto.SoLuongYeucau ?? Math.Max(1, dto.DsMaqn?.Count ?? 2),
                    kc = dto.MucKhanCap ?? "BINH_THUONG",
                    mach = CurrentUser.VaiTro == Roles.ChiHuy ? CurrentUser.MaQN : null
                }, conn, tx);

            if (dto.DsMaqn != null)
            {
                foreach (var maqn in dto.DsMaqn.Distinct())
                {
                    await _audit.AssertSoldierAvailableAsync(conn, tx, maqn.Trim());
                    await _db.ExecuteAsync(@"
                        INSERT INTO dbo.CT_PHIEUHUYDONG (sophieu, maqn, giodi, giove, tinhtrang, ghichu)
                        VALUES (@id, @maqn, NULL, NULL, N'Đã phân công', NULL)",
                        new { id, maqn = maqn.Trim() }, conn, tx);
                }
            }

            await _audit.WriteAuditAsync(CurrentUser, "01.06.03_LAP_PHIEU_MB06", "PHIEUHUYDONG", id, $"Lập phiếu nhiệm vụ '{dto.Tennv}' ({dto.Phamvi})", conn, tx);
            return id;
        });

        return OkResult(new { sophieu }, "Đã lập Phiếu huy động lực lượng làm nhiệm vụ đột xuất MB06 (01.06.03).");
    }

    [HttpPost("{sophieu}/chon-quan-nhan")]
    public async Task<IActionResult> ChonQuanNhanThamGia(string sophieu, [FromBody] ChonQuanNhanDto dto)
    {
        // 02.06.02. Chọn quân nhân đang có mặt tham gia nhiệm vụ (Lớp trưởng / Trực ban)
        RequireRoles(Roles.InternalStaff);
        if (dto.DsMaqn == null || dto.DsMaqn.Count == 0)
            throw AppException.BadRequest("Danh sách quân nhân tham gia không được rỗng.");

        await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var phieu = await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.PHIEUHUYDONG WITH (UPDLOCK, HOLDLOCK) WHERE sophieu = @sophieu", new { sophieu }, conn, tx)
                ?? throw AppException.NotFound("Không tìm thấy phiếu huy động.");
            if (phieu["trangthai"]?.ToString() == "Đã kết thúc")
                throw AppException.Conflict("Nhiệm vụ đã kết thúc, không thể thêm quân nhân.");

            foreach (var maqn in dto.DsMaqn.Distinct())
            {
                var soldier = await _audit.AssertSoldierAvailableAsync(conn, tx, maqn.Trim());
                EnforceUnitScope(soldier["madv"]?.ToString());

                var exists = await _db.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM dbo.CT_PHIEUHUYDONG WHERE sophieu = @sophieu AND maqn = @maqn", new { sophieu, maqn = maqn.Trim() }, conn, tx);
                if (exists == 0)
                {
                    await _db.ExecuteAsync(@"
                        INSERT INTO dbo.CT_PHIEUHUYDONG (sophieu, maqn, giodi, giove, tinhtrang, ghichu)
                        VALUES (@sophieu, @maqn, NULL, NULL, N'Đã phân công', N'Lớp đề cử tham gia')",
                        new { sophieu, maqn = maqn.Trim() }, conn, tx);
                }
            }

            await _audit.WriteAuditAsync(CurrentUser, "02.06.02_CHON_QN_NHIEM_VU", "CT_PHIEUHUYDONG", sophieu, $"Bổ sung {dto.DsMaqn.Count} quân nhân tham gia", conn, tx);
            return true;
        });

        return OkResult(new { sophieu, added = dto.DsMaqn.Count }, "Đã cập nhật danh sách quân nhân tham gia nhiệm vụ (02.06.02).");
    }

    [HttpPost("{sophieu}/xuat-phat")]
    public async Task<IActionResult> KiemDemXuatPhat(string sophieu, [FromBody] XuatPhatDto dto)
    {
        // 01.06.04. Kiểm đếm lực lượng khi xuất phát
        RequireRoles(Roles.CommandAndDuty);
        var giodi = dto.Giodi ?? DateTime.Now;

        await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var phieu = await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.PHIEUHUYDONG WITH (UPDLOCK, HOLDLOCK) WHERE sophieu = @sophieu", new { sophieu }, conn, tx)
                ?? throw AppException.NotFound("Không tìm thấy phiếu huy động.");
            if (phieu["trangthai"]?.ToString() != "Đã phân công")
                throw AppException.Conflict("Chỉ kiểm đếm xuất phát cho nhiệm vụ đang ở trạng thái 'Đã phân công'.");

            var members = await _db.QueryListAsync("SELECT maqn FROM dbo.CT_PHIEUHUYDONG WHERE sophieu = @sophieu AND tinhtrang = N'Đã phân công'", new { sophieu }, conn, tx);
            if (members.Count == 0)
                throw AppException.BadRequest("Phiếu huy động chưa có quân nhân nào được phân công.");

            foreach (var m in members)
            {
                var maqn = m["maqn"]!.ToString()!;
                if (dto.DsMaqnCoMat != null && dto.DsMaqnCoMat.Count > 0 && !dto.DsMaqnCoMat.Contains(maqn))
                {
                    await _db.ExecuteAsync("UPDATE dbo.CT_PHIEUHUYDONG SET tinhtrang = N'Đã rút', ghichu = N'Vắng mặt khi kiểm đếm xuất phát' WHERE sophieu = @sophieu AND maqn = @maqn",
                        new { sophieu, maqn }, conn, tx);
                }
                else
                {
                    await _audit.AssertSoldierAvailableAsync(conn, tx, maqn);
                    await _db.ExecuteAsync("UPDATE dbo.CT_PHIEUHUYDONG SET giodi = @giodi, tinhtrang = N'Đang thực hiện' WHERE sophieu = @sophieu AND maqn = @maqn",
                        new { sophieu, maqn, giodi }, conn, tx);
                }
            }

            await _db.ExecuteAsync("UPDATE dbo.PHIEUHUYDONG SET trangthai = N'Đang thực hiện' WHERE sophieu = @sophieu", new { sophieu }, conn, tx);
            await _audit.WriteAuditAsync(CurrentUser, "01.06.04_KIEM_DEM_XUAT_PHAT", "PHIEUHUYDONG", sophieu, $"Kiểm đếm lực lượng xuất phát lúc {giodi:HH:mm}", conn, tx);
            return true;
        });

        return OkResult(new { sophieu, giodi }, "Đã kiểm đếm lực lượng và xác nhận xuất phát làm nhiệm vụ (01.06.04).");
    }

    [HttpPost("{sophieu}/thay-doi-luc-luong")]
    public async Task<IActionResult> CapNhatThayDoiLucLuong(string sophieu, [FromBody] ThayDoiLucLuongDto dto)
    {
        // 01.06.05. Cập nhật thay đổi lực lượng làm nhiệm vụ (Bổ sung / Rút)
        RequireRoles(Roles.CommandAndDuty);
        await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var phieu = await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.PHIEUHUYDONG WITH (UPDLOCK, HOLDLOCK) WHERE sophieu = @sophieu", new { sophieu }, conn, tx)
                ?? throw AppException.NotFound("Không tìm thấy phiếu huy động.");
            if (phieu["trangthai"]?.ToString() == "Đã kết thúc")
                throw AppException.Conflict("Nhiệm vụ đã kết thúc.");

            var maqn = dto.Maqn.Trim();
            if (string.Equals(dto.LoaiThayDoi, "BO_SUNG", StringComparison.OrdinalIgnoreCase))
            {
                await _audit.AssertSoldierAvailableAsync(conn, tx, maqn);
                var isRunning = phieu["trangthai"]?.ToString() == "Đang thực hiện";
                var giodi = isRunning ? (dto.Giodi ?? DateTime.Now) : (DateTime?)null;
                var tt = isRunning ? "Đang thực hiện" : "Đã phân công";

                await _db.ExecuteAsync(@"
                    MERGE dbo.CT_PHIEUHUYDONG AS target
                    USING (SELECT @sophieu AS sophieu, @maqn AS maqn) AS src
                    ON target.sophieu = src.sophieu AND target.maqn = src.maqn
                    WHEN MATCHED THEN UPDATE SET giodi = @giodi, giove = NULL, tinhtrang = @tt, ghichu = @ghichu
                    WHEN NOT MATCHED THEN INSERT (sophieu, maqn, giodi, giove, tinhtrang, ghichu) VALUES (@sophieu, @maqn, @giodi, NULL, @tt, @ghichu);",
                    new { sophieu, maqn, giodi, tt, ghichu = dto.Ghichu ?? "Bổ sung lực lượng" }, conn, tx);
            }
            else
            {
                var rows = await _db.ExecuteAsync(@"
                    UPDATE dbo.CT_PHIEUHUYDONG
                    SET tinhtrang = N'Đã rút', ghichu = @ghichu
                    WHERE sophieu = @sophieu AND maqn = @maqn",
                    new { sophieu, maqn, ghichu = string.IsNullOrWhiteSpace(dto.Ghichu) ? "Rút khỏi nhiệm vụ" : dto.Ghichu.Trim() }, conn, tx);
                if (rows == 0) throw AppException.NotFound("Quân nhân không có trong danh sách phiếu huy động.");
            }

            await _audit.WriteAuditAsync(CurrentUser, "01.06.05_THAY_DOI_LUC_LUONG", "CT_PHIEUHUYDONG", sophieu, $"{dto.LoaiThayDoi} quân nhân {maqn}", conn, tx);
            return true;
        });

        return OkResult(new { sophieu, dto.Maqn }, "Đã cập nhật thay đổi lực lượng làm nhiệm vụ (01.06.05).");
    }

    [HttpPost("{sophieu}/ghi-nhan-ve")]
    public async Task<IActionResult> GhiNhanQuanNhanTroVe(string sophieu, [FromBody] GhiNhanVeNvDto dto)
    {
        // 01.06.06. Ghi nhận quân nhân làm nhiệm vụ trở về
        RequireRoles(Roles.CommandAndDuty);
        var giove = dto.Giove ?? DateTime.Now;
        var item = await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.CT_PHIEUHUYDONG WHERE sophieu = @sophieu AND maqn = @maqn",
            new { sophieu, maqn = dto.Maqn.Trim() })
            ?? throw AppException.NotFound("Không tìm thấy quân nhân trong phiếu huy động.");

        if (item["giodi"] != null && giove < Convert.ToDateTime(item["giodi"]))
            throw AppException.BadRequest("Giờ về phải lớn hơn hoặc bằng giờ đi (CK_CTPHD_Ve).");

        await _db.ExecuteAsync("UPDATE dbo.CT_PHIEUHUYDONG SET giove = @giove, tinhtrang = N'Đã về' WHERE sophieu = @sophieu AND maqn = @maqn",
            new { sophieu, maqn = dto.Maqn.Trim(), giove });
        await _audit.WriteAuditAsync(CurrentUser, "01.06.06_NHIEM_VU_TRO_VE", "CT_PHIEUHUYDONG", sophieu, $"Quân nhân {dto.Maqn} trở về lúc {giove:HH:mm}");
        return OkResult(new { sophieu, maqn = dto.Maqn, giove }, "Đã ghi nhận quân nhân hoàn thành nhiệm vụ trở về (01.06.06).");
    }

    [HttpPost("{sophieu}/ket-thuc")]
    public async Task<IActionResult> KetThucNhiemVu(string sophieu, [FromBody] KetThucNvDto dto)
    {
        // 01.06.07. Kết thúc nhiệm vụ đột xuất (Chặn đóng nếu còn người chưa về!)
        RequireRoles(Roles.CommandAndDuty);
        var chuaVe = await _db.QueryListAsync(@"
            SELECT c.maqn, q.hoten, d.tendv AS lop, c.tinhtrang
            FROM dbo.CT_PHIEUHUYDONG c
            INNER JOIN dbo.QUANNHAN q ON q.maqn = c.maqn
            INNER JOIN dbo.DONVI d ON d.madv = q.madv
            WHERE c.sophieu = @sophieu AND c.tinhtrang NOT IN (N'Đã về', N'Đã rút')", new { sophieu });

        if (chuaVe.Count > 0)
        {
            var names = string.Join(", ", chuaVe.Select(x => $"{x["hoten"]} ({x["lop"]})"));
            throw AppException.Conflict($"Chưa thể kết thúc nhiệm vụ! Còn {chuaVe.Count} quân nhân chưa trở về cần Lớp trưởng xác minh: {names}.", "UNRETURNED_SOLDIERS");
        }

        var ketthuctt = dto.Ketthuctt ?? DateTime.Now;
        await _db.ExecuteAsync("UPDATE dbo.PHIEUHUYDONG SET ketthuctt = @kt, trangthai = N'Đã kết thúc' WHERE sophieu = @sophieu",
            new { sophieu, kt = ketthuctt });
        await _audit.WriteAuditAsync(CurrentUser, "01.06.07_KET_THUC_NHIEM_VU", "PHIEUHUYDONG", sophieu, $"Kết thúc nhiệm vụ lúc {ketthuctt:yyyy-MM-dd HH:mm}");
        return OkResult(new { sophieu, ketthuctt }, "Đã xác nhận toàn bộ lực lượng trở về và kết thúc nhiệm vụ đột xuất (01.06.07).");
    }
}
