using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using Qlqs.Api.Common;
using Qlqs.Api.Infrastructure;

namespace Qlqs.Api.Controllers;

public record LoginRequest(string Username, string Password);

[Route("api")]
public class AuthAndDashboardController : BaseApiController
{
    private readonly DbHelper _db;
    private readonly SecurityService _security;
    private readonly AuditAndGuardService _audit;
    private readonly IMemoryCache _cache;

    public AuthAndDashboardController(DbHelper db, SecurityService security, AuditAndGuardService audit, IMemoryCache cache)
    {
        _db = db;
        _security = security;
        _audit = audit;
        _cache = cache;
    }

    [AllowAnonymous]
    [HttpGet("auth/demo-accounts")]
    public async Task<IActionResult> GetDemoAccounts()
    {
        var list = await _db.QueryListAsync(@"
            SELECT t.username, t.hoten_hienthi, t.vaitro, t.maqn, t.madv_phamvi, d.tendv
            FROM dbo.TAIKHOAN t
            LEFT JOIN dbo.DONVI d ON d.madv = t.madv_phamvi
            WHERE t.trangthai = N'HOAT_DONG'
            ORDER BY CASE t.vaitro
                WHEN N'ADMIN' THEN 1
                WHEN N'BP3_CHIHUY' THEN 2
                WHEN N'BP1_TRUCBAN' THEN 3
                WHEN N'BP2_LOPTRUONG' THEN 4
                ELSE 5 END, t.username");
        return OkResult(list, "Danh sách tài khoản mẫu phục vụ thi vấn đáp (Mật khẩu mặc định: 123456)");
    }

    [AllowAnonymous]
    [HttpPost("auth/login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Username) || string.IsNullOrWhiteSpace(req.Password))
            throw AppException.BadRequest("Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.");

        var acc = await _db.QueryFirstOrDefaultAsync(@"
            SELECT t.*, d.tendv
            FROM dbo.TAIKHOAN t
            LEFT JOIN dbo.DONVI d ON d.madv = t.madv_phamvi
            WHERE t.username = @Username", new { Username = req.Username.Trim() });

        if (acc == null)
            throw AppException.Unauthorized("Tên đăng nhập hoặc mật khẩu không chính xác.");

        if (acc["khoa_den"] != null && DateTime.TryParse(acc["khoa_den"]!.ToString(), out var khoaDen) && khoaDen > DateTime.Now)
            throw AppException.Forbidden($"Tài khoản đang bị tạm khóa chống dò mật khẩu đến {khoaDen:HH:mm:ss}.");

        var valid = _security.VerifyPassword(req.Password, acc["password_hash"]?.ToString() ?? "");
        if (!valid)
        {
            var sai = Convert.ToInt32(acc["so_lan_sai"] ?? 0) + 1;
            DateTime? lockUntil = sai >= 5 ? DateTime.Now.AddMinutes(5) : null;
            await _db.ExecuteAsync("UPDATE dbo.TAIKHOAN SET so_lan_sai = @sai, khoa_den = @lockUntil WHERE username = @u",
                new { sai, lockUntil, u = req.Username.Trim() });
            throw AppException.Unauthorized(sai >= 5
                ? "Nhập sai quá 5 lần. Tài khoản đã bị khóa bảo vệ 5 phút."
                : $"Tên đăng nhập hoặc mật khẩu không chính xác (sai {sai}/5 lần).");
        }

        await _db.ExecuteAsync("UPDATE dbo.TAIKHOAN SET so_lan_sai = 0, khoa_den = NULL WHERE username = @u", new { u = req.Username.Trim() });

        var username = acc["username"]!.ToString()!;
        var vaitro = acc["vaitro"]!.ToString()!;
        var hoten = acc["hoten_hienthi"]!.ToString()!;
        var maqn = acc["maqn"]?.ToString();
        var madv = acc["madv_phamvi"]?.ToString();

        var token = _security.GenerateJwt(username, vaitro, hoten, maqn, madv);
        var uCtx = new UserContext(username, vaitro, hoten, maqn, madv, HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1");
        await _audit.WriteAuditAsync(uCtx, "DANG_NHAP", "TAIKHOAN", username, $"Đăng nhập vai trò {vaitro}");

        return OkResult(new
        {
            token,
            user = new
            {
                username,
                vaiTro = vaitro,
                hoTen = hoten,
                maQN = maqn,
                maDVPhamVi = madv,
                tenDV = acc["tendv"]?.ToString()
            }
        }, "Đăng nhập thành công.");
    }

    [HttpGet("auth/me")]
    public IActionResult Me() => OkResult(CurrentUser);

    [HttpGet("dashboard/summary")]
    public async Task<IActionResult> GetDashboardSummary()
    {
        var cacheKey = $"dash_summary_{CurrentUser.VaiTro}_{CurrentUser.MaDVPhamVi ?? "ALL"}";
        if (_cache.TryGetValue(cacheKey, out object? cached) && cached != null)
            return OkResult(cached, "Tổng quan quân số (từ bộ nhớ đệm tối ưu).");

        var now = DateTime.Now;
        var unitBreakdown = await _db.ExecuteSpAsync("dbo.sp_MB04_ChiTietQuanSo", new { ThoiDiem = now });

        var cards = await _db.QueryListAsync("SELECT tinhtrang, COUNT(*) AS so_luong FROM dbo.THERANGOAI GROUP BY tinhtrang");
        var pendingCounts = await _db.QueryFirstOrDefaultAsync(@"
            SELECT
                (SELECT COUNT(*) FROM dbo.DANGKYRANGOAI WHERE chihuyduyet IS NULL AND ISNULL(ghichu, N'') <> N'Không duyệt' AND ISNULL(trangthai_luot, N'') <> N'TU_CHOI') AS choDuyetRaNgoai,
                (SELECT COUNT(*) FROM dbo.DANGKYKHAMBENH WHERE chihuyduyet IS NULL AND ISNULL(trangthai_luot, N'') <> N'TU_CHOI') AS choDuyetKhamBenh,
                (SELECT COUNT(*) FROM dbo.DANGKYTIEPKHACH WHERE chihuyduyet IS NULL AND ISNULL(trangthai_luot, N'') <> N'TU_CHOI') AS choDuyetTiepKhach,
                (SELECT COUNT(*) FROM dbo.DANGKYRANGOAI WHERE tgdi IS NOT NULL AND tgve IS NULL AND tghenve < GETDATE()) AS quaGioRaNgoai,
                (SELECT COUNT(*) FROM dbo.GIAOCA WHERE matbnhan IS NULL) AS giaoCaChoNhan,
                (SELECT COUNT(*) FROM dbo.ISR_CANHBAO_TINHBAO WHERE da_xuly = 0) AS canhBaoChuaXuLy");

        var recentAlerts = await _db.QueryListAsync(@"
            SELECT TOP 6 macb, thoigian, phan_loai_isr, muc_do, tieu_de, noi_dung, da_xuly
            FROM dbo.ISR_CANHBAO_TINHBAO
            WHERE da_xuly = 0
            ORDER BY CASE muc_do WHEN N'NGHIEM_TRONG' THEN 1 WHEN N'CANH_BAO' THEN 2 ELSE 3 END, thoigian DESC");

        var data = new
        {
            serverTime = now.ToString("yyyy-MM-dd HH:mm:ss"),
            unitBreakdown,
            cards,
            counters = pendingCounts,
            activeAlerts = recentAlerts
        };

        _cache.Set(cacheKey, data, TimeSpan.FromSeconds(5));
        return OkResult(data, "Tổng quan quân số thời gian thực Đại đội 159.");
    }
}
