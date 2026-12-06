using Microsoft.AspNetCore.Mvc;
using Qlqs.Api.Common;
using Qlqs.Api.Infrastructure;

namespace Qlqs.Api.Controllers;

public record DonViDto(string? Madv, string Tendv, string Loaidv);
public record TheRaNgoaiDto(string Sothe, string Tinhtrang);
public record QuanNhanDto(
    string? Maqn,
    string Madv,
    string Hoten,
    string Capbac,
    string Doituong,
    string Chucvu,
    DateTime? Ngaysinh,
    string? Quequan,
    string? Sdt,
    string? Trangthai
);
public record TaiKhoanDto(string Username, string? Password, string HotenHienthi, string Vaitro, string? Maqn, string? MadvPhamvi, string? Trangthai);

[Route("api")]
public class DanhMucController : BaseApiController
{
    private readonly DbHelper _db;
    private readonly SecurityService _security;
    private readonly AuditAndGuardService _audit;

    public DanhMucController(DbHelper db, SecurityService security, AuditAndGuardService audit)
    {
        _db = db;
        _security = security;
        _audit = audit;
    }

    // ===================== B02. DONVI =====================
    [HttpGet("don-vi")]
    public async Task<IActionResult> GetDonVi([FromQuery] string? search = null, [FromQuery] int? page = null, [FromQuery] int? pageSize = null, [FromQuery] bool? all = null)
    {
        RequireRoles(Roles.InternalStaff);
        var (p, ps) = ParsePaging(page, pageSize, all);
        var effMadv = CurrentUser.VaiTro == Roles.LopTruong ? CurrentUser.MaDVPhamVi : null;
        const string fromWhere = @"
            FROM dbo.DONVI d
            WHERE (@madv IS NULL OR d.madv = @madv)
              AND (@search IS NULL OR @search = '' OR d.tendv LIKE N'%' + @search + N'%' OR d.loaidv LIKE N'%' + @search + N'%')";
        var paged = await _db.QueryPagedAsync(
            $"SELECT COUNT(*) {fromWhere}",
            $@"SELECT d.madv, d.tendv, d.loaidv,
                      (SELECT COUNT(*) FROM dbo.QUANNHAN q WHERE q.madv = d.madv AND q.trangthai = N'Đang quản lý') AS quanSoHienTai
               {fromWhere}",
            "d.madv",
            new { madv = effMadv, search = search?.Trim() },
            p, ps);
        return OkPaged(paged);
    }

    [HttpPost("don-vi")]
    public async Task<IActionResult> CreateDonVi([FromBody] DonViDto dto)
    {
        RequireRoles(Roles.CommandOnly);
        if (string.IsNullOrWhiteSpace(dto.Tendv))
            throw AppException.BadRequest("Tên đơn vị không được để trống.");

        var madv = await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var id = string.IsNullOrWhiteSpace(dto.Madv)
                ? await _audit.NextCodeAsync(conn, tx, "DONVI", "madv", "DV", 2)
                : dto.Madv.Trim().ToUpperInvariant();
            await _db.ExecuteAsync("INSERT INTO dbo.DONVI (madv, tendv, loaidv) VALUES (@Madv, @Tendv, @Loaidv)",
                new { Madv = id, Tendv = dto.Tendv.Trim(), Loaidv = dto.Loaidv.Trim() }, conn, tx);
            await _audit.WriteAuditAsync(CurrentUser, "THEM_DON_VI", "DONVI", id, $"Thêm đơn vị {dto.Tendv.Trim()}", conn, tx);
            return id;
        });
        return OkResult(new { madv }, "Thêm đơn vị thành công.");
    }

    [HttpPut("don-vi/{madv}")]
    public async Task<IActionResult> UpdateDonVi(string madv, [FromBody] DonViDto dto)
    {
        RequireRoles(Roles.CommandOnly);
        var rows = await _db.ExecuteAsync("UPDATE dbo.DONVI SET tendv = @Tendv, loaidv = @Loaidv WHERE madv = @madv",
            new { madv, Tendv = dto.Tendv.Trim(), Loaidv = dto.Loaidv.Trim() });
        if (rows == 0) throw AppException.NotFound("Không tìm thấy đơn vị.");
        await _audit.WriteAuditAsync(CurrentUser, "SUA_DON_VI", "DONVI", madv, $"Cập nhật đơn vị {dto.Tendv}");
        return OkResult(new { madv }, "Cập nhật đơn vị thành công.");
    }

    // ===================== B01. THERANGOAI =====================
    [HttpGet("the-ra-ngoai")]
    public async Task<IActionResult> GetTheRaNgoai([FromQuery] string? search = null, [FromQuery] int? page = null, [FromQuery] int? pageSize = null, [FromQuery] bool? all = null)
    {
        RequireRoles(Roles.CommandAndDuty);
        var (p, ps) = ParsePaging(page, pageSize, all);
        const string fromWhere = @"
            FROM dbo.THERANGOAI t
            LEFT JOIN dbo.DANGKYRANGOAI r ON r.sothe = t.sothe AND r.tgdi IS NOT NULL AND r.tgve IS NULL
            LEFT JOIN dbo.QUANNHAN q ON q.maqn = r.maqn
            WHERE (@search IS NULL OR @search = '' OR t.sothe LIKE N'%' + @search + N'%' OR t.tinhtrang LIKE N'%' + @search + N'%' OR q.hoten LIKE N'%' + @search + N'%')";
        var paged = await _db.QueryPagedAsync(
            $"SELECT COUNT(*) {fromWhere}",
            $@"SELECT t.sothe, t.tinhtrang, t.ma_qr,
                      r.madkrn AS luotDangCap, q.hoten AS nguoiDangGiu, r.tghenve
               {fromWhere}",
            "t.sothe",
            new { search = search?.Trim() },
            p, ps);
        return OkPaged(paged);
    }

    [HttpPost("the-ra-ngoai")]
    public async Task<IActionResult> CreateThe([FromBody] TheRaNgoaiDto dto)
    {
        RequireRoles(Roles.CommandAndDuty);
        if (string.IsNullOrWhiteSpace(dto.Sothe))
            throw AppException.BadRequest("Số thẻ không được để trống.");
        var sothe = dto.Sothe.Trim().ToUpperInvariant();
        var qr = $"QR-C159-THE-{sothe}";
        await _db.ExecuteAsync("INSERT INTO dbo.THERANGOAI (sothe, tinhtrang, ma_qr) VALUES (@sothe, @tinhtrang, @qr)",
            new { sothe, tinhtrang = string.IsNullOrWhiteSpace(dto.Tinhtrang) ? "Sẵn sàng" : dto.Tinhtrang, qr });
        await _audit.WriteAuditAsync(CurrentUser, "THEM_THE_RA_NGOAI", "THERANGOAI", sothe, $"Bổ sung thẻ {sothe}");
        return OkResult(new { sothe, ma_qr = qr }, "Thêm thẻ ra ngoài thành công.");
    }

    [HttpPut("the-ra-ngoai/{sothe}")]
    public async Task<IActionResult> UpdateThe(string sothe, [FromBody] TheRaNgoaiDto dto)
    {
        RequireRoles(Roles.CommandAndDuty);
        var activeUse = await _db.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM dbo.DANGKYRANGOAI WHERE sothe = @sothe AND tgdi IS NOT NULL AND tgve IS NULL", new { sothe });
        if (activeUse > 0 && dto.Tinhtrang == "Sẵn sàng")
            throw AppException.Conflict("Thẻ này đang được quân nhân mang ra ngoài, phải thu thẻ ở Sổ ra vào trước.");

        var rows = await _db.ExecuteAsync("UPDATE dbo.THERANGOAI SET tinhtrang = @tinhtrang, cap_nhat_cuoi = SYSDATETIME() WHERE sothe = @sothe",
            new { sothe, tinhtrang = dto.Tinhtrang });
        if (rows == 0) throw AppException.NotFound("Không tìm thấy thẻ ra ngoài.");
        await _audit.WriteAuditAsync(CurrentUser, "CAP_NHAT_THE", "THERANGOAI", sothe, $"Đổi tình trạng thẻ sang {dto.Tinhtrang}");
        return OkResult(new { sothe }, "Cập nhật tình trạng thẻ thành công.");
    }

    // ===================== B03. QUANNHAN (Kèm Bảo vệ Quyền riêng tư) =====================
    [HttpGet("quan-nhan")]
    public async Task<IActionResult> GetQuanNhan(
        [FromQuery] string? madv = null,
        [FromQuery] string? trangthai = null,
        [FromQuery] string? search = null,
        [FromQuery] bool chiDangCoMat = false,
        [FromQuery] int? page = null,
        [FromQuery] int? pageSize = null,
        [FromQuery] bool? all = null)
    {
        var (p, ps) = ParsePaging(page, pageSize, all);
        var effectiveMadv = CurrentUser.VaiTro == Roles.LopTruong ? CurrentUser.MaDVPhamVi : madv;
        var ownMaqn = CurrentUser.VaiTro == Roles.QuanNhan ? (CurrentUser.MaQN ?? "__NONE__") : null;
        var cleanSearch = search?.Trim();
        var sdtBlind = (!string.IsNullOrWhiteSpace(cleanSearch) && cleanSearch.All(char.IsDigit) && cleanSearch.Length >= 8)
            ? _security.ComputeBlindIndex(cleanSearch)
            : null;

        const string fromWhere = @"
            FROM dbo.QUANNHAN q
            INNER JOIN dbo.DONVI d ON d.madv = q.madv
            WHERE (@ownMaqn IS NULL OR q.maqn = @ownMaqn)
              AND (@madv IS NULL OR @madv = '' OR q.madv = @madv)
              AND (@trangthai IS NULL OR @trangthai = '' OR q.trangthai = @trangthai)
              AND (@search IS NULL OR @search = '' OR q.hoten LIKE N'%' + @search + N'%' OR q.maqn LIKE N'%' + @search + N'%' OR d.tendv LIKE N'%' + @search + N'%' OR q.capbac LIKE N'%' + @search + N'%' OR q.chucvu LIKE N'%' + @search + N'%' OR (@blind IS NOT NULL AND q.sdt_blind_idx = @blind))
              AND (@chiDangCoMat = 0 OR (
                    q.trangthai = N'Đang quản lý'
                    AND NOT EXISTS (SELECT 1 FROM dbo.DANGKYRANGOAI r WHERE r.maqn = q.maqn AND r.tgdi IS NOT NULL AND r.tgve IS NULL)
                    AND NOT EXISTS (SELECT 1 FROM dbo.DANGKYKHAMBENH k WHERE k.maqn = q.maqn AND k.chihuyduyet IS NOT NULL AND k.tgra IS NULL)
                    AND NOT EXISTS (SELECT 1 FROM dbo.DANGKYTIEPKHACH t WHERE t.maqn = q.maqn AND t.giodi IS NOT NULL AND t.giove IS NULL)
                    AND NOT EXISTS (SELECT 1 FROM dbo.CT_PHIEUHUYDONG c WHERE c.maqn = q.maqn AND c.tinhtrang = N'Đang thực hiện')
              ))";

        var paged = await _db.QueryPagedAsync(
            $"SELECT COUNT(*) {fromWhere}",
            $@"SELECT q.maqn, q.madv, d.tendv, q.hoten, q.capbac, q.doituong, q.chucvu,
                      q.ngaysinh, q.quequan, q.sdt, q.quequan_enc, q.sdt_enc, q.trangthai,
                      CASE
                          WHEN EXISTS (SELECT 1 FROM dbo.DANGKYRANGOAI r WHERE r.maqn = q.maqn AND r.tgdi IS NOT NULL AND r.tgve IS NULL) THEN N'Đang ra ngoài'
                          WHEN EXISTS (SELECT 1 FROM dbo.DANGKYKHAMBENH k WHERE k.maqn = q.maqn AND k.chihuyduyet IS NOT NULL AND k.tgra IS NULL) THEN N'Khám / Điều trị quân y'
                          WHEN EXISTS (SELECT 1 FROM dbo.DANGKYTIEPKHACH t WHERE t.maqn = q.maqn AND t.giodi IS NOT NULL AND t.giove IS NULL) THEN N'Đang tiếp khách'
                          WHEN EXISTS (SELECT 1 FROM dbo.CT_PHIEUHUYDONG c WHERE c.maqn = q.maqn AND c.tinhtrang = N'Đang thực hiện') THEN N'Đang làm nhiệm vụ'
                          ELSE N'Có mặt'
                      END AS tinhTrangHienTai
               {fromWhere}",
            "q.madv, q.maqn",
            new { ownMaqn, madv = effectiveMadv, trangthai, search = cleanSearch, blind = sdtBlind, chiDangCoMat = chiDangCoMat ? 1 : 0 },
            p, ps);

        foreach (var row in paged.Items)
        {
            var plainSdt = _security.DecryptField(row["sdt_enc"]?.ToString()) ?? row["sdt"]?.ToString();
            var plainQq = _security.DecryptField(row["quequan_enc"]?.ToString()) ?? row["quequan"]?.ToString();
            row["sdt"] = SecurityService.MaskPhone(plainSdt, CurrentUser.VaiTro);
            row["quequan"] = (CurrentUser.VaiTro is Roles.QuanNhan && !string.Equals(CurrentUser.MaQN, row["maqn"]?.ToString(), StringComparison.OrdinalIgnoreCase))
                ? "[Ẩn theo quyền riêng tư]"
                : plainQq;
            row.Remove("sdt_enc");
            row.Remove("quequan_enc");
        }

        return OkPaged(paged);
    }

    [HttpPost("quan-nhan")]
    public async Task<IActionResult> CreateQuanNhan([FromBody] QuanNhanDto dto)
    {
        RequireRoles(Roles.CommandOnly);
        if (string.IsNullOrWhiteSpace(dto.Hoten) || string.IsNullOrWhiteSpace(dto.Madv))
            throw AppException.BadRequest("Họ tên và đơn vị không được để trống.");

        var createdMaqn = await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var maqn = string.IsNullOrWhiteSpace(dto.Maqn)
                ? await _audit.NextCodeAsync(conn, tx, "QUANNHAN", "maqn", "QN", 2)
                : dto.Maqn.Trim().ToUpperInvariant();

            await _db.ExecuteAsync(@"
                INSERT INTO dbo.QUANNHAN (maqn, madv, hoten, capbac, doituong, chucvu, ngaysinh, quequan, sdt, sdt_enc, quequan_enc, sdt_blind_idx, trangthai)
                VALUES (@maqn, @madv, @hoten, @capbac, @doituong, @chucvu, @ngaysinh, @quequan, @sdtMask, @sdtEnc, @qqEnc, @blind, @trangthai)",
                new
                {
                    maqn,
                    madv = dto.Madv.Trim(),
                    hoten = dto.Hoten.Trim(),
                    capbac = dto.Capbac.Trim(),
                    doituong = dto.Doituong.Trim().ToUpperInvariant(),
                    chucvu = string.IsNullOrWhiteSpace(dto.Chucvu) ? "Học viên" : dto.Chucvu.Trim(),
                    ngaysinh = dto.Ngaysinh,
                    quequan = dto.Quequan?.Trim(),
                    sdtMask = SecurityService.MaskPhone(dto.Sdt, Roles.TrucBan),
                    sdtEnc = _security.EncryptField(dto.Sdt?.Trim()),
                    qqEnc = _security.EncryptField(dto.Quequan?.Trim()),
                    blind = _security.ComputeBlindIndex(dto.Sdt),
                    trangthai = string.IsNullOrWhiteSpace(dto.Trangthai) ? "Đang quản lý" : dto.Trangthai.Trim()
                }, conn, tx);

            // Tự động ghi nhận biến động Điều chuyển đến ban đầu nếu chưa có trong BIENDONG
            var mabd = await _audit.NextCodeAsync(conn, tx, "BIENDONG", "mabd", "BD", 3);
            var hash = _security.ComputeSha256($"{mabd}|{maqn}|Điều chuyển đến|QĐ-BOSUNG|{DateTime.Today:yyyy-MM-dd}");
            await _db.ExecuteAsync(@"
                INSERT INTO dbo.BIENDONG (mabd, maqn, madvcu, madvmoi, loaibd, soqd, ngayhieuluc, chucvucu, chucvumoi, ghichu, trangthai_apdung, nguoi_luu, integrity_hash)
                VALUES (@mabd, @maqn, NULL, @madv, N'Điều chuyển đến', N'QĐ-BỔ SUNG', CAST(GETDATE() AS DATE), NULL, @chucvu, N'Thêm mới hồ sơ quân nhân', N'DA_AP_DUNG', @nguoi, @hash)",
                new { mabd, maqn, madv = dto.Madv.Trim(), chucvu = dto.Chucvu?.Trim() ?? "Học viên", nguoi = CurrentUser.MaQN, hash }, conn, tx);

            await _audit.WriteAuditAsync(CurrentUser, "THEM_QUAN_NHAN", "QUANNHAN", maqn, $"Thêm hồ sơ quân nhân {dto.Hoten}", conn, tx);
            return maqn;
        });

        return OkResult(new { maqn = createdMaqn }, "Thêm hồ sơ quân nhân thành công.");
    }

    [HttpPut("quan-nhan/{maqn}")]
    public async Task<IActionResult> UpdateQuanNhan(string maqn, [FromBody] QuanNhanDto dto)
    {
        RequireRoles(Roles.CommandOnly);
        var rows = await _db.ExecuteAsync(@"
            UPDATE dbo.QUANNHAN
            SET madv = @madv, hoten = @hoten, capbac = @capbac, doituong = @doituong, chucvu = @chucvu,
                ngaysinh = @ngaysinh, quequan = @quequan,
                sdt = COALESCE(@sdtMask, sdt),
                sdt_enc = COALESCE(@sdtEnc, sdt_enc),
                quequan_enc = COALESCE(@qqEnc, quequan_enc),
                sdt_blind_idx = COALESCE(@blind, sdt_blind_idx),
                trangthai = @trangthai, ngay_capnhat = SYSDATETIME()
            WHERE maqn = @maqn",
            new
            {
                maqn,
                madv = dto.Madv.Trim(),
                hoten = dto.Hoten.Trim(),
                capbac = dto.Capbac.Trim(),
                doituong = dto.Doituong.Trim().ToUpperInvariant(),
                chucvu = dto.Chucvu.Trim(),
                ngaysinh = dto.Ngaysinh,
                quequan = dto.Quequan?.Trim(),
                sdtMask = string.IsNullOrWhiteSpace(dto.Sdt) || dto.Sdt.Contains('*') ? null : SecurityService.MaskPhone(dto.Sdt, Roles.TrucBan),
                sdtEnc = string.IsNullOrWhiteSpace(dto.Sdt) || dto.Sdt.Contains('*') ? null : _security.EncryptField(dto.Sdt.Trim()),
                qqEnc = string.IsNullOrWhiteSpace(dto.Quequan) ? null : _security.EncryptField(dto.Quequan.Trim()),
                blind = string.IsNullOrWhiteSpace(dto.Sdt) || dto.Sdt.Contains('*') ? null : _security.ComputeBlindIndex(dto.Sdt),
                trangthai = string.IsNullOrWhiteSpace(dto.Trangthai) ? "Đang quản lý" : dto.Trangthai.Trim()
            });

        if (rows == 0) throw AppException.NotFound("Không tìm thấy hồ sơ quân nhân.");
        await _audit.WriteAuditAsync(CurrentUser, "CAP_NHAT_QUAN_NHAN", "QUANNHAN", maqn, $"Cập nhật hồ sơ {dto.Hoten}");
        return OkResult(new { maqn }, "Cập nhật hồ sơ quân nhân thành công.");
    }

    // ===================== B10. TAIKHOAN =====================
    [HttpGet("tai-khoan")]
    public async Task<IActionResult> GetTaiKhoan([FromQuery] string? search = null, [FromQuery] int? page = null, [FromQuery] int? pageSize = null, [FromQuery] bool? all = null)
    {
        RequireRoles(Roles.Admin);
        var (p, ps) = ParsePaging(page, pageSize, all);
        const string fromWhere = @"
            FROM dbo.TAIKHOAN t
            LEFT JOIN dbo.DONVI d ON d.madv = t.madv_phamvi
            WHERE (@search IS NULL OR @search = '' OR t.username LIKE N'%' + @search + N'%' OR t.hoten_hienthi LIKE N'%' + @search + N'%' OR d.tendv LIKE N'%' + @search + N'%')";
        var paged = await _db.QueryPagedAsync(
            $"SELECT COUNT(*) {fromWhere}",
            $@"SELECT t.matk, t.username, t.hoten_hienthi, t.vaitro, t.maqn, t.madv_phamvi, d.tendv, t.so_lan_sai, t.khoa_den, t.trangthai, t.ngay_tao
               {fromWhere}",
            "t.matk",
            new { search = search?.Trim() },
            p, ps);
        return OkPaged(paged);
    }

    [HttpPost("tai-khoan")]
    public async Task<IActionResult> CreateTaiKhoan([FromBody] TaiKhoanDto dto)
    {
        RequireRoles(Roles.Admin);
        if (string.IsNullOrWhiteSpace(dto.Username) || string.IsNullOrWhiteSpace(dto.Password))
            throw AppException.BadRequest("Username và mật khẩu không được để trống.");

        var matk = await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var id = await _audit.NextCodeAsync(conn, tx, "TAIKHOAN", "matk", "TK_", 2);
            await _db.ExecuteAsync(@"
                INSERT INTO dbo.TAIKHOAN (matk, username, password_hash, hoten_hienthi, vaitro, maqn, madv_phamvi, trangthai)
                VALUES (@id, @u, @p, @h, @v, @maqn, @madv, @tt)",
                new
                {
                    id,
                    u = dto.Username.Trim(),
                    p = _security.HashPassword(dto.Password),
                    h = dto.HotenHienthi.Trim(),
                    v = dto.Vaitro.Trim(),
                    maqn = string.IsNullOrWhiteSpace(dto.Maqn) ? null : dto.Maqn.Trim(),
                    madv = string.IsNullOrWhiteSpace(dto.MadvPhamvi) ? null : dto.MadvPhamvi.Trim(),
                    tt = dto.Trangthai ?? "HOAT_DONG"
                }, conn, tx);
            await _audit.WriteAuditAsync(CurrentUser, "TAO_TAI_KHOAN", "TAIKHOAN", id, $"Tạo tài khoản {dto.Username} ({dto.Vaitro})", conn, tx);
            return id;
        });

        return OkResult(new { matk }, "Tạo tài khoản người dùng thành công.");
    }
}
