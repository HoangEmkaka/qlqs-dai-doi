using System.Text.RegularExpressions;
using Microsoft.Data.SqlClient;
using Qlqs.Api.Common;

namespace Qlqs.Api.Infrastructure;

public class DatabaseInitializer
{
    private readonly DbHelper _db;
    private readonly SecurityService _security;
    private readonly AuditAndGuardService _audit;
    private readonly IWebHostEnvironment _env;
    private readonly ILogger<DatabaseInitializer> _logger;
    private readonly IConfiguration _config;

    public DatabaseInitializer(
        DbHelper db,
        SecurityService security,
        AuditAndGuardService audit,
        IWebHostEnvironment env,
        ILogger<DatabaseInitializer> logger,
        IConfiguration config)
    {
        _config = config;
        _db = db;
        _security = security;
        _audit = audit;
        _env = env;
        _logger = logger;
    }

    public async Task InitializeAsync()
    {
        var builder = new SqlConnectionStringBuilder(_db.ConnectionString);
        var dbName = builder.InitialCatalog;
        builder.InitialCatalog = "master";

        await using (var masterConn = new SqlConnection(builder.ConnectionString))
        {
            await masterConn.OpenAsync();

            // Chế độ reset CSDL về dữ liệu mẫu gốc (dùng cho kiểm thử lặp lại / trước buổi vấn đáp)
            if (_config.GetValue<bool>("ResetDatabaseOnStartup"))
            {
                _logger.LogWarning("ResetDatabaseOnStartup=true -> Xóa và tạo lại CSDL {DbName}", dbName);
                await using var dropCmd = new SqlCommand($@"
                    IF DB_ID(N'{dbName}') IS NOT NULL
                    BEGIN
                        ALTER DATABASE [{dbName}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
                        DROP DATABASE [{dbName}];
                    END", masterConn);
                await dropCmd.ExecuteNonQueryAsync();
                SqlConnection.ClearAllPools();
            }

            await using var checkCmd = new SqlCommand(
                $"IF DB_ID(N'{dbName}') IS NULL CREATE DATABASE [{dbName}];", masterConn);
            await checkCmd.ExecuteNonQueryAsync();
        }

        var dbDir = Path.GetFullPath(Path.Combine(_env.ContentRootPath, "..", "database"));
        var sqlFiles = new[]
        {
            Path.Combine(dbDir, "01_schema_bt3_core.sql"),
            Path.Combine(dbDir, "02_schema_extensions.sql"),
            Path.Combine(dbDir, "03_seed_data.sql")
        };

        await using var conn = await _db.OpenConnectionAsync();
        foreach (var file in sqlFiles)
        {
            if (!File.Exists(file))
            {
                _logger.LogWarning("SQL file not found: {File}", file);
                continue;
            }
            var content = await File.ReadAllTextAsync(file);
            var batches = Regex.Split(content, @"^\s*GO\s*$", RegexOptions.Multiline | RegexOptions.IgnoreCase);
            foreach (var batch in batches)
            {
                if (string.IsNullOrWhiteSpace(batch)) continue;
                await using var cmd = new SqlCommand(batch, conn) { CommandTimeout = 60 };
                await cmd.ExecuteNonQueryAsync();
            }
        }

        await SeedAccountsAndCryptoAsync();
        _logger.LogInformation("Database '{DbName}' initialized and verified successfully.", dbName);
    }

    private async Task SeedAccountsAndCryptoAsync()
    {
        var accountCount = await _db.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM dbo.TAIKHOAN");
        if (accountCount == 0)
        {
            var defaultHash = _security.HashPassword("123456");
            var accounts = new (string matk, string user, string hoten, string role, string? maqn, string? madv)[]
            {
                ("TK_ADMIN", "admin",          "Quản trị hệ thống C159",          Roles.Admin,     "QN16", null),
                ("TK_CH01",  "chihuy_viet",    "Đại úy Nguyễn Hữu Việt (C trưởng)", Roles.ChiHuy,  "QN16", "DV05"),
                ("TK_CH02",  "chihuy_xuan",    "Thượng úy Lê Văn Xuân (Phó C)",    Roles.ChiHuy,   "QN18", "DV05"),
                ("TK_TB01",  "trucban_hai",    "Thượng sĩ Hoàng Văn Hải (Trực ban)",Roles.TrucBan, "QN05", null),
                ("TK_TB02",  "trucban_tai",    "Thiếu úy Phan Văn Tài (Trực ban)", Roles.TrucBan,  "QN12", null),
                ("TK_LT01",  "loptruong_cntt1","Thượng sĩ Nguyễn Văn An (LT CNTT 1)",Roles.LopTruong,"QN01","DV01"),
                ("TK_LT02",  "loptruong_cntt2","Thượng sĩ Hoàng Văn Hải (LT CNTT 2)",Roles.LopTruong,"QN05","DV02"),
                ("TK_LT03",  "loptruong_cntt3","Thượng sĩ Vũ Hữu Phúc (LT CNTT 3)", Roles.LopTruong,"QN09","DV03"),
                ("TK_LT04",  "loptruong_tlhq", "Thiếu úy Phan Văn Tài (LT TLHQ)",   Roles.LopTruong,"QN12","DV04"),
                ("TK_QN01",  "quannhan_bao",   "Trung sĩ Trần Minh Bảo (Học viên)", Roles.QuanNhan, "QN02","DV01")
            };

            foreach (var a in accounts)
            {
                await _db.ExecuteAsync(@"
                    INSERT INTO dbo.TAIKHOAN (matk, username, password_hash, hoten_hienthi, vaitro, maqn, madv_phamvi)
                    VALUES (@matk, @user, @hash, @hoten, @role, @maqn, @madv)",
                    new { a.matk, a.user, hash = defaultHash, a.hoten, a.role, a.maqn, a.madv });
            }
        }

        // Mã hóa AES-256-GCM các trường nhạy cảm (sdt, quequan, canbenh, ketluanqy) để minh chứng Mục 4.11
        var unencryptedPeople = await _db.QueryListAsync("SELECT maqn, sdt, quequan FROM dbo.QUANNHAN WHERE sdt_enc IS NULL AND (sdt IS NOT NULL OR quequan IS NOT NULL)");
        foreach (var p in unencryptedPeople)
        {
            var sdt = p["sdt"]?.ToString();
            var quequan = p["quequan"]?.ToString();
            await _db.ExecuteAsync(@"
                UPDATE dbo.QUANNHAN
                SET sdt_enc = @sdtEnc, quequan_enc = @qqEnc, sdt_blind_idx = @blind
                WHERE maqn = @maqn",
                new
                {
                    maqn = p["maqn"],
                    sdtEnc = _security.EncryptField(sdt),
                    qqEnc = _security.EncryptField(quequan),
                    blind = _security.ComputeBlindIndex(sdt)
                });
        }

        var unencryptedMedical = await _db.QueryListAsync("SELECT makb, canbenh, ketluanqy FROM dbo.DANGKYKHAMBENH WHERE canbenh_enc IS NULL");
        foreach (var m in unencryptedMedical)
        {
            await _db.ExecuteAsync(@"
                UPDATE dbo.DANGKYKHAMBENH
                SET canbenh_enc = @cbEnc, ketluanqy_enc = @klEnc
                WHERE makb = @makb",
                new
                {
                    makb = m["makb"],
                    cbEnc = _security.EncryptField(m["canbenh"]?.ToString()),
                    klEnc = _security.EncryptField(m["ketluanqy"]?.ToString())
                });
        }

        // Băm kiểm tra toàn vẹn (integrity_hash) cho các bản ghi BIENDONG & GIAOCA chưa có mã băm
        var unhashedBd = await _db.QueryListAsync("SELECT mabd, maqn, loaibd, soqd, ngayhieuluc FROM dbo.BIENDONG WHERE integrity_hash IS NULL");
        foreach (var b in unhashedBd)
        {
            var hash = _security.ComputeSha256($"{b["mabd"]}|{b["maqn"]}|{b["loaibd"]}|{b["soqd"]}|{b["ngayhieuluc"]}");
            await _db.ExecuteAsync("UPDATE dbo.BIENDONG SET integrity_hash = @hash WHERE mabd = @mabd", new { hash, mabd = b["mabd"] });
        }

        var unhashedGc = await _db.QueryListAsync("SELECT magc, matbgiao, matbnhan, tongqs, sovang, trucchihuy FROM dbo.GIAOCA WHERE integrity_hash IS NULL");
        foreach (var g in unhashedGc)
        {
            var hash = _security.ComputeSha256($"{g["magc"]}|{g["matbgiao"]}|{g["matbnhan"]}|{g["tongqs"]}|{g["sovang"]}|{g["trucchihuy"]}");
            await _db.ExecuteAsync("UPDATE dbo.GIAOCA SET integrity_hash = @hash WHERE magc = @magc", new { hash, magc = g["magc"] });
        }

        var auditCount = await _db.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM dbo.NHATKY_KIEMSOAT");
        if (auditCount == 0)
        {
            var sysUser = new UserContext("system", Roles.Admin, "Hệ thống khởi tạo", "QN16", null, "127.0.0.1");
            await _audit.WriteAuditAsync(sysUser, "KHOI_TAO_CSDL", "SYSTEM", "INIT_01", "Khởi tạo CSDL 2 tầng chuẩn BT1-BT2-BT3, tài khoản RBAC và mã hóa AES-256-GCM");
        }
    }
}
