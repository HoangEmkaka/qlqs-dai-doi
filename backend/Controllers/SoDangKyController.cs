using Microsoft.AspNetCore.Mvc;
using Qlqs.Api.Common;
using Qlqs.Api.Infrastructure;

namespace Qlqs.Api.Controllers;

public record CreateRaNgoaiDto(string Maqn, DateTime? Ngaydk, string Lydo, DateTime Tghenve, string? Ghichu);
public record DuyetDto(bool DongY, string? Ghichu);
public record DuyetLoDto(List<string> Ids, bool DongY, string? Ghichu);
public record CapTheDto(string Sothe, DateTime? Tgdi);
public record GhiNhanVeDto(string? SotheTra, DateTime? Tgve, string? Ghichu);

public record CreateKhamBenhDto(string Maqn, DateTime? Ngaykham, string Canbenh, string? MucRiengtu);
public record KetLuanQuanYDto(string Ketluanqy, bool PhaiDieuTri, string? NoiDieuTri, DateTime? Tgvao);
public record RaVienDto(DateTime? Tgra);

public record CreateTiepKhachDto(string Maqn, DateTime? Ngaytiep, string Vitri, string Quanhe, string? TenKhach, string? GioHenKetthuc);
public record GioTiepKhachDto(string? Gio);

[Route("api")]
public class SoDangKyController : BaseApiController
{
    private readonly DbHelper _db;
    private readonly SecurityService _security;
    private readonly AuditAndGuardService _audit;

    public SoDangKyController(DbHelper db, SecurityService security, AuditAndGuardService audit)
    {
        _db = db;
        _security = security;
        _audit = audit;
    }

    // ========================================================================
    // QT01. QUẢN LÝ QUÂN NHÂN RA VÀO DOANH TRẠI (MB01)
    // Bao gồm: 02.01.01, 01.01.02, 03.01.03, 01.01.04, 01.01.05, 01.01.06
    // ========================================================================
    [HttpGet("ra-ngoai")]
    public async Task<IActionResult> GetRaNgoai(
        [FromQuery] DateTime? tuNgay = null,
        [FromQuery] DateTime? denNgay = null,
        [FromQuery] string? madv = null,
        [FromQuery] string? trangthai = null,
        [FromQuery] string? search = null,
        [FromQuery] int? page = null,
        [FromQuery] int? pageSize = null,
        [FromQuery] bool? all = null)
    {
        var (p, ps) = ParsePaging(page, pageSize, all);
        var effMadv = CurrentUser.VaiTro == Roles.LopTruong ? CurrentUser.MaDVPhamVi : madv;
        var ownMaqn = CurrentUser.VaiTro == Roles.QuanNhan ? (CurrentUser.MaQN ?? "__NONE__") : null;
        const string fromWhere = @"
            FROM dbo.DANGKYRANGOAI r
            INNER JOIN dbo.QUANNHAN q ON q.maqn = r.maqn
            INNER JOIN dbo.DONVI d ON d.madv = q.madv
            WHERE (@ownMaqn IS NULL OR r.maqn = @ownMaqn)
              AND (@tuNgay IS NULL OR r.ngaydk >= @tuNgay)
              AND (@denNgay IS NULL OR r.ngaydk <= @denNgay)
              AND (@madv IS NULL OR @madv = '' OR q.madv = @madv)
              AND (@tt IS NULL OR @tt = '' OR r.trangthai_luot = @tt)
              AND (@search IS NULL OR @search = '' OR q.hoten LIKE N'%' + @search + N'%' OR r.lydo LIKE N'%' + @search + N'%' OR d.tendv LIKE N'%' + @search + N'%' OR r.sothe LIKE N'%' + @search + N'%')";
        var paged = await _db.QueryPagedAsync(
            $"SELECT COUNT(*) {fromWhere}",
            $@"SELECT r.madkrn, r.maqn, q.hoten, q.capbac, q.madv, d.tendv AS lop,
                      r.sothe, r.ngaydk, r.lydo, r.tgdi, r.tghenve, r.tgve,
                      r.chihuyduyet, r.ghichu, r.trangthai_luot,
                      CASE WHEN r.tgdi IS NOT NULL AND r.tgve IS NULL AND r.tghenve < GETDATE() THEN 1 ELSE 0 END AS dangQuaGio
               {fromWhere}",
            "r.ngaydk DESC, r.madkrn DESC",
            new { ownMaqn, tuNgay, denNgay, madv = effMadv, tt = trangthai, search = search?.Trim() },
            p, ps);
        return OkPaged(paged);
    }

    [HttpGet("ra-ngoai/qua-gio")]
    public async Task<IActionResult> GetQuaGioChuaVe([FromQuery] int? page = null, [FromQuery] int? pageSize = null, [FromQuery] bool? all = null)
    {
        RequireRoles(Roles.CommandAndDuty);
        var (p, ps) = ParsePaging(page, pageSize, all);
        const string fromWhere = @"
            FROM dbo.DANGKYRANGOAI r
            INNER JOIN dbo.QUANNHAN q ON q.maqn = r.maqn
            INNER JOIN dbo.DONVI d ON d.madv = q.madv
            WHERE r.tgdi IS NOT NULL AND r.tgve IS NULL AND r.tghenve < GETDATE()";
        var paged = await _db.QueryPagedAsync(
            $"SELECT COUNT(*) {fromWhere}",
            $@"SELECT r.madkrn, r.maqn, q.hoten, q.capbac, d.tendv AS lop, r.sothe,
                      r.tgdi, r.tghenve, DATEDIFF(MINUTE, r.tghenve, GETDATE()) AS soPhutQuaGio, r.lydo
               {fromWhere}",
            "soPhutQuaGio DESC",
            null,
            p, ps);
        return OkPaged(paged, "Danh sách quân nhân quá giờ hẹn chưa về.");
    }

    [HttpGet("ra-ngoai/mb01")]
    public async Task<IActionResult> PrintMb01([FromQuery] DateTime? tuNgay = null, [FromQuery] DateTime? denNgay = null)
    {
        RequireRoles(Roles.CommandAndDuty);
        var from = tuNgay ?? DateTime.Today.AddDays(-30);
        var to = denNgay ?? DateTime.Today.AddDays(1);
        var rows = await _db.ExecuteSpAsync("dbo.sp_MB01_SoRaVaoDoanhTrai", new { TuNgay = from, DenNgay = to });
        return OkResult(rows, $"Kết xuất Sổ đăng ký ra vào doanh trại MB01 ({from:dd/MM/yyyy} - {to:dd/MM/yyyy}).");
    }

    [HttpPost("ra-ngoai")]
    public async Task<IActionResult> CreateRaNgoai([FromBody] CreateRaNgoaiDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Maqn) || string.IsNullOrWhiteSpace(dto.Lydo))
            throw AppException.BadRequest("Mã quân nhân và lý do ra ngoài là bắt buộc.");
        EnforceSelfScope(dto.Maqn.Trim());

        var madkrn = await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var soldier = await _audit.AssertSoldierAvailableAsync(conn, tx, dto.Maqn.Trim());
            EnforceUnitScope(soldier["madv"]?.ToString());

            // Kiểm tra chưa có đơn ra ngoài khác đang chờ duyệt hoặc đã duyệt chưa đi
            var pendingSame = await _db.ExecuteScalarAsync<int>(@"
                SELECT COUNT(*) FROM dbo.DANGKYRANGOAI
                WHERE maqn = @maqn AND tgve IS NULL AND ISNULL(trangthai_luot, N'') NOT IN (N'TU_CHOI', N'DA_VE')
                  AND ISNULL(ghichu, N'') <> N'Không duyệt'", new { maqn = dto.Maqn.Trim() }, conn, tx);
            if (pendingSame > 0)
                throw AppException.Conflict("Quân nhân này đã có một lượt đề xuất/đăng ký ra ngoài chưa hoàn tất.");

            var id = await _audit.NextCodeAsync(conn, tx, "DANGKYRANGOAI", "madkrn", "RN", 3);
            var isProposal = CurrentUser.VaiTro is Roles.LopTruong or Roles.QuanNhan;
            var status = isProposal ? "CHO_TRUC_BAN" : "CHO_DUYET";
            await _db.ExecuteAsync(@"
                INSERT INTO dbo.DANGKYRANGOAI
                    (madkrn, maqn, sothe, ngaydk, lydo, tgdi, tghenve, tgve, chihuyduyet, ghichu, trangthai_luot, maqn_dexuat, maqn_trucban)
                VALUES
                    (@id, @maqn, NULL, @ngaydk, @lydo, NULL, @tghenve, NULL, NULL, @ghichu, @status, @dexuat, @trucban)",
                new
                {
                    id,
                    maqn = dto.Maqn.Trim(),
                    ngaydk = (dto.Ngaydk ?? DateTime.Today).Date,
                    lydo = dto.Lydo.Trim(),
                    tghenve = dto.Tghenve,
                    ghichu = dto.Ghichu?.Trim(),
                    status,
                    dexuat = isProposal ? CurrentUser.MaQN : null,
                    trucban = CurrentUser.VaiTro == Roles.TrucBan ? CurrentUser.MaQN : null
                }, conn, tx);

            var actionCode = isProposal ? "02.01.01_DE_XUAT_RA_NGOAI" : "01.01.02_LAP_SO_MB01";
            await _audit.WriteAuditAsync(CurrentUser, actionCode, "DANGKYRANGOAI", id, $"Đăng ký ra ngoài cho {soldier["hoten"]}: {dto.Lydo}", conn, tx);
            return id;
        });

        return OkResult(new { madkrn }, CurrentUser.VaiTro == Roles.LopTruong
            ? "Đã gửi đề xuất ra ngoài cho Trực ban đại đội (02.01.01)."
            : "Đã ghi Sổ đăng ký ra vào doanh trại MB01 và trình Chỉ huy duyệt (01.01.02).");
    }

    [HttpPost("ra-ngoai/{madkrn}/trinh-duyet")]
    public async Task<IActionResult> TrinhDuyetRaNgoai(string madkrn)
    {
        RequireRoles(Roles.CommandAndDuty);
        var rows = await _db.ExecuteAsync(@"
            UPDATE dbo.DANGKYRANGOAI
            SET trangthai_luot = N'CHO_DUYET', maqn_trucban = @tb
            WHERE madkrn = @madkrn AND trangthai_luot = N'CHO_TRUC_BAN'",
            new { madkrn, tb = CurrentUser.MaQN });
        if (rows == 0) throw AppException.BadRequest("Lượt đăng ký không ở trạng thái chờ Trực ban tiếp nhận.");
        await _audit.WriteAuditAsync(CurrentUser, "01.01.02_TRINH_SO_MB01", "DANGKYRANGOAI", madkrn, "Trực ban kiểm tra và trình sổ cho Chỉ huy duyệt");
        return OkResult(new { madkrn }, "Đã ghi sổ MB01 và trình Trực chỉ huy phê duyệt (01.01.02).");
    }

    [HttpPost("ra-ngoai/{madkrn}/duyet")]
    public async Task<IActionResult> DuyetRaNgoai(string madkrn, [FromBody] DuyetDto dto)
    {
        // 03.01.03. Phê duyệt đăng ký ra ngoài
        RequireRoles(Roles.CommandOnly);
        await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var rec = await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.DANGKYRANGOAI WITH (UPDLOCK, HOLDLOCK) WHERE madkrn = @madkrn", new { madkrn }, conn, tx)
                ?? throw AppException.NotFound("Không tìm thấy lượt đăng ký ra ngoài.");
            if (rec["tgdi"] != null)
                throw AppException.Conflict("Quân nhân đã xuất phát, không thể đổi trạng thái phê duyệt.");

            if (dto.DongY)
            {
                await _audit.AssertSoldierAvailableAsync(conn, tx, rec["maqn"]!.ToString()!);
                await _db.ExecuteAsync(@"
                    UPDATE dbo.DANGKYRANGOAI
                    SET chihuyduyet = @ch, trangthai_luot = N'DA_DUYET', maqn_duyet = @maqn, tg_duyet = SYSDATETIME(), ghichu = @ghichu
                    WHERE madkrn = @madkrn",
                    new { madkrn, ch = CurrentUser.HoTen.Split('(')[0].Replace("Đại úy ", "").Replace("Thượng úy ", "").Trim(), maqn = CurrentUser.MaQN, ghichu = dto.Ghichu?.Trim() }, conn, tx);
            }
            else
            {
                await _db.ExecuteAsync(@"
                    UPDATE dbo.DANGKYRANGOAI
                    SET chihuyduyet = NULL, trangthai_luot = N'TU_CHOI', maqn_duyet = @maqn, tg_duyet = SYSDATETIME(),
                        ghichu = COALESCE(@ghichu, N'Không duyệt')
                    WHERE madkrn = @madkrn",
                    new { madkrn, maqn = CurrentUser.MaQN, ghichu = string.IsNullOrWhiteSpace(dto.Ghichu) ? "Không duyệt" : dto.Ghichu.Trim() }, conn, tx);
            }

            await _audit.WriteAuditAsync(CurrentUser, "03.01.03_DUYET_RA_NGOAI", "DANGKYRANGOAI", madkrn, dto.DongY ? "Đồng ý duyệt" : "Không duyệt", conn, tx);
            return true;
        });

        return OkResult(new { madkrn, dongY = dto.DongY }, dto.DongY ? "Đã phê duyệt đăng ký ra ngoài (03.01.03)." : "Đã từ chối đăng ký ra ngoài (03.01.03).");
    }

    [HttpPost("ra-ngoai/duyet-lo")]
    public async Task<IActionResult> DuyetLoRaNgoai([FromBody] DuyetLoDto dto)
    {
        // Xử lý duyệt theo lô tối ưu tốc độ nhập liệu (Mục 4.10)
        RequireRoles(Roles.CommandOnly);
        if (dto.Ids == null || dto.Ids.Count == 0)
            throw AppException.BadRequest("Danh sách mã lượt cần duyệt trống.");

        int count = 0;
        foreach (var id in dto.Ids)
        {
            await DuyetRaNgoai(id, new DuyetDto(dto.DongY, dto.Ghichu));
            count++;
        }
        return OkResult(new { processed = count }, $"Đã phê duyệt theo lô {count} lượt đăng ký.");
    }

    [HttpPost("ra-ngoai/{madkrn}/cap-the")]
    public async Task<IActionResult> CapTheRaNgoai(string madkrn, [FromBody] CapTheDto dto)
    {
        // 01.01.04. Cấp thẻ ra ngoài (Transaction 2 bảng: DANGKYRANGOAI + THERANGOAI)
        RequireRoles(Roles.CommandAndDuty);
        var tgdi = dto.Tgdi ?? DateTime.Now;

        await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var rec = await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.DANGKYRANGOAI WITH (UPDLOCK, HOLDLOCK) WHERE madkrn = @madkrn", new { madkrn }, conn, tx)
                ?? throw AppException.NotFound("Không tìm thấy lượt đăng ký.");
            if (rec["chihuyduyet"] == null)
                throw AppException.BadRequest("Lượt đăng ký chưa có Chỉ huy phê duyệt, không được cấp thẻ (Ràng buộc CK_DKRN_Duyet).");
            if (rec["tgdi"] != null)
                throw AppException.Conflict("Lượt đăng ký này đã được cấp thẻ và xuất phát trước đó.");

            await _audit.AssertSoldierAvailableAsync(conn, tx, rec["maqn"]!.ToString()!);

            string? sothe = string.IsNullOrWhiteSpace(dto.Sothe) ? null : dto.Sothe.Trim().ToUpperInvariant();
            if (!string.IsNullOrEmpty(sothe))
            {
                var card = await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.THERANGOAI WITH (UPDLOCK, HOLDLOCK) WHERE sothe = @sothe", new { sothe }, conn, tx)
                    ?? throw AppException.NotFound($"Không tồn tại thẻ ra ngoài số '{sothe}'.");
                if (!string.Equals(card["tinhtrang"]?.ToString(), "Sẵn sàng", StringComparison.OrdinalIgnoreCase))
                    throw AppException.Conflict($"Thẻ '{sothe}' hiện đang ở tình trạng '{card["tinhtrang"]}', không thể cấp.", "CARD_NOT_AVAILABLE");

                await _db.ExecuteAsync("UPDATE dbo.THERANGOAI SET tinhtrang = N'Đang cấp', cap_nhat_cuoi = SYSDATETIME() WHERE sothe = @sothe", new { sothe }, conn, tx);
            }

            if (Convert.ToDateTime(rec["tghenve"]) <= tgdi)
                throw AppException.BadRequest("Giờ hẹn về phải lớn hơn thời gian đi thực tế.");

            await _db.ExecuteAsync(@"
                UPDATE dbo.DANGKYRANGOAI
                SET sothe = @sothe, tgdi = @tgdi, trangthai_luot = N'DANG_VANG'
                WHERE madkrn = @madkrn", new { madkrn, sothe, tgdi }, conn, tx);

            await _audit.WriteAuditAsync(CurrentUser, "01.01.04_CAP_THE_RA_NGOAI", "DANGKYRANGOAI", madkrn, $"Cấp thẻ {sothe ?? "(Đi phép không thẻ)"} lúc {tgdi:HH:mm}", conn, tx);
            return true;
        });

        return OkResult(new { madkrn, sothe = dto.Sothe }, "Đã cấp thẻ và ghi nhận thời gian quân nhân ra ngoài (01.01.04).");
    }

    [HttpPost("ra-ngoai/{madkrn}/ghi-nhan-ve")]
    public async Task<IActionResult> GhiNhanVeRaNgoai(string madkrn, [FromBody] GhiNhanVeDto dto)
    {
        // 01.01.05. Ghi nhận quân nhân trở về & thu thẻ
        RequireRoles(Roles.CommandAndDuty);
        var tgve = dto.Tgve ?? DateTime.Now;

        var result = await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var rec = await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.DANGKYRANGOAI WITH (UPDLOCK, HOLDLOCK) WHERE madkrn = @madkrn", new { madkrn }, conn, tx)
                ?? throw AppException.NotFound("Không tìm thấy lượt đăng ký.");
            if (rec["tgdi"] == null)
                throw AppException.BadRequest("Quân nhân chưa được ghi nhận xuất phát.");
            if (rec["tgve"] != null)
                throw AppException.Conflict("Lượt ra ngoài này đã được ghi nhận trở về trước đó.");

            var tgdi = Convert.ToDateTime(rec["tgdi"]);
            if (tgve < tgdi)
                throw AppException.BadRequest("Thời gian về phải lớn hơn hoặc bằng thời gian đi (CK_DKRN_Ve).");

            var sotheCap = rec["sothe"]?.ToString();
            if (!string.IsNullOrEmpty(sotheCap))
            {
                if (!string.IsNullOrWhiteSpace(dto.SotheTra) && !string.Equals(sotheCap, dto.SotheTra.Trim(), StringComparison.OrdinalIgnoreCase))
                    throw AppException.BadRequest($"Số thẻ trả ({dto.SotheTra}) không khớp với số thẻ đã cấp ({sotheCap})! Yêu cầu xác minh (01.01.05).");

                await _db.ExecuteAsync("UPDATE dbo.THERANGOAI SET tinhtrang = N'Sẵn sàng', cap_nhat_cuoi = SYSDATETIME() WHERE sothe = @sothe",
                    new { sothe = sotheCap }, conn, tx);
            }

            var tghenve = Convert.ToDateTime(rec["tghenve"]);
            var veMuon = tgve > tghenve;
            var ghichu = veMuon
                ? (string.IsNullOrWhiteSpace(dto.Ghichu) ? "Về muộn" : $"Về muộn - {dto.Ghichu.Trim()}")
                : dto.Ghichu?.Trim() ?? rec["ghichu"]?.ToString();

            await _db.ExecuteAsync(@"
                UPDATE dbo.DANGKYRANGOAI
                SET tgve = @tgve, ghichu = @ghichu, trangthai_luot = N'DA_VE'
                WHERE madkrn = @madkrn", new { madkrn, tgve, ghichu }, conn, tx);

            await _audit.WriteAuditAsync(CurrentUser, "01.01.05_GHI_NHAN_VE", "DANGKYRANGOAI", madkrn,
                $"Thu thẻ {sotheCap ?? "-"}, về lúc {tgve:HH:mm}" + (veMuon ? " [VỀ MUỘN]" : ""), conn, tx);
            return new { madkrn, veMuon, sotheThu = sotheCap };
        });

        return OkResult(result, result.veMuon
            ? "Đã thu thẻ và ghi nhận trở về — CẢNH BÁO: Quân nhân VỀ MUỘN so với giờ hẹn, đã đánh dấu báo cáo Trực chỉ huy!"
            : "Đã thu thẻ ra ngoài và ghi nhận quân nhân trở về đúng giờ (01.01.05).");
    }

    // ========================================================================
    // QT02. QUẢN LÝ QUÂN NHÂN KHÁM CHỮA BỆNH (MB02)
    // Bao gồm: 02.02.01, 01.02.02, 03.02.03, 01.02.04, 01.02.05, 01.02.06
    // ========================================================================
    [HttpGet("kham-benh")]
    public async Task<IActionResult> GetKhamBenh(
        [FromQuery] DateTime? tuNgay = null,
        [FromQuery] DateTime? denNgay = null,
        [FromQuery] string? madv = null,
        [FromQuery] string? search = null,
        [FromQuery] int? page = null,
        [FromQuery] int? pageSize = null,
        [FromQuery] bool? all = null)
    {
        var (p, ps) = ParsePaging(page, pageSize, all);
        var effMadv = CurrentUser.VaiTro == Roles.LopTruong ? CurrentUser.MaDVPhamVi : madv;
        var ownMaqn = CurrentUser.VaiTro == Roles.QuanNhan ? (CurrentUser.MaQN ?? "__NONE__") : null;
        const string fromWhere = @"
            FROM dbo.DANGKYKHAMBENH k
            INNER JOIN dbo.QUANNHAN q ON q.maqn = k.maqn
            INNER JOIN dbo.DONVI d ON d.madv = q.madv
            WHERE (@ownMaqn IS NULL OR k.maqn = @ownMaqn)
              AND (@tuNgay IS NULL OR k.ngaykham >= @tuNgay)
              AND (@denNgay IS NULL OR k.ngaykham <= @denNgay)
              AND (@madv IS NULL OR @madv = '' OR q.madv = @madv)
              AND (@search IS NULL OR @search = '' OR q.hoten LIKE N'%' + @search + N'%' OR d.tendv LIKE N'%' + @search + N'%' OR k.noi_dieu_tri LIKE N'%' + @search + N'%')";
        var paged = await _db.QueryPagedAsync(
            $"SELECT COUNT(*) {fromWhere}",
            $@"SELECT k.makb, k.maqn, q.hoten, q.capbac, q.madv, d.tendv AS donvi,
                      k.ngaykham, k.canbenh, k.canbenh_enc, k.chihuyduyet,
                      k.ketluanqy, k.ketluanqy_enc, k.tgvao, k.tgra,
                      k.trangthai_luot, k.muc_riengtu, k.noi_dieu_tri
               {fromWhere}",
            "k.ngaykham DESC, k.makb DESC",
            new { ownMaqn, tuNgay, denNgay, madv = effMadv, search = search?.Trim() },
            p, ps);

        foreach (var r in paged.Items)
        {
            var plainCb = _security.DecryptField(r["canbenh_enc"]?.ToString()) ?? r["canbenh"]?.ToString();
            var plainKl = _security.DecryptField(r["ketluanqy_enc"]?.ToString()) ?? r["ketluanqy"]?.ToString();
            var mucRt = r["muc_riengtu"]?.ToString();
            var owner = r["maqn"]?.ToString();
            r["canbenh"] = SecurityService.MaskMedicalText(plainCb, mucRt, CurrentUser.VaiTro, CurrentUser.MaQN, owner);
            r["ketluanqy"] = SecurityService.MaskMedicalText(plainKl, mucRt, CurrentUser.VaiTro, CurrentUser.MaQN, owner);
            r.Remove("canbenh_enc");
            r.Remove("ketluanqy_enc");
        }
        return OkPaged(paged);
    }

    [HttpGet("kham-benh/mb02")]
    public async Task<IActionResult> PrintMb02([FromQuery] DateTime? tuNgay = null, [FromQuery] DateTime? denNgay = null)
    {
        RequireRoles(Roles.CommandAndDuty);
        var from = tuNgay ?? DateTime.Today.AddDays(-60);
        var to = denNgay ?? DateTime.Today.AddDays(1);
        var rows = await _db.ExecuteSpAsync("dbo.sp_MB02_SoKhamChuaBenh", new { TuNgay = from, DenNgay = to });
        return OkResult(rows, "Kết xuất Sổ khám chữa bệnh MB02.");
    }

    [HttpPost("kham-benh")]
    public async Task<IActionResult> CreateKhamBenh([FromBody] CreateKhamBenhDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Maqn) || string.IsNullOrWhiteSpace(dto.Canbenh))
            throw AppException.BadRequest("Mã quân nhân và căn bệnh/triệu chứng là bắt buộc.");
        EnforceSelfScope(dto.Maqn.Trim());

        var makb = await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var soldier = await _audit.AssertSoldierAvailableAsync(conn, tx, dto.Maqn.Trim());
            EnforceUnitScope(soldier["madv"]?.ToString());

            var id = await _audit.NextCodeAsync(conn, tx, "DANGKYKHAMBENH", "makb", "KB", 3);
            var mucRt = string.IsNullOrWhiteSpace(dto.MucRiengtu) ? "THONG_THUONG" : dto.MucRiengtu.Trim();
            var cbDisplay = mucRt == "NHAY_CAM" ? "Bệnh lý cá nhân (Đã mã hóa bảo vệ)" : dto.Canbenh.Trim();

            await _db.ExecuteAsync(@"
                INSERT INTO dbo.DANGKYKHAMBENH
                    (makb, maqn, ngaykham, canbenh, canbenh_enc, muc_riengtu, trangthai_luot, maqn_dexuat, maqn_trucban)
                VALUES
                    (@id, @maqn, @ngay, @cb, @cbEnc, @mucRt, N'CHO_DUYET', @dexuat, @trucban)",
                new
                {
                    id,
                    maqn = dto.Maqn.Trim(),
                    ngay = (dto.Ngaykham ?? DateTime.Today).Date,
                    cb = cbDisplay,
                    cbEnc = _security.EncryptField(dto.Canbenh.Trim()),
                    mucRt,
                    dexuat = CurrentUser.VaiTro == Roles.LopTruong ? CurrentUser.MaQN : null,
                    trucban = CurrentUser.VaiTro == Roles.TrucBan ? CurrentUser.MaQN : null
                }, conn, tx);

            await _audit.WriteAuditAsync(CurrentUser, "01.02.02_LAP_SO_MB02", "DANGKYKHAMBENH", id, $"Đăng ký đi khám cho {soldier["hoten"]}", conn, tx);
            return id;
        });

        return OkResult(new { makb }, "Đã lập đăng ký khám chữa bệnh MB02 và trình Chỉ huy duyệt.");
    }

    [HttpPost("kham-benh/{makb}/duyet")]
    public async Task<IActionResult> DuyetKhamBenh(string makb, [FromBody] DuyetDto dto)
    {
        // 03.02.03. Duyệt quân nhân đi khám chữa bệnh (từ khi duyệt bắt đầu tính vắng)
        RequireRoles(Roles.CommandOnly);
        await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var rec = await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.DANGKYKHAMBENH WITH (UPDLOCK, HOLDLOCK) WHERE makb = @makb", new { makb }, conn, tx)
                ?? throw AppException.NotFound("Không tìm thấy lượt khám bệnh.");

            if (dto.DongY)
            {
                await _audit.AssertSoldierAvailableAsync(conn, tx, rec["maqn"]!.ToString()!);
                var tenCh = CurrentUser.HoTen.Split('(')[0].Replace("Đại úy ", "").Replace("Thượng úy ", "").Trim();
                await _db.ExecuteAsync(@"
                    UPDATE dbo.DANGKYKHAMBENH
                    SET chihuyduyet = @ch, trangthai_luot = N'DANG_VANG', maqn_duyet = @maqn, tg_duyet = SYSDATETIME()
                    WHERE makb = @makb", new { makb, ch = tenCh, maqn = CurrentUser.MaQN }, conn, tx);
            }
            else
            {
                await _db.ExecuteAsync(@"
                    UPDATE dbo.DANGKYKHAMBENH
                    SET chihuyduyet = NULL, trangthai_luot = N'TU_CHOI', maqn_duyet = @maqn, tg_duyet = SYSDATETIME(), ketluanqy = @lydo
                    WHERE makb = @makb", new { makb, maqn = CurrentUser.MaQN, lydo = dto.Ghichu ?? "Không duyệt" }, conn, tx);
            }

            await _audit.WriteAuditAsync(CurrentUser, "03.02.03_DUYET_KHAM_BENH", "DANGKYKHAMBENH", makb, dto.DongY ? "Duyệt đi khám" : "Từ chối khám", conn, tx);
            return true;
        });

        return OkResult(new { makb, dongY = dto.DongY }, dto.DongY ? "Đã duyệt cho quân nhân đi khám quân y (03.02.03)." : "Đã từ chối đề nghị đi khám.");
    }

    [HttpPost("kham-benh/{makb}/ket-luan")]
    public async Task<IActionResult> GhiKetLuanQuanY(string makb, [FromBody] KetLuanQuanYDto dto)
    {
        // 01.02.04. Ghi nhận kết luận của quân y
        RequireRoles(Roles.CommandAndDuty);
        var rec = await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.DANGKYKHAMBENH WHERE makb = @makb", new { makb })
            ?? throw AppException.NotFound("Không tìm thấy lượt khám.");
        if (rec["chihuyduyet"] == null)
            throw AppException.BadRequest("Lượt khám chưa được Chỉ huy duyệt.");

        var mucRt = rec["muc_riengtu"]?.ToString();
        var klDisplay = mucRt == "NHAY_CAM" ? "Kết luận y tế bảo mật (Đã mã hóa)" : dto.Ketluanqy.Trim();
        var tgvao = dto.PhaiDieuTri ? (dto.Tgvao ?? DateTime.Now) : (DateTime?)null;
        var noiDt = dto.PhaiDieuTri ? (dto.NoiDieuTri ?? "BENH_XA") : "QUAN_Y";

        await _db.ExecuteAsync(@"
            UPDATE dbo.DANGKYKHAMBENH
            SET ketluanqy = @kl, ketluanqy_enc = @klEnc, tgvao = @tgvao, noi_dieu_tri = @noiDt
            WHERE makb = @makb",
            new { makb, kl = klDisplay, klEnc = _security.EncryptField(dto.Ketluanqy.Trim()), tgvao, noiDt });

        await _audit.WriteAuditAsync(CurrentUser, "01.02.04_GHI_KET_LUAN_QY", "DANGKYKHAMBENH", makb, dto.PhaiDieuTri ? $"Nhập viện điều trị ({noiDt})" : "Không phải nằm viện");
        return OkResult(new { makb, phaiDieuTri = dto.PhaiDieuTri }, dto.PhaiDieuTri
            ? "Đã ghi kết luận quân y và thời gian vào bệnh xá/bệnh viện (01.02.04)."
            : "Đã ghi kết luận quân y (cấp thuốc, chờ ghi nhận về đơn vị 01.02.05).");
    }

    [HttpPost("kham-benh/{makb}/ra-vien")]
    public async Task<IActionResult> GhiNhanRaVienHoacVeDonVi(string makb, [FromBody] RaVienDto dto)
    {
        // 01.02.05 (Khám xong trở về) & 01.02.06 (Ra bệnh xá, bệnh viện)
        RequireRoles(Roles.CommandAndDuty);
        var rec = await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.DANGKYKHAMBENH WHERE makb = @makb", new { makb })
            ?? throw AppException.NotFound("Không tìm thấy lượt khám.");
        var tgra = dto.Tgra ?? DateTime.Now;
        if (rec["tgvao"] != null && tgra < Convert.ToDateTime(rec["tgvao"]))
            throw AppException.BadRequest("Thời gian ra viện phải lớn hơn hoặc bằng thời gian vào viện (CK_DKKB_Ra).");

        await _db.ExecuteAsync("UPDATE dbo.DANGKYKHAMBENH SET tgra = @tgra, trangthai_luot = N'DA_VE' WHERE makb = @makb", new { makb, tgra });
        var code = rec["tgvao"] != null ? "01.02.06_RA_BENH_VIEN" : "01.02.05_KHAM_XONG_TRO_VE";
        await _audit.WriteAuditAsync(CurrentUser, code, "DANGKYKHAMBENH", makb, $"Quân nhân trở lại đơn vị lúc {tgra:yyyy-MM-dd HH:mm}");
        return OkResult(new { makb, tgra }, "Đã ghi nhận quân nhân trở lại đơn vị có mặt.");
    }

    // ========================================================================
    // QT03. QUẢN LÝ QUÂN NHÂN TIẾP KHÁCH (MB03)
    // Bao gồm: 02.03.01, 01.03.02, 03.03.03, 01.03.04, 01.03.05
    // ========================================================================
    [HttpGet("tiep-khach")]
    public async Task<IActionResult> GetTiepKhach(
        [FromQuery] DateTime? tuNgay = null,
        [FromQuery] DateTime? denNgay = null,
        [FromQuery] string? madv = null,
        [FromQuery] string? search = null,
        [FromQuery] int? page = null,
        [FromQuery] int? pageSize = null,
        [FromQuery] bool? all = null)
    {
        var (p, ps) = ParsePaging(page, pageSize, all);
        var effMadv = CurrentUser.VaiTro == Roles.LopTruong ? CurrentUser.MaDVPhamVi : madv;
        var ownMaqn = CurrentUser.VaiTro == Roles.QuanNhan ? (CurrentUser.MaQN ?? "__NONE__") : null;
        const string fromWhere = @"
            FROM dbo.DANGKYTIEPKHACH t
            INNER JOIN dbo.QUANNHAN q ON q.maqn = t.maqn
            INNER JOIN dbo.DONVI d ON d.madv = q.madv
            WHERE (@ownMaqn IS NULL OR t.maqn = @ownMaqn)
              AND (@tuNgay IS NULL OR t.ngaytiep >= @tuNgay)
              AND (@denNgay IS NULL OR t.ngaytiep <= @denNgay)
              AND (@madv IS NULL OR @madv = '' OR q.madv = @madv)
              AND (@search IS NULL OR @search = '' OR q.hoten LIKE N'%' + @search + N'%' OR t.ten_khach LIKE N'%' + @search + N'%' OR t.vitri LIKE N'%' + @search + N'%' OR d.tendv LIKE N'%' + @search + N'%')";
        var paged = await _db.QueryPagedAsync(
            $"SELECT COUNT(*) {fromWhere}",
            $@"SELECT t.matk, t.maqn, q.hoten, q.capbac, q.madv, d.tendv AS lop,
                      t.ngaytiep, t.giodi, t.giove, t.vitri, t.quanhe, t.ten_khach,
                      t.gio_hen_ketthuc, t.chihuyduyet, t.trangthai_luot, t.ghichu
               {fromWhere}",
            "t.ngaytiep DESC, t.matk DESC",
            new { ownMaqn, tuNgay, denNgay, madv = effMadv, search = search?.Trim() },
            p, ps);
        return OkPaged(paged);
    }

    [HttpGet("tiep-khach/mb03")]
    public async Task<IActionResult> PrintMb03([FromQuery] DateTime? tuNgay = null, [FromQuery] DateTime? denNgay = null)
    {
        RequireRoles(Roles.CommandAndDuty);
        var from = tuNgay ?? DateTime.Today.AddDays(-30);
        var to = denNgay ?? DateTime.Today.AddDays(1);
        var rows = await _db.ExecuteSpAsync("dbo.sp_MB03_SoTiepKhach", new { TuNgay = from, DenNgay = to });
        return OkResult(rows, "Kết xuất Sổ tiếp khách MB03.");
    }

    [HttpPost("tiep-khach")]
    public async Task<IActionResult> CreateTiepKhach([FromBody] CreateTiepKhachDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Maqn) || string.IsNullOrWhiteSpace(dto.Vitri) || string.IsNullOrWhiteSpace(dto.Quanhe))
            throw AppException.BadRequest("Thiếu vị trí tiếp khách hoặc quan hệ của khách với quân nhân (ràng buộc 01.03.02).");
        EnforceSelfScope(dto.Maqn.Trim());

        var matk = await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var soldier = await _audit.AssertSoldierAvailableAsync(conn, tx, dto.Maqn.Trim());
            EnforceUnitScope(soldier["madv"]?.ToString());

            var id = await _audit.NextCodeAsync(conn, tx, "DANGKYTIEPKHACH", "matk", "TK", 3);
            TimeSpan? gioHen = TimeSpan.TryParse(dto.GioHenKetthuc, out var parsedTs) ? parsedTs : new TimeSpan(17, 0, 0);

            await _db.ExecuteAsync(@"
                INSERT INTO dbo.DANGKYTIEPKHACH
                    (matk, maqn, ngaytiep, giodi, giove, vitri, quanhe, ten_khach, gio_hen_ketthuc, trangthai_luot, maqn_dexuat, maqn_trucban)
                VALUES
                    (@id, @maqn, @ngay, NULL, NULL, @vitri, @quanhe, @tenkhach, @giohen, N'CHO_DUYET', @dexuat, @trucban)",
                new
                {
                    id,
                    maqn = dto.Maqn.Trim(),
                    ngay = (dto.Ngaytiep ?? DateTime.Today).Date,
                    vitri = dto.Vitri.Trim(),
                    quanhe = dto.Quanhe.Trim(),
                    tenkhach = dto.TenKhach?.Trim(),
                    giohen = gioHen,
                    dexuat = CurrentUser.VaiTro == Roles.LopTruong ? CurrentUser.MaQN : null,
                    trucban = CurrentUser.VaiTro == Roles.TrucBan ? CurrentUser.MaQN : null
                }, conn, tx);

            await _audit.WriteAuditAsync(CurrentUser, "01.03.02_LAP_SO_MB03", "DANGKYTIEPKHACH", id, $"Đăng ký tiếp khách ({dto.Quanhe}) cho {soldier["hoten"]}", conn, tx);
            return id;
        });

        return OkResult(new { matk }, "Đã lập đăng ký tiếp khách MB03 và trình Chỉ huy phê duyệt.");
    }

    [HttpPost("tiep-khach/{matk}/duyet")]
    public async Task<IActionResult> DuyetTiepKhach(string matk, [FromBody] DuyetDto dto)
    {
        // 03.03.03. Phê duyệt tiếp khách
        RequireRoles(Roles.CommandOnly);
        var tenCh = CurrentUser.HoTen.Split('(')[0].Replace("Đại úy ", "").Replace("Thượng úy ", "").Trim();
        var rows = await _db.ExecuteAsync(@"
            UPDATE dbo.DANGKYTIEPKHACH
            SET chihuyduyet = @ch, trangthai_luot = @tt, maqn_duyet = @maqn, tg_duyet = SYSDATETIME(), ghichu = @ghichu
            WHERE matk = @matk AND giodi IS NULL",
            new
            {
                matk,
                ch = dto.DongY ? tenCh : null,
                tt = dto.DongY ? "DA_DUYET" : "TU_CHOI",
                maqn = CurrentUser.MaQN,
                ghichu = dto.DongY ? dto.Ghichu : (dto.Ghichu ?? "Không duyệt")
            });
        if (rows == 0) throw AppException.BadRequest("Không tìm thấy lượt tiếp khách chờ duyệt.");
        await _audit.WriteAuditAsync(CurrentUser, "03.03.03_DUYET_TIEP_KHACH", "DANGKYTIEPKHACH", matk, dto.DongY ? "Đồng ý" : "Từ chối");
        return OkResult(new { matk, dongY = dto.DongY }, dto.DongY ? "Đã phê duyệt tiếp khách (03.03.03)." : "Đã từ chối tiếp khách.");
    }

    [HttpPost("tiep-khach/{matk}/bat-dau")]
    public async Task<IActionResult> BatDauTiepKhach(string matk, [FromBody] GioTiepKhachDto dto)
    {
        // 01.03.04. Ghi nhận quân nhân đi tiếp khách
        RequireRoles(Roles.CommandAndDuty);
        var giodi = TimeSpan.TryParse(dto.Gio, out var ts) ? ts : new TimeSpan(DateTime.Now.Hour, DateTime.Now.Minute, 0);

        await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var rec = await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.DANGKYTIEPKHACH WITH (UPDLOCK, HOLDLOCK) WHERE matk = @matk", new { matk }, conn, tx)
                ?? throw AppException.NotFound("Không tìm thấy lượt tiếp khách.");
            if (rec["chihuyduyet"] == null)
                throw AppException.BadRequest("Lượt tiếp khách chưa được Chỉ huy phê duyệt.");
            if (rec["giodi"] != null)
                throw AppException.Conflict("Quân nhân đã bắt đầu tiếp khách trước đó.");

            await _audit.AssertSoldierAvailableAsync(conn, tx, rec["maqn"]!.ToString()!);
            await _db.ExecuteAsync("UPDATE dbo.DANGKYTIEPKHACH SET giodi = @giodi, trangthai_luot = N'DANG_VANG' WHERE matk = @matk",
                new { matk, giodi }, conn, tx);
            await _audit.WriteAuditAsync(CurrentUser, "01.03.04_DI_TIEP_KHACH", "DANGKYTIEPKHACH", matk, $"Bắt đầu tiếp khách lúc {giodi:hh\\:mm}", conn, tx);
            return true;
        });

        return OkResult(new { matk, giodi = giodi.ToString(@"hh\:mm") }, "Đã ghi nhận quân nhân đi tiếp khách tại vị trí quy định (01.03.04).");
    }

    [HttpPost("tiep-khach/{matk}/ket-thuc")]
    public async Task<IActionResult> KetThucTiepKhach(string matk, [FromBody] GioTiepKhachDto dto)
    {
        // 01.03.05. Ghi nhận quân nhân tiếp khách trở về
        RequireRoles(Roles.CommandAndDuty);
        var rec = await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.DANGKYTIEPKHACH WHERE matk = @matk", new { matk })
            ?? throw AppException.NotFound("Không tìm thấy lượt tiếp khách.");
        if (rec["giodi"] == null)
            throw AppException.BadRequest("Chưa ghi nhận giờ đi tiếp khách.");

        var giodi = TimeSpan.Parse(rec["giodi"]!.ToString()!);
        var giove = TimeSpan.TryParse(dto.Gio, out var ts) ? ts : new TimeSpan(DateTime.Now.Hour, DateTime.Now.Minute, 0);
        if (giove <= giodi)
            throw AppException.BadRequest("Giờ về phải lớn hơn giờ đi tiếp khách (CK_DKTK_Ve).");

        var quaGio = rec["gio_hen_ketthuc"] != null && giove > TimeSpan.Parse(rec["gio_hen_ketthuc"]!.ToString()!);
        var ghichu = quaGio ? "Quá thời gian tiếp khách quy định - Đã nhắc nhở" : rec["ghichu"]?.ToString();

        await _db.ExecuteAsync("UPDATE dbo.DANGKYTIEPKHACH SET giove = @giove, trangthai_luot = N'DA_VE', ghichu = @ghichu WHERE matk = @matk",
            new { matk, giove, ghichu });
        await _audit.WriteAuditAsync(CurrentUser, "01.03.05_TIEP_KHACH_VE", "DANGKYTIEPKHACH", matk, $"Kết thúc tiếp khách lúc {giove:hh\\:mm}" + (quaGio ? " [QUÁ GIỜ]" : ""));
        return OkResult(new { matk, quaGio }, quaGio
            ? "Đã ghi nhận trở về — CẢNH BÁO: Quá thời gian tiếp khách cho phép, hệ thống đã lưu nhắc nhở báo cáo Trực chỉ huy!"
            : "Đã ghi nhận quân nhân tiếp khách trở về đúng giờ (01.03.05).");
    }
}
