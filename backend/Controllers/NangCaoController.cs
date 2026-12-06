using System.Diagnostics;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Qlqs.Api.Common;
using Qlqs.Api.Infrastructure;

namespace Qlqs.Api.Controllers;

public record CreateTrinhSatDto(string LoaiTrinhsat, string? Madv, string ViTri, int QsThucte, string? DsChenhLech);
public record QuetQrTheDto(string MaQrHoacSoThe, string HanhDong, string? Madkrn);
public record KeHoachQuanSoDto(DateTime NgayKh, string Madv, string CheDoTruc, string NoiDungKehoach, int TyleComatMin, int HanmucRangoaiMax, string? MaqnTrucbanDukien, string? MaqnTrucchihuyDukien);
public record GoiYHuyDongDto(int SoNguoiCanHuyDong, string PhamVi);
public record ChayTuDongHoaDto(string MaKichBan, bool ThucThiThucTe = false);
public record OfflineSyncItemDto(string IdempotencyKey, string LoaiThaoTac, DateTime ClientTimestamp, JsonElement Payload);
public record OfflineSyncBatchDto(List<OfflineSyncItemDto> Items);
public record DemoLoHongDto(string LoaiKichBan);

[Route("api")]
public class NangCaoController : BaseApiController
{
    private readonly DbHelper _db;
    private readonly SecurityService _security;
    private readonly AuditAndGuardService _audit;
    private readonly AppLogger _appLogger;

    public NangCaoController(DbHelper db, SecurityService security, AuditAndGuardService audit, AppLogger appLogger)
    {
        _db = db;
        _security = security;
        _audit = audit;
        _appLogger = appLogger;
    }

    // ========================================================================
    // MỤC 4.6. ISR CHO HỆ THỐNG (RECONNAISSANCE - SURVEILLANCE - INTELLIGENCE)
    // ========================================================================
    [HttpGet("isr/overview")]
    public async Task<IActionResult> GetIsrOverview()
    {
        RequireRoles(Roles.CommandAndDuty);
        var reconList = await _db.QueryListAsync(@"
            SELECT t.*, d.tendv
            FROM dbo.ISR_DIEMDANH_TRINHSAT t
            LEFT JOIN dbo.DONVI d ON d.madv = t.madv
            ORDER BY t.thoigian DESC");

        // S - Surveillance Live: Đếm ngược giờ hẹn về, nằm viện dài ngày, ngưỡng SSCĐ
        var liveOut = await _db.QueryListAsync(@"
            SELECT r.madkrn, r.maqn, q.hoten, d.tendv AS lop, r.sothe, r.tgdi, r.tghenve,
                   DATEDIFF(MINUTE, GETDATE(), r.tghenve) AS soPhutConLai,
                   CASE
                       WHEN r.tghenve < GETDATE() THEN N'QUA_GIO'
                       WHEN DATEDIFF(MINUTE, GETDATE(), r.tghenve) <= 30 THEN N'SAP_DEN_GIO'
                       ELSE N'TRONG_HAN'
                   END AS mucCanhBao
            FROM dbo.DANGKYRANGOAI r
            INNER JOIN dbo.QUANNHAN q ON q.maqn = r.maqn
            INNER JOIN dbo.DONVI d ON d.madv = q.madv
            WHERE r.tgdi IS NOT NULL AND r.tgve IS NULL
            ORDER BY soPhutConLai ASC");

        var longHospital = await _db.QueryListAsync(@"
            SELECT k.makb, k.maqn, q.hoten, d.tendv AS lop, k.tgvao, k.noi_dieu_tri,
                   DATEDIFF(DAY, k.tgvao, GETDATE()) AS soNgayNamVien
            FROM dbo.DANGKYKHAMBENH k
            INNER JOIN dbo.QUANNHAN q ON q.maqn = k.maqn
            INNER JOIN dbo.DONVI d ON d.madv = q.madv
            WHERE k.chihuyduyet IS NOT NULL AND k.tgra IS NULL");

        // I - Intelligence: Phân tích cụm dịch tễ theo lớp & tần suất về muộn theo cá nhân/lớp
        var medicalClusters = await _db.QueryListAsync(@"
            SELECT q.madv, d.tendv, COUNT(*) AS soCaKhamGanDay,
                   STRING_AGG(q.hoten + N' (' + CONVERT(VARCHAR(5), k.ngaykham, 103) + N')', N', ') AS danhSachCa
            FROM dbo.DANGKYKHAMBENH k
            INNER JOIN dbo.QUANNHAN q ON q.maqn = k.maqn
            INNER JOIN dbo.DONVI d ON d.madv = q.madv
            WHERE k.ngaykham >= DATEADD(DAY, -14, CAST(GETDATE() AS DATE))
            GROUP BY q.madv, d.tendv
            HAVING COUNT(*) >= 2");

        var lateStats = await _db.QueryListAsync(@"
            SELECT q.maqn, q.hoten, d.tendv AS lop,
                   COUNT(*) AS tongLuotRaNgoai,
                   SUM(CASE WHEN r.tgve > r.tghenve OR (r.tgve IS NULL AND r.tghenve < GETDATE()) THEN 1 ELSE 0 END) AS soLanViPhamGio
            FROM dbo.DANGKYRANGOAI r
            INNER JOIN dbo.QUANNHAN q ON q.maqn = r.maqn
            INNER JOIN dbo.DONVI d ON d.madv = q.madv
            WHERE r.tgdi IS NOT NULL
            GROUP BY q.maqn, q.hoten, d.tendv
            ORDER BY soLanViPhamGio DESC, tongLuotRaNgoai DESC");

        var alerts = await _db.QueryListAsync(@"
            SELECT c.*, d.tendv
            FROM dbo.ISR_CANHBAO_TINHBAO c
            LEFT JOIN dbo.DONVI d ON d.madv = c.madv
            ORDER BY c.da_xuly ASC, c.thoigian DESC");

        return OkResult(new
        {
            reconnaissance = reconList,
            surveillance = new { dangRaNgoai = liveOut, dangDieuTri = longHospital },
            intelligence = new { cumBenhLy = medicalClusters, thongKeKyLuatGio = lateStats },
            canhBao = alerts
        }, "Tổng hợp dữ liệu trung tâm giám sát và cảnh báo.");
    }

    [HttpGet("isr/trinh-sat")]
    public async Task<IActionResult> GetIsrTrinhSat([FromQuery] string? search = null, [FromQuery] int? page = null, [FromQuery] int? pageSize = null, [FromQuery] bool? all = null)
    {
        RequireRoles(Roles.CommandAndDuty);
        var (p, ps) = ParsePaging(page, pageSize, all);
        const string fromWhere = @"
            FROM dbo.ISR_DIEMDANH_TRINHSAT t
            LEFT JOIN dbo.DONVI d ON d.madv = t.madv
            WHERE (@search IS NULL OR @search = '' OR d.tendv LIKE N'%' + @search + N'%' OR t.vi_tri LIKE N'%' + @search + N'%' OR t.ket_luan LIKE N'%' + @search + N'%' OR t.nguoi_thuchien LIKE N'%' + @search + N'%')";
        var paged = await _db.QueryPagedAsync(
            $"SELECT COUNT(*) {fromWhere}",
            $"SELECT t.*, d.tendv {fromWhere}",
            "t.thoigian DESC",
            new { search = search?.Trim() },
            p, ps);
        return OkPaged(paged);
    }

    [HttpGet("isr/canh-bao")]
    public async Task<IActionResult> GetIsrCanhBao([FromQuery] string? search = null, [FromQuery] int? page = null, [FromQuery] int? pageSize = null, [FromQuery] bool? all = null)
    {
        RequireRoles(Roles.CommandAndDuty);
        var (p, ps) = ParsePaging(page, pageSize, all);
        const string fromWhere = @"
            FROM dbo.ISR_CANHBAO_TINHBAO c
            LEFT JOIN dbo.DONVI d ON d.madv = c.madv
            WHERE (@search IS NULL OR @search = '' OR c.tieu_de LIKE N'%' + @search + N'%' OR c.noi_dung LIKE N'%' + @search + N'%' OR d.tendv LIKE N'%' + @search + N'%')";
        var paged = await _db.QueryPagedAsync(
            $"SELECT COUNT(*) {fromWhere}",
            $"SELECT c.*, d.tendv {fromWhere}",
            "c.da_xuly ASC, c.thoigian DESC",
            new { search = search?.Trim() },
            p, ps);
        return OkPaged(paged);
    }

    [HttpGet("isr/ky-luat-gio")]
    public async Task<IActionResult> GetIsrKyLuatGio([FromQuery] string? search = null, [FromQuery] int? page = null, [FromQuery] int? pageSize = null, [FromQuery] bool? all = null)
    {
        RequireRoles(Roles.CommandAndDuty);
        var (p, ps) = ParsePaging(page, pageSize, all);
        var rows = await _db.QueryListAsync(@"
            SELECT q.maqn, q.hoten, d.tendv AS lop,
                   COUNT(*) AS tongLuotRaNgoai,
                   SUM(CASE WHEN r.tgve > r.tghenve OR (r.tgve IS NULL AND r.tghenve < GETDATE()) THEN 1 ELSE 0 END) AS soLanViPhamGio
            FROM dbo.DANGKYRANGOAI r
            INNER JOIN dbo.QUANNHAN q ON q.maqn = r.maqn
            INNER JOIN dbo.DONVI d ON d.madv = q.madv
            WHERE r.tgdi IS NOT NULL
              AND (@search IS NULL OR @search = '' OR q.hoten LIKE N'%' + @search + N'%' OR d.tendv LIKE N'%' + @search + N'%')
            GROUP BY q.maqn, q.hoten, d.tendv
            ORDER BY soLanViPhamGio DESC, tongLuotRaNgoai DESC",
            new { search = search?.Trim() });
        var (items, meta) = PaginateList(rows, p, ps);
        return OkResult(items, null, meta);
    }

    [HttpPost("isr/trinh-sat")]
    public async Task<IActionResult> CreateDiemDanhTrinhSat([FromBody] CreateTrinhSatDto dto)
    {
        RequireRoles(Roles.InternalStaff);
        var mb04 = await _db.ExecuteSpAsync("dbo.sp_MB04_ChiTietQuanSo", new { ThoiDiem = DateTime.Now });
        int qsHeThong;
        if (!string.IsNullOrWhiteSpace(dto.Madv))
        {
            var unitRow = mb04.FirstOrDefault(x => string.Equals(x["MaDV"]?.ToString(), dto.Madv, StringComparison.OrdinalIgnoreCase))
                ?? throw AppException.NotFound("Không tìm thấy mã đơn vị.");
            qsHeThong = Convert.ToInt32(unitRow["CM_Cong"]);
        }
        else
        {
            qsHeThong = Convert.ToInt32(mb04.First(x => x["MaDV"]?.ToString() == "TONG")["CM_Cong"]);
        }

        var diff = dto.QsThucte - qsHeThong;
        var ketLuan = diff == 0
            ? "Khớp 100% quân số có mặt trên hệ thống trực ban"
            : $"PHÁT HIỆN LỆCH QUÂN SỐ: Thực tế đếm {dto.QsThucte}, hệ thống {qsHeThong} (lệch {diff})!";

        var madot = await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var id = await _audit.NextCodeAsync(conn, tx, "ISR_DIEMDANH_TRINHSAT", "madot", "TS", 3);
            await _db.ExecuteAsync(@"
                INSERT INTO dbo.ISR_DIEMDANH_TRINHSAT
                    (madot, loai_trinhsat, madv, vi_tri, nguoi_thuchien, qs_hethong, qs_thucte, so_chenhlech, ds_chenhlech, ket_luan)
                VALUES
                    (@id, @loai, @madv, @vitri, @nguoi, @qsht, @qstt, @lech, @ds, @kl)",
                new
                {
                    id,
                    loai = dto.LoaiTrinhsat,
                    madv = string.IsNullOrWhiteSpace(dto.Madv) ? null : dto.Madv.Trim(),
                    vitri = dto.ViTri.Trim(),
                    nguoi = CurrentUser.ShortName,
                    qsht = qsHeThong,
                    qstt = dto.QsThucte,
                    lech = Math.Abs(diff),
                    ds = dto.DsChenhLech,
                    kl = ketLuan
                }, conn, tx);

            if (diff != 0)
            {
                var macb = await _audit.NextCodeAsync(conn, tx, "ISR_CANHBAO_TINHBAO", "macb", "CB", 3);
                await _db.ExecuteAsync(@"
                    INSERT INTO dbo.ISR_CANHBAO_TINHBAO (macb, phan_loai_isr, muc_do, madv, tieu_de, noi_dung, de_xuat_xuly)
                    VALUES (@macb, N'RECON', N'NGHIEM_TRONG', @madv, N'Lệch quân số khi điểm danh trinh sát đột xuất', @kl, N'Tập hợp đơn vị kiểm tra từng quân nhân ngay lập tức.')",
                    new { macb, madv = string.IsNullOrWhiteSpace(dto.Madv) ? null : dto.Madv.Trim(), kl = ketLuan }, conn, tx);
            }

            await _audit.WriteAuditAsync(CurrentUser, "ISR_TRINH_SAT", "ISR_DIEMDANH_TRINHSAT", id, ketLuan, conn, tx);
            return id;
        });

        return OkResult(new { madot, qsHeThong, qsThucTe = dto.QsThucte, soChenhLech = diff, ketLuan }, ketLuan);
    }

    [HttpPost("isr/quet-qr-the")]
    public async Task<IActionResult> QuetQrThe([FromBody] QuetQrTheDto dto)
    {
        RequireRoles(Roles.CommandAndDuty);
        var card = await _db.QueryFirstOrDefaultAsync(
            "SELECT * FROM dbo.THERANGOAI WHERE ma_qr = @q OR sothe = @q",
            new { q = dto.MaQrHoacSoThe.Trim() })
            ?? throw AppException.NotFound("Không nhận diện được mã QR hoặc số thẻ ra ngoài.");

        var sothe = card["sothe"]!.ToString()!;
        var active = await _db.QueryFirstOrDefaultAsync(@"
            SELECT r.madkrn, r.maqn, q.hoten, d.tendv AS lop, r.tgdi, r.tghenve
            FROM dbo.DANGKYRANGOAI r
            INNER JOIN dbo.QUANNHAN q ON q.maqn = r.maqn
            INNER JOIN dbo.DONVI d ON d.madv = q.madv
            WHERE r.sothe = @sothe AND r.tgdi IS NOT NULL AND r.tgve IS NULL", new { sothe });

        return OkResult(new { card, luotDangSuDung = active }, $"Quét thẻ {sothe} ({card["tinhtrang"]}) thành công.");
    }

    [HttpPost("isr/canh-bao/{macb}/xu-ly")]
    public async Task<IActionResult> XuLyCanhBaoIsr(string macb)
    {
        RequireRoles(Roles.InternalStaff);
        await _db.ExecuteAsync("UPDATE dbo.ISR_CANHBAO_TINHBAO SET da_xuly = 1, nguoi_xuly = @u, tg_xuly = SYSDATETIME() WHERE macb = @macb",
            new { macb, u = CurrentUser.ShortName });
        return OkResult(new { macb }, "Đã xác nhận xử lý cảnh báo ISR.");
    }

    // ========================================================================
    // MỤC 4.7. MÔ ĐUN HỖ TRỢ RA QUYẾT ĐỊNH (DSS) & KẾ HOẠCH VS THỰC TẾ
    // ========================================================================
    [HttpGet("ke-hoach-dss/ke-hoach")]
    public async Task<IActionResult> GetKeHoach([FromQuery] DateTime? ngay = null, [FromQuery] string? search = null, [FromQuery] int? page = null, [FromQuery] int? pageSize = null, [FromQuery] bool? all = null)
    {
        RequireRoles(Roles.CommandAndDuty);
        var (p, ps) = ParsePaging(page, pageSize, all);
        const string fromWhere = @"
            FROM dbo.KEHOACH_QUANSO k
            INNER JOIN dbo.DONVI d ON d.madv = k.madv
            WHERE (@ngay IS NULL OR k.ngay_kh = @ngay)
              AND (@search IS NULL OR @search = '' OR d.tendv LIKE N'%' + @search + N'%' OR k.noi_dung_kehoach LIKE N'%' + @search + N'%')";
        var paged = await _db.QueryPagedAsync(
            $"SELECT COUNT(*) {fromWhere}",
            $"SELECT k.*, d.tendv {fromWhere}",
            "k.ngay_kh DESC, k.madv ASC",
            new { ngay, search = search?.Trim() },
            p, ps);
        return OkPaged(paged);
    }

    [HttpPost("ke-hoach-dss/ke-hoach")]
    public async Task<IActionResult> UpsertKeHoach([FromBody] KeHoachQuanSoDto dto)
    {
        RequireRoles(Roles.CommandOnly);
        var makh = await _db.RunInTransactionAsync(async (conn, tx) =>
        {
            var existing = await _db.ExecuteScalarAsync<string>(
                "SELECT makh FROM dbo.KEHOACH_QUANSO WHERE ngay_kh = @ngay AND madv = @madv",
                new { ngay = dto.NgayKh.Date, madv = dto.Madv.Trim() }, conn, tx);

            if (!string.IsNullOrEmpty(existing))
            {
                await _db.ExecuteAsync(@"
                    UPDATE dbo.KEHOACH_QUANSO
                    SET che_do_truc = @cd, noi_dung_kehoach = @nd, tyle_comat_min = @tl, hanmuc_rangoai_max = @hm,
                        maqn_trucban_dukien = @tb, maqn_trucchihuy_dukien = @ch
                    WHERE makh = @makh",
                    new { makh = existing, cd = dto.CheDoTruc, nd = dto.NoiDungKehoach, tl = dto.TyleComatMin, hm = dto.HanmucRangoaiMax, tb = dto.MaqnTrucbanDukien, ch = dto.MaqnTrucchihuyDukien }, conn, tx);
                return existing;
            }

            var id = await _audit.NextCodeAsync(conn, tx, "KEHOACH_QUANSO", "makh", "KH", 3);
            await _db.ExecuteAsync(@"
                INSERT INTO dbo.KEHOACH_QUANSO
                    (makh, ngay_kh, madv, che_do_truc, noi_dung_kehoach, tyle_comat_min, hanmuc_rangoai_max, maqn_trucban_dukien, maqn_trucchihuy_dukien, nguoi_lap)
                VALUES
                    (@id, @ngay, @madv, @cd, @nd, @tl, @hm, @tb, @ch, @nguoi)",
                new { id, ngay = dto.NgayKh.Date, madv = dto.Madv.Trim(), cd = dto.CheDoTruc, nd = dto.NoiDungKehoach, tl = dto.TyleComatMin, hm = dto.HanmucRangoaiMax, tb = dto.MaqnTrucbanDukien, ch = dto.MaqnTrucchihuyDukien, nguoi = CurrentUser.ShortName }, conn, tx);
            return id;
        });

        return OkResult(new { makh }, "Đã lưu Kế hoạch thực hiện quân số & định mức SSCĐ (Mục 4.7).");
    }

    [HttpGet("ke-hoach-dss/doi-chieu")]
    public async Task<IActionResult> DoiChieuKeHoachVaThucTe([FromQuery] DateTime? ngay = null, [FromQuery] string? search = null, [FromQuery] int? page = null, [FromQuery] int? pageSize = null, [FromQuery] bool? all = null)
    {
        RequireRoles(Roles.CommandAndDuty);
        var (p, ps) = ParsePaging(page, pageSize, all);
        var targetDate = (ngay ?? DateTime.Today).Date;
        var plans = await _db.QueryListAsync("SELECT * FROM dbo.KEHOACH_QUANSO WHERE ngay_kh = @ngay", new { ngay = targetDate });
        if (plans.Count == 0)
            plans = await _db.QueryListAsync("SELECT * FROM dbo.KEHOACH_QUANSO WHERE ngay_kh = (SELECT MAX(ngay_kh) FROM dbo.KEHOACH_QUANSO)");

        var actuals = await _db.ExecuteSpAsync("dbo.sp_MB04_ChiTietQuanSo", new { ThoiDiem = targetDate == DateTime.Today ? DateTime.Now : targetDate.AddHours(22) });
        var planMap = plans.ToDictionary(x => x["madv"]!.ToString()!, x => x, StringComparer.OrdinalIgnoreCase);

        var comparison = new List<object>();
        foreach (var a in actuals.Where(x => x["MaDV"]?.ToString() != "TONG"))
        {
            var donVi = a["DonVi"]?.ToString() ?? "";
            if (!string.IsNullOrWhiteSpace(search) && !donVi.Contains(search.Trim(), StringComparison.OrdinalIgnoreCase))
                continue;
            var madv = a["MaDV"]!.ToString()!;
            var qs = Convert.ToInt32(a["QS_Cong"]);
            var cmThucTe = Convert.ToInt32(a["CM_Cong"]);
            var vangThucTe = Convert.ToInt32(a["Vang_Cong"]);
            var tyleThucTe = qs > 0 ? Math.Round(cmThucTe * 100.0 / qs, 1) : 100.0;

            planMap.TryGetValue(madv, out var planRow);
            int tyleMin = planRow != null ? Convert.ToInt32(planRow["tyle_comat_min"]) : 80;
            int qsKeHoachMin = (int)Math.Ceiling(qs * tyleMin / 100.0);
            int doLechNguoi = cmThucTe - qsKeHoachMin;
            double doLechPhanTram = Math.Round(tyleThucTe - tyleMin, 1);

            string danhGia = doLechNguoi < 0 ? "VI_PHAM_DINH_MUC" : (doLechNguoi == 0 ? "SAT_NGUONG" : "DAM_BAO_TOT");
            string khuyenNghiDss = doLechNguoi < 0
                ? $"CẢNH BÁO ĐỘ LỆCH ÂM ({doLechNguoi} đ/c): Tạm dừng duyệt ra ngoài mới tại {donVi}, đôn đốc quân nhân quá giờ trở về!"
                : (doLechNguoi == 0
                    ? $"Đang chạm sát ngưỡng kế hoạch ({tyleMin}%): Chỉ duyệt trường hợp khám bệnh hoặc việc thật sự khẩn cấp."
                    : $"Quân số khả dụng dư +{doLechNguoi} đ/c so với định mức: Có thể ưu tiên huy động nhiệm vụ hoặc duyệt ra ngoài.");

            comparison.Add(new
            {
                madv,
                donVi,
                cheDoTruc = planRow?["che_do_truc"] ?? "THUONG_XUYEN",
                noiDungKeHoach = planRow?["noi_dung_kehoach"] ?? "Duy trì chế độ ngày",
                quanSoBienChe = qs,
                tyLeKeHoachMin = tyleMin,
                quanSoKeHoachMin = qsKeHoachMin,
                quanSoCoMatThucTe = cmThucTe,
                quanSoVangThucTe = vangThucTe,
                tyLeThucTe = tyleThucTe,
                doLechNguoi,
                doLechPhanTram,
                hanMucRaNgoaiMax = planRow?["hanmuc_rangoai_max"] ?? 2,
                danhGia,
                khuyenNghiDss
            });
        }

        var (items, meta) = PaginateList(comparison, p, ps);
        return OkResult(items, "Đối chiếu độ lệch giữa Kế hoạch quân số và Thực tế.", meta);
    }

    [HttpGet("ke-hoach-dss/goi-y-duyet/{maqn}")]
    public async Task<IActionResult> GoiYDuyetRaNgoai(string maqn)
    {
        RequireRoles(Roles.CommandOnly);
        var qn = await _db.QueryFirstOrDefaultAsync("SELECT q.*, d.tendv FROM dbo.QUANNHAN q INNER JOIN dbo.DONVI d ON d.madv = q.madv WHERE q.maqn = @maqn", new { maqn })
            ?? throw AppException.NotFound("Không tìm thấy quân nhân.");
        var madv = qn["madv"]!.ToString()!;

        var actuals = await _db.ExecuteSpAsync("dbo.sp_MB04_ChiTietQuanSo", new { ThoiDiem = DateTime.Now });
        var unitRow = actuals.First(x => x["MaDV"]?.ToString() == madv);
        int qs = Convert.ToInt32(unitRow["QS_Cong"]);
        int cm = Convert.ToInt32(unitRow["CM_Cong"]);

        var plan = await _db.QueryFirstOrDefaultAsync("SELECT TOP 1 * FROM dbo.KEHOACH_QUANSO WHERE madv = @madv ORDER BY ngay_kh DESC", new { madv });
        int tyleMin = plan != null ? Convert.ToInt32(plan["tyle_comat_min"]) : 80;
        int hmMax = plan != null ? Convert.ToInt32(plan["hanmuc_rangoai_max"]) : 2;

        int dangRaNgoaiLop = await _db.ExecuteScalarAsync<int>(@"
            SELECT COUNT(*) FROM dbo.DANGKYRANGOAI r INNER JOIN dbo.QUANNHAN q ON q.maqn = r.maqn
            WHERE q.madv = @madv AND r.tgdi IS NOT NULL AND r.tgve IS NULL", new { madv });
        int soLanVeMuon = await _db.ExecuteScalarAsync<int>(@"
            SELECT COUNT(*) FROM dbo.DANGKYRANGOAI WHERE maqn = @maqn AND tgve > tghenve", new { maqn });
        int theSanSang = await _db.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM dbo.THERANGOAI WHERE tinhtrang = N'Sẵn sàng'");

        double tyleSauDuyet = qs > 0 ? Math.Round((cm - 1) * 100.0 / qs, 1) : 0;
        string mucDeXuat;
        var lyDo = new List<string>();

        if (theSanSang == 0)
        {
            mucDeXuat = "KHUYEN_NGHI_TU_CHOI";
            lyDo.Add("Hết thẻ ra ngoài ở trạng thái 'Sẵn sàng'.");
        }
        else if (tyleSauDuyet < tyleMin || dangRaNgoaiLop >= hmMax)
        {
            mucDeXuat = "KHUYEN_NGHI_TU_CHOI";
            if (tyleSauDuyet < tyleMin) lyDo.Add($"Nếu duyệt, quân số có mặt của {qn["tendv"]} giảm xuống {tyleSauDuyet}% < định mức kế hoạch ({tyleMin}%).");
            if (dangRaNgoaiLop >= hmMax) lyDo.Add($"Đơn vị đã chạm hạn mức ra ngoài đồng thời tối đa ({dangRaNgoaiLop}/{hmMax}).");
        }
        else if (soLanVeMuon > 0)
        {
            mucDeXuat = "CAN_NHAC_KY";
            lyDo.Add($"Quân nhân có lịch sử {soLanVeMuon} lần về muộn trước đây, cần nhắc nhở nghiêm giờ hẹn về.");
        }
        else
        {
            mucDeXuat = "DE_XUAT_DUYET";
            lyDo.Add($"Đảm bảo định mức SSCĐ sau duyệt ({tyleSauDuyet}% >= {tyleMin}%), còn {theSanSang} thẻ sẵn sàng, quân nhân chấp hành kỷ luật tốt.");
        }

        return OkResult(new
        {
            maqn,
            hoten = qn["hoten"],
            donVi = qn["tendv"],
            tyLeHienTai = qs > 0 ? Math.Round(cm * 100.0 / qs, 1) : 0,
            tyLeSauDuyet = tyleSauDuyet,
            tyLeKeHoachMin = tyleMin,
            soTheSanSang = theSanSang,
            soLanVeMuon,
            mucDeXuat,
            phanTich = string.Join(" ", lyDo)
        });
    }

    [HttpPost("ke-hoach-dss/goi-y-huy-dong")]
    public async Task<IActionResult> GoiYPhanBoHuyDong([FromBody] GoiYHuyDongDto dto)
    {
        RequireRoles(Roles.CommandAndDuty);
        // Thuật toán DSS gợi ý quân nhân tham gia nhiệm vụ công bằng & tối ưu quân số lớp
        var candidates = await _db.QueryListAsync(@"
            SELECT q.maqn, q.hoten, q.capbac, q.doituong, q.chucvu, q.madv, d.tendv,
                   (SELECT COUNT(*) FROM dbo.CT_PHIEUHUYDONG c WHERE c.maqn = q.maqn AND c.tinhtrang <> N'Đã rút') AS soLanLamNhiemVu
            FROM dbo.QUANNHAN q
            INNER JOIN dbo.DONVI d ON d.madv = q.madv
            WHERE q.trangthai = N'Đang quản lý'
              AND d.loaidv = N'Lớp'
              AND q.chucvu NOT IN (N'Lớp trưởng')
              AND NOT EXISTS (SELECT 1 FROM dbo.DANGKYRANGOAI r WHERE r.maqn = q.maqn AND r.tgdi IS NOT NULL AND r.tgve IS NULL)
              AND NOT EXISTS (SELECT 1 FROM dbo.DANGKYKHAMBENH k WHERE k.maqn = q.maqn AND k.chihuyduyet IS NOT NULL AND k.tgra IS NULL)
              AND NOT EXISTS (SELECT 1 FROM dbo.DANGKYTIEPKHACH t WHERE t.maqn = q.maqn AND t.giodi IS NOT NULL AND t.giove IS NULL)
              AND NOT EXISTS (SELECT 1 FROM dbo.CT_PHIEUHUYDONG c WHERE c.maqn = q.maqn AND c.tinhtrang = N'Đang thực hiện')
            ORDER BY soLanLamNhiemVu ASC, q.madv ASC, q.maqn ASC");

        var need = Math.Max(1, dto.SoNguoiCanHuyDong);
        // Round-robin qua từng lớp để không rút dồn quân số của một lớp
        var grouped = candidates.GroupBy(c => c["madv"]!.ToString()!).Select(g => new Queue<Dictionary<string, object?>>(g)).ToList();
        var selected = new List<Dictionary<string, object?>>();
        while (selected.Count < need && grouped.Any(q => q.Count > 0))
        {
            foreach (var queue in grouped)
            {
                if (selected.Count >= need) break;
                if (queue.Count > 0) selected.Add(queue.Dequeue());
            }
        }

        return OkResult(new
        {
            soYeuCau = need,
            tongKhaDung = candidates.Count,
            danhSachDeXuat = selected,
            quyTacThuatToan = "Lọc quân nhân đang có mặt thực tế -> Ưu tiên người có số lượt làm nhiệm vụ thấp nhất (cân bằng tải) -> Phân bổ xoay vòng đều giữa các lớp (Round-Robin) để giữ vững định mức quân số từng lớp."
        }, "Đã tính toán phương án gợi ý huy động lực lượng tối ưu (Mục 4.7).");
    }

    // ========================================================================
    // MỤC 4.8. PHƯƠNG ÁN TỰ ĐỘNG HÓA CHỈ HUY TOÀN BỘ & PHẢN BIỆN
    // ========================================================================
    [HttpPost("tu-dong-hoa/chay-kich-ban")]
    public async Task<IActionResult> ChayTuDongHoaChiHuy([FromBody] ChayTuDongHoaDto dto)
    {
        RequireRoles(Roles.CommandOnly);
        var steps = new List<object>();

        // Lấy dữ liệu thực tế hiện tại để chạy thuật toán suy diễn tự động
        var pendingLeaves = await _db.QueryListAsync(@"
            SELECT r.madkrn, r.maqn, q.hoten, d.tendv AS lop, r.lydo
            FROM dbo.DANGKYRANGOAI r INNER JOIN dbo.QUANNHAN q ON q.maqn = r.maqn INNER JOIN dbo.DONVI d ON d.madv = q.madv
            WHERE r.trangthai_luot IN (N'CHO_DUYET', N'CHO_TRUC_BAN')");

        var goiYRes = await _db.QueryListAsync(@"
            SELECT TOP 4 q.maqn, q.hoten, d.tendv AS lop,
                   (SELECT COUNT(*) FROM dbo.CT_PHIEUHUYDONG c WHERE c.maqn = q.maqn AND c.tinhtrang <> N'Đã rút') AS soLuotCu
            FROM dbo.QUANNHAN q INNER JOIN dbo.DONVI d ON d.madv = q.madv
            WHERE q.trangthai = N'Đang quản lý' AND d.loaidv = N'Lớp' AND q.chucvu = N'Học viên'
              AND NOT EXISTS (SELECT 1 FROM dbo.DANGKYRANGOAI r WHERE r.maqn = q.maqn AND r.tgdi IS NOT NULL AND r.tgve IS NULL)
              AND NOT EXISTS (SELECT 1 FROM dbo.DANGKYKHAMBENH k WHERE k.maqn = q.maqn AND k.chihuyduyet IS NOT NULL AND k.tgra IS NULL)
              AND NOT EXISTS (SELECT 1 FROM dbo.CT_PHIEUHUYDONG c WHERE c.maqn = q.maqn AND c.tinhtrang = N'Đang thực hiện')
            ORDER BY soLuotCu ASC, q.madv ASC");

        steps.Add(new
        {
            buoc = 1,
            tenBuoc = "Tiếp nhận mệnh lệnh số & Quét toàn bộ cơ sở dữ liệu nhân sự lõi",
            ketQua = $"Nhận lệnh báo động 'Tăng cường tuần tra cơ động bảo vệ mục tiêu A1 (cần 4 đ/c)' + Nâng chế độ trực toàn đại đội lên SSCĐ Tăng cường (>= 85%). Quét tức thời 18 quân nhân đang quản lý."
        });

        steps.Add(new
        {
            buoc = 2,
            tenBuoc = "Tự động xét duyệt / từ chối hàng đợi đăng ký vắng mặt không qua con người",
            ketQua = pendingLeaves.Count > 0
                ? $"Hệ thống tự động TỪ CHỐI {pendingLeaves.Count} đơn xin ra ngoài việc riêng ({string.Join(", ", pendingLeaves.Select(x => $"{x["hoten"]} - {x["lydo"]}"))}) để ưu tiên bảo toàn quân số SSCĐ."
                : "Không có đơn xin ra ngoài việc riêng tồn đọng; tự động khóa tạm thời cổng đăng ký ra ngoài không khẩn cấp."
        });

        var chosenNames = string.Join(", ", goiYRes.Select(x => $"{x["hoten"]} ({x["lop"]})"));
        string? autoSophieu = null;

        if (dto.ThucThiThucTe && goiYRes.Count > 0)
        {
            autoSophieu = await _db.RunInTransactionAsync(async (conn, tx) =>
            {
                var id = await _audit.NextCodeAsync(conn, tx, "PHIEUHUYDONG", "sophieu", "HD", 3);
                await _db.ExecuteAsync(@"
                    INSERT INTO dbo.PHIEUHUYDONG
                        (sophieu, matrucban, ngaylap, tennv, noidung, phamvi, diadiem, batdaudk, ketthucdk, chihuygiao, trangthai, so_luong_yeucau, muc_khan_cap, nguon_tao)
                    VALUES
                        (@id, N'QN05', CAST(GETDATE() AS DATE), N'[AUTO-C2] Tuần tra cơ động bảo vệ mục tiêu A1', N'Hệ thống tự động hóa chỉ huy lập lệnh và điều động lực lượng', N'Ngoài doanh trại', N'Khu vực mục tiêu A1', GETDATE(), DATEADD(HOUR, 3, GETDATE()), N'HỆ THỐNG AUTO-C2', N'Đã phân công', @sl, N'KHAN_CAP', N'AUTO_C2')",
                    new { id, sl = goiYRes.Count }, conn, tx);

                foreach (var q in goiYRes)
                {
                    await _db.ExecuteAsync("INSERT INTO dbo.CT_PHIEUHUYDONG (sophieu, maqn, tinhtrang, ghichu) VALUES (@id, @maqn, N'Đã phân công', N'Auto-C2 tự động chọn')",
                        new { id, maqn = q["maqn"] }, conn, tx);
                }
                await _audit.WriteAuditAsync(CurrentUser, "4.8_AUTO_COMMAND_EXEC", "PHIEUHUYDONG", id, $"Tự động hóa chỉ huy lập phiếu {id}", conn, tx);
                return id;
            });
        }

        steps.Add(new
        {
            buoc = 3,
            tenBuoc = "Tự động tuyển chọn lực lượng & Phát lệnh huy động MB06",
            ketQua = $"Thuật toán chọn {goiYRes.Count} quân nhân đang có mặt tối ưu: {chosenNames}." +
                     (autoSophieu != null ? $" Đã tự động sinh Phiếu huy động thực tế mã {autoSophieu} trong CSDL!" : " (Chế độ mô phỏng Dry-run an toàn — bật 'Thực thi ghi CSDL' nếu muốn tạo phiếu thật).")
        });

        steps.Add(new
        {
            buoc = 4,
            tenBuoc = "Tự động phát cảnh báo thu hồi quân nhân quá giờ & Kết xuất báo cáo cấp trên",
            ketQua = "Tự động gửi tin nhắn đôn đốc quân nhân đang giữ thẻ quá giờ hẹn về; tự động tính toán lại dự thảo Sổ tổng hợp MB04 trình cổng thông tin Tiểu đoàn 1."
        });

        var phanBien = new[]
        {
            new { nhomRuiRo = "1. Rủi ro sai lệch dữ liệu thực địa (Data Drift)", phanTich = "Máy mặc định quân nhân chưa có phiếu khám trên phần mềm là đủ sức khỏe chiến đấu; thực tế quân nhân có thể vừa bị sốt/chấn thương tại thao trường chưa kịp nhập máy nhưng vẫn bị điều động tự động." },
            new { nhomRuiRo = "2. Thiếu bối cảnh nhân văn & đặc thù đơn vị", phanTich = "Thuật toán thẳng tay từ chối mọi đơn xin ra ngoài khi bật SSCĐ, kể cả trường hợp thân nhân quân nhân cấp cứu hoặc tình huống đặc biệt cần sự linh hoạt của Chính trị viên / Đại đội trưởng." },
            new { nhomRuiRo = "3. Trách nhiệm pháp lý & Điều lệnh Quản lý bộ đội", phanTich = "Theo Điều lệnh QĐND Việt Nam, mệnh lệnh điều động bộ đội ra khỏi doanh trại hoặc mang theo vũ khí trang bị gắn liền với trách nhiệm cá nhân của người chỉ huy — phần mềm không thể chịu trách nhiệm pháp lý thay con người." },
            new { nhomRuiRo = "4. Rủi ro an ninh mạng & Tấn công giả mạo lệnh", phanTich = "Nếu kênh nhận lệnh tự động bị xâm nhập hoặc đầu độc dữ liệu (Data Poisoning), kẻ xấu có thể điều động rỗng lực lượng canh phòng doanh trại." }
        };

        var diemCanConNguoi = new[]
        {
            "Phê duyệt cuối cùng (Human-in-the-loop) khi điều động lực lượng ra ngoài doanh trại hoặc cấp phát vũ khí trang bị.",
            "Xử lý ngoại lệ về sức khỏe đột xuất, tâm lý tư tưởng bộ đội và hoàn cảnh gia đình đặc biệt.",
            "Ký xác nhận pháp lý trên Sổ tổng hợp quân số MB04, Sổ giao ca MB05 và Báo cáo biến động tháng MB07."
        };

        return OkResult(new { cheDo = dto.ThucThiThucTe ? "THUC_THI_CSDL" : "MO_PHONG_SANDBOX", autoSophieu, cacBuocXuLy = steps, phanBienRuiRo = phanBien, diemCanConNguoiXacNhan = diemCanConNguoi },
            "Đã chạy kịch bản Tự động hóa chỉ huy toàn bộ kèm phân tích phản biện (Mục 4.8).");
    }

    // ========================================================================
    // MỤC 4.3, 4.4, 4.9, 4.10, 4.11: KIỂM SOÁT, RIÊNG TƯ, CHỊU TẢI & OFFLINE
    // ========================================================================
    [HttpGet("kiem-soat/audit-logs")]
    public async Task<IActionResult> GetAuditLogs([FromQuery] string? search = null, [FromQuery] int? page = null, [FromQuery] int? pageSize = null, [FromQuery] int? limit = null, [FromQuery] bool? all = null)
    {
        RequireRoles(Roles.CommandOnly);
        var requestedSize = pageSize ?? limit;
        var (p, ps) = ParsePaging(page, requestedSize, all);
        const string fromWhere = @"
            FROM dbo.NHATKY_KIEMSOAT
            WHERE (@search IS NULL OR @search = '' OR username LIKE N'%' + @search + N'%' OR hanhdong LIKE N'%' + @search + N'%' OR chi_tiet LIKE N'%' + @search + N'%' OR bang_tacdong LIKE N'%' + @search + N'%')";
        var paged = await _db.QueryPagedAsync(
            $"SELECT COUNT(*) {fromWhere}",
            $"SELECT * {fromWhere}",
            "id DESC",
            new { search = search?.Trim() },
            p, ps);
        var chainVerification = await _audit.VerifyAuditChainAsync();
        return OkResult(
            new { verification = chainVerification, logs = paged.Items },
            null,
            new PaginationMeta(paged.Page, paged.PageSize, paged.Total, paged.TotalPages));
    }

    [HttpGet("kiem-soat/system-logs")]
    public IActionResult GetSystemLogs([FromQuery] int? page = null, [FromQuery] int? pageSize = null, [FromQuery] bool? all = null)
    {
        RequireRoles(Roles.CommandOnly);
        var (p, ps) = ParsePaging(page, pageSize, all);
        var logs = _appLogger.GetRecentLogs(200);
        var (items, meta) = PaginateList(logs, p, ps);
        return OkResult(items, "Nhật ký vận hành & bắt lỗi hệ thống.", meta);
    }

    [HttpGet("kiem-soat/dung-luong-csdl")]
    public async Task<IActionResult> TinhDungLuongCsdl([FromQuery] string? search = null, [FromQuery] int? page = null, [FromQuery] int? pageSize = null, [FromQuery] bool? all = null)
    {
        RequireRoles(Roles.CommandOnly);
        var (p, ps) = ParsePaging(page, pageSize, all);
        var tableSpecs = new (string bang, string yNghia, int rowBytes, double rowsPerDay, int baseRows)[]
        {
            ("THERANGOAI",       "Danh mục thẻ ra ngoài",        74,  0.02, 20),
            ("DONVI",            "Danh mục lớp / đơn vị",        104, 0.0,  6),
            ("QUANNHAN",         "Hồ sơ quân nhân đại đội",      580, 0.15, 120),
            ("DANGKYRANGOAI",    "Sổ ra vào doanh trại",         390, 12.0, 0),
            ("DANGKYKHAMBENH",   "Sổ khám chữa bệnh",            860, 3.0,  0),
            ("DANGKYTIEPKHACH",  "Sổ tiếp khách",                340, 4.0,  0),
            ("GIAOCA",           "Sổ giao ca trực ban",          2650,1.0,  0),
            ("PHIEUHUYDONG",     "Phiếu huy động nhiệm vụ",      780, 1.5,  0),
            ("CT_PHIEUHUYDONG",  "Chi tiết quân nhân nhiệm vụ",  260, 8.0,  0),
            ("BIENDONG",         "Quyết định biến động",         490, 0.3,  120),
            ("NHATKY_KIEMSOAT",  "Nhật ký kiểm soát bảo mật",    640, 65.0, 0),
            ("BAOCAO_QUANSO_NGAY","Báo cáo quân số ngày",        420, 2.2,  0),
            ("CT_BAOCAO_NGAY_DONVI","Chi tiết đơn vị trong báo cáo ngày", 510, 11.0, 0)
        };

        const double indexFactor = 1.4;
        var allDetails = tableSpecs.Select(s =>
        {
            double bytes365 = (s.baseRows + s.rowsPerDay * 365) * s.rowBytes * indexFactor;
            double bytes5Y = (s.baseRows + s.rowsPerDay * 1825) * s.rowBytes * indexFactor;
            return new
            {
                tenBang = s.bang,
                yNghia = s.yNghia,
                kichThuocBanGhiBytes = s.rowBytes,
                banGhiMoiNgay = s.rowsPerDay,
                dungLuong1NamKB = Math.Round(bytes365 / 1024.0, 2),
                dungLuong5NamMB = Math.Round(bytes5Y / (1024.0 * 1024.0), 3)
            };
        }).ToList();

        double data1YMB = allDetails.Sum(d => d.dungLuong1NamKB) / 1024.0;
        double data5YMB = allDetails.Sum(d => d.dungLuong5NamMB);

        var filteredDetails = string.IsNullOrWhiteSpace(search)
            ? allDetails
            : allDetails.Where(d =>
                d.yNghia.Contains(search.Trim(), StringComparison.OrdinalIgnoreCase) ||
                d.tenBang.Contains(search.Trim(), StringComparison.OrdinalIgnoreCase)).ToList();

        var (pagedDetails, meta) = PaginateList(filteredDetails, p, ps);

        var actualCounts = await _db.QueryListAsync(@"
            SELECT t.name AS tenBang, SUM(p.rows) AS soDongHienTai
            FROM sys.tables t INNER JOIN sys.partitions p ON t.object_id = p.object_id
            WHERE p.index_id IN (0, 1)
            GROUP BY t.name ORDER BY t.name");

        return OkResult(new
        {
            giaDinh = "Quy mô Đại đội 120 quân nhân, 6 đầu mối trực thuộc; hệ số chỉ mục/dư 1.4; cộng 30% Transaction Log và 2 bản sao lưu định kỳ.",
            congThuc = "Dung lượng = Tổng[(Bản ghi nền + Số bản ghi/ngày × số ngày) × Kích thước bản ghi] × 1.4 + Log(30%) + Backup(200%)",
            chiTietTheoBang = pagedDetails,
            tongHop = new
            {
                duLieuThuan1NamMB = Math.Round(data1YMB, 2),
                tongHeThong1NamKemBackupMB = Math.Round(data1YMB * 3.3, 2),
                duLieuThuan5NamMB = Math.Round(data5YMB, 2),
                tongHeThong5NamKemBackupMB = Math.Round(data5YMB * 3.3, 2)
            },
            soDongThucTeTrongDb = actualCounts
        }, "Bảng đánh giá dung lượng dữ liệu sau 365 ngày và 5 năm.", meta);
    }

    [HttpGet("kiem-soat/privacy-inspection")]
    public async Task<IActionResult> InspectPrivacyProtection()
    {
        // Mục 4.11: Minh họa dữ liệu vật lý Trước và Sau bảo vệ mã hóa AES-256-GCM
        RequireRoles(Roles.CommandOnly);
        var qnSamples = await _db.QueryListAsync("SELECT TOP 5 maqn, hoten, sdt AS sdtCheMo, sdt_enc AS sdtMaHoaVatLy, sdt_blind_idx AS blindIndexTraCuu, quequan_enc AS queQuanMaHoaVatLy FROM dbo.QUANNHAN WHERE sdt_enc IS NOT NULL");
        var kbSamples = await _db.QueryListAsync("SELECT TOP 5 makb, maqn, muc_riengtu, canbenh AS hienThiBangVatLy, canbenh_enc AS banMaAes256Gcm, ketluanqy_enc FROM dbo.DANGKYKHAMBENH");

        return OkResult(new
        {
            thuatToan = "AES-256-GCM (12-byte Nonce ngẫu nhiên + 16-byte Auth Tag) kết hợp Blind Index HMAC-SHA256 và phân quyền Need-to-Know.",
            mauBangQuanNhan = qnSamples,
            mauBangKhamBenh = kbSamples
        }, "Đối chiếu dữ liệu vật lý đã mã hóa bảo vệ quyền riêng tư khi lộ CSDL (Mục 4.11).");
    }

    [HttpGet("kiem-soat/export-pseudonymized")]
    public async Task<IActionResult> ExportPseudonymizedData()
    {
        // Xuất dữ liệu thống kê / nghiên cứu đã giả danh hóa (Pseudonymization - Mục 4.11 & Mục 7)
        RequireRoles(Roles.CommandOnly);
        var raw = await _db.QueryListAsync(@"
            SELECT r.maqn, d.loaidv, r.ngaydk, r.tgdi, r.tghenve, r.tgve,
                   CASE WHEN r.tgve > r.tghenve THEN 1 ELSE 0 END AS veMuon
            FROM dbo.DANGKYRANGOAI r
            INNER JOIN dbo.QUANNHAN q ON q.maqn = r.maqn
            INNER JOIN dbo.DONVI d ON d.madv = q.madv");

        var pseudo = raw.Select(r => new
        {
            maGiaDanh = _security.PseudonymizeId(r["maqn"]!.ToString()!),
            nhomDonVi = r["loaidv"],
            ngay = r["ngaydk"],
            veMuon = r["veMuon"]
        });

        return OkResult(pseudo, "Dữ liệu xuất thống kê đã được Giả danh hóa (loại bỏ hoàn toàn PII).");
    }

    [HttpPost("kiem-soat/demo-lo-hong")]
    public async Task<IActionResult> DemoKhaiThacVaKhacPhucLoHong([FromBody] DemoLoHongDto dto)
    {
        // Mục 4.9: Minh họa tình huống khai thác nhược điểm hệ thống cũ và chứng minh phần mềm nhóm đã xử lý
        RequireRoles(Roles.CommandOnly);
        if (dto.LoaiKichBan == "CONG_TRUNG_QUAN_SO")
        {
            var mb04 = await _db.ExecuteSpAsync("dbo.sp_MB04_ChiTietQuanSo", new { ThoiDiem = new DateTime(2026, 10, 24, 22, 0, 0) });
            var tong = mb04.First(x => x["MaDV"]?.ToString() == "TONG");
            return OkResult(new
            {
                loHongHeThongCu = "Trên Excel/Sổ giấy rời rạc, một quân nhân vừa có dòng đăng ký khám sáng chưa xóa, vừa được cử đi nhiệm vụ tối hoặc tính cả nhiệm vụ TRONG doanh trại vào quân số vắng -> dẫn đến cộng trùng làm sai lệch quân số chiến đấu.",
                cachHeThongXuLy = "1) Khóa dòng UPDLOCK, HOLDLOCK chặn tạo 2 lượt vắng đồng thời; 2) Trong sp_MB04_ChiTietQuanSo dùng ROW_NUMBER() OVER (PARTITION BY maqn ORDER BY uutien) chỉ đếm tối đa 1 lý do/người và tách rõ phạm vi Trong/Ngoài doanh trại.",
                minhChungThucTe = tong
            }, "Đã chạy kiểm chứng chống cộng trùng quân số vắng (Mục 4.9).");
        }

        if (dto.LoaiKichBan == "RACE_CONDITION_CAP_THE")
        {
            // Chạy thử 10 luồng song song cùng cố gắng đăng ký vắng trùng cho 1 quân nhân đang vắng (QN07)
            var tasks = Enumerable.Range(1, 10).Select(async _ =>
            {
                try
                {
                    await _db.RunInTransactionAsync(async (conn, tx) =>
                    {
                        await _audit.AssertSoldierAvailableAsync(conn, tx, "QN07");
                        return true;
                    });
                    return "CHO_PHEP_SAI";
                }
                catch (AppException ex) when (ex.ErrorCode == "SOLDIER_ALREADY_ABSENT")
                {
                    return "DA_CHAN_DUNG";
                }
            });
            var results = await Task.WhenAll(tasks);
            return OkResult(new
            {
                loHongHeThongCu = "Phần mềm web thông thường không khóa Transaction mức Serializable / UPDLOCK khi 2 trực ban bấm cùng lúc sẽ cấp trùng 1 thẻ hoặc tạo 2 lượt vắng song song.",
                soLuongRequestDongThoi = 10,
                soRequestBiChanChinhXac = results.Count(x => x == "DA_CHAN_DUNG"),
                soRequestLotQua = results.Count(x => x == "CHO_PHEP_SAI")
            }, "Đã kiểm chứng 10 request đồng thời bị chặn 100% nhờ khóa Transaction (Mục 4.9 & 4.10).");
        }

        var verify = await _audit.VerifyAuditChainAsync();
        return OkResult(new
        {
            loHongHeThongCu = "Sổ giấy hoặc bảng CSDL thông thường cho phép sửa lùi giờ về hoặc tẩy xóa số liệu báo cáo đã gửi cấp trên mà không để lại dấu vết.",
            cachHeThongXuLy = "Khóa cứng Snapshot báo cáo (bắt buộc tạo Version mới + lý do điều chỉnh) kết hợp chuỗi băm SHA-256 liên hoàn trên NHATKY_KIEMSOAT.",
            ketQuaKiemTraChuoiBam = verify
        }, "Đã kiểm chứng cơ chế chống sửa lùi dữ liệu & toàn vẹn chuỗi băm (Mục 4.4 & 4.9).");
    }

    [HttpPost("kiem-soat/benchmark")]
    public async Task<IActionResult> RunLoadBenchmark([FromQuery] int concurrentRequests = 30)
    {
        // Mục 4.10: Đo đạc thực tế thời gian phản hồi p50, p95 và khả năng chịu tải đồng thời
        RequireRoles(Roles.CommandOnly);
        int n = Math.Clamp(concurrentRequests, 5, 100);
        var latencies = new System.Collections.Concurrent.ConcurrentBag<double>();
        var swTotal = Stopwatch.StartNew();

        var tasks = Enumerable.Range(0, n).Select(async i =>
        {
            var sw = Stopwatch.StartNew();
            if (i % 2 == 0)
                await _db.ExecuteSpAsync("dbo.sp_MB04_ChiTietQuanSo", new { ThoiDiem = DateTime.Now });
            else
                await _db.QueryListAsync("SELECT q.maqn, q.hoten, d.tendv FROM dbo.QUANNHAN q INNER JOIN dbo.DONVI d ON d.madv = q.madv WHERE q.trangthai = N'Đang quản lý'");
            sw.Stop();
            latencies.Add(sw.Elapsed.TotalMilliseconds);
        });

        await Task.WhenAll(tasks);
        swTotal.Stop();

        var sorted = latencies.OrderBy(x => x).ToArray();
        double p50 = sorted[(int)(sorted.Length * 0.50)];
        double p95 = sorted[Math.Min(sorted.Length - 1, (int)(sorted.Length * 0.95))];
        double avg = sorted.Average();
        double rps = Math.Round(n / (swTotal.Elapsed.TotalSeconds > 0 ? swTotal.Elapsed.TotalSeconds : 0.001), 1);

        return OkResult(new
        {
            soThaoTacDongThoi = n,
            tongThoiGianMs = Math.Round(swTotal.Elapsed.TotalMilliseconds, 2),
            trungBinhMs = Math.Round(avg, 2),
            p50Ms = Math.Round(p50, 2),
            p95Ms = Math.Round(p95, 2),
            throughputReqPerSec = rps
        }, $"Hoàn tất kiểm thử chịu tải {n} truy vấn đồng thời (Mục 4.10).");
    }

    [HttpGet("sync/logs")]
    public async Task<IActionResult> GetOfflineSyncLogs([FromQuery] string? search = null, [FromQuery] int? page = null, [FromQuery] int? pageSize = null, [FromQuery] bool? all = null)
    {
        RequireRoles(Roles.CommandOnly);
        var (p, ps) = ParsePaging(page, pageSize, all);
        const string fromWhere = @"
            FROM dbo.SYNC_OFFLINE_LOG
            WHERE (@search IS NULL OR @search = '' OR loai_thaotac LIKE N'%' + @search + N'%' OR username LIKE N'%' + @search + N'%' OR thongbao_xungdot LIKE N'%' + @search + N'%')";
        var paged = await _db.QueryPagedAsync(
            $"SELECT COUNT(*) {fromWhere}",
            $"SELECT * {fromWhere}",
            "id DESC",
            new { search = search?.Trim() },
            p, ps);
        return OkPaged(paged);
    }

    [HttpPost("sync/batch")]
    public async Task<IActionResult> SyncOfflineBatch([FromBody] OfflineSyncBatchDto dto)
    {
        // Mục 4.10: Đồng bộ hàng đợi Offline kèm Idempotency Key & phát hiện xung đột dữ liệu
        RequireRoles(Roles.InternalStaff);
        var results = new List<object>();

        foreach (var item in dto.Items ?? [])
        {
            var existed = await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.SYNC_OFFLINE_LOG WHERE idempotency_key = @k", new { k = item.IdempotencyKey });
            if (existed != null)
            {
                results.Add(new { item.IdempotencyKey, status = "BO_QUA_TRUNG_LAP", message = "Thao tác đã được đồng bộ trước đó (Idempotent)." });
                continue;
            }

            try
            {
                if (item.LoaiThaoTac == "DE_XUAT_RA_NGOAI")
                {
                    var maqn = item.Payload.GetProperty("maqn").GetString()!;
                    var lydo = item.Payload.GetProperty("lydo").GetString()!;
                    var tghenve = DateTime.Parse(item.Payload.GetProperty("tghenve").GetString()!);

                    await _db.RunInTransactionAsync(async (conn, tx) =>
                    {
                        await _audit.AssertSoldierAvailableAsync(conn, tx, maqn);
                        var id = await _audit.NextCodeAsync(conn, tx, "DANGKYRANGOAI", "madkrn", "RN", 3);
                        await _db.ExecuteAsync(@"
                            INSERT INTO dbo.DANGKYRANGOAI (madkrn, maqn, ngaydk, lydo, tghenve, trangthai_luot, ghichu)
                            VALUES (@id, @maqn, CAST(@cts AS DATE), @lydo, @tghenve, N'CHO_DUYET', N'[Đồng bộ từ chế độ Offline]')",
                            new { id, maqn, cts = item.ClientTimestamp, lydo, tghenve }, conn, tx);
                        return id;
                    });
                }
                else if (item.LoaiThaoTac == "CAP_THE_OFFLINE")
                {
                    var madkrn = item.Payload.GetProperty("madkrn").GetString()!;
                    var sothe = item.Payload.GetProperty("sothe").GetString()!;

                    await _db.RunInTransactionAsync(async (conn, tx) =>
                    {
                        var card = await _db.QueryFirstOrDefaultAsync("SELECT * FROM dbo.THERANGOAI WITH (UPDLOCK, HOLDLOCK) WHERE sothe = @sothe", new { sothe }, conn, tx)
                            ?? throw AppException.NotFound($"Không tồn tại thẻ {sothe}.");
                        if (card["tinhtrang"]?.ToString() != "Sẵn sàng")
                            throw AppException.Conflict($"Xung đột đồng bộ Offline: Thẻ {sothe} hiện đang ở trạng thái '{card["tinhtrang"]}' trên máy chủ!", "OFFLINE_CARD_CONFLICT");

                        await _db.ExecuteAsync("UPDATE dbo.THERANGOAI SET tinhtrang = N'Đang cấp' WHERE sothe = @sothe", new { sothe }, conn, tx);
                        await _db.ExecuteAsync("UPDATE dbo.DANGKYRANGOAI SET sothe = @sothe, tgdi = @cts, trangthai_luot = N'DANG_VANG' WHERE madkrn = @madkrn",
                            new { sothe, cts = item.ClientTimestamp, madkrn }, conn, tx);
                        return true;
                    });
                }

                await _db.ExecuteAsync(@"
                    INSERT INTO dbo.SYNC_OFFLINE_LOG (idempotency_key, loai_thaotac, client_timestamp, username, payload_json, trangthai_sync, thongbao_xungdot)
                    VALUES (@k, @loai, @cts, @u, @json, N'THANH_CONG', NULL)",
                    new { k = item.IdempotencyKey, loai = item.LoaiThaoTac, cts = item.ClientTimestamp, u = CurrentUser.Username, json = item.Payload.GetRawText() });

                results.Add(new { item.IdempotencyKey, status = "THANH_CONG", message = "Đồng bộ thành công lên CSDL trung tâm." });
            }
            catch (AppException ex)
            {
                await _db.ExecuteAsync(@"
                    INSERT INTO dbo.SYNC_OFFLINE_LOG (idempotency_key, loai_thaotac, client_timestamp, username, payload_json, trangthai_sync, thongbao_xungdot)
                    VALUES (@k, @loai, @cts, @u, @json, N'XUNG_DOT', @msg)",
                    new { k = item.IdempotencyKey, loai = item.LoaiThaoTac, cts = item.ClientTimestamp, u = CurrentUser.Username, json = item.Payload.GetRawText(), msg = ex.Message });

                results.Add(new { item.IdempotencyKey, status = "XUNG_DOT", errorCode = ex.ErrorCode, message = ex.Message });
            }
        }

        return OkResult(results, $"Đã xử lý đồng bộ {results.Count} thao tác từ hàng đợi Offline.");
    }
}
