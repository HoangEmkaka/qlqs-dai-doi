using Microsoft.Data.SqlClient;
using Qlqs.Api.Common;

namespace Qlqs.Api.Infrastructure;

public class AuditAndGuardService
{
    private readonly DbHelper _db;
    private readonly SecurityService _security;

    public AuditAndGuardService(DbHelper db, SecurityService security)
    {
        _db = db;
        _security = security;
    }

    // Kiểm tra chống 2 lượt vắng/bận đồng thời trong Transaction với khóa dòng UPDLOCK, HOLDLOCK
    public async Task<Dictionary<string, object?>> AssertSoldierAvailableAsync(
        SqlConnection conn,
        SqlTransaction tx,
        string maqn)
    {
        var soldier = await _db.QueryFirstOrDefaultAsync(@"
            SELECT maqn, madv, hoten, capbac, doituong, chucvu, trangthai
            FROM dbo.QUANNHAN WITH (UPDLOCK, HOLDLOCK)
            WHERE maqn = @maqn", new { maqn }, conn, tx)
            ?? throw AppException.NotFound($"Không tìm thấy quân nhân mã '{maqn}'.");

        if (!string.Equals(soldier["trangthai"]?.ToString(), "Đang quản lý", StringComparison.OrdinalIgnoreCase))
        {
            throw AppException.Conflict($"Quân nhân {soldier["hoten"]} ({maqn}) hiện có trạng thái '{soldier["trangthai"]}', không thuộc diện đang quản lý.", "SOLDIER_INACTIVE");
        }

        var activeReason = await _db.ExecuteScalarAsync<string>(@"
            SELECT TOP 1 LyDo FROM (
                SELECT N'Đang ra ngoài doanh trại (mã ' + madkrn + N')' AS LyDo
                FROM dbo.DANGKYRANGOAI WITH (UPDLOCK, HOLDLOCK)
                WHERE maqn = @maqn AND tgdi IS NOT NULL AND tgve IS NULL
                UNION ALL
                SELECT N'Đang khám / điều trị quân y (mã ' + makb + N')'
                FROM dbo.DANGKYKHAMBENH WITH (UPDLOCK, HOLDLOCK)
                WHERE maqn = @maqn AND chihuyduyet IS NOT NULL AND tgra IS NULL
                UNION ALL
                SELECT N'Đang tiếp khách (mã ' + matk + N')'
                FROM dbo.DANGKYTIEPKHACH WITH (UPDLOCK, HOLDLOCK)
                WHERE maqn = @maqn AND giodi IS NOT NULL AND giove IS NULL
                UNION ALL
                SELECT N'Đang thực hiện nhiệm vụ đột xuất (phiếu ' + sophieu + N')'
                FROM dbo.CT_PHIEUHUYDONG WITH (UPDLOCK, HOLDLOCK)
                WHERE maqn = @maqn AND tinhtrang = N'Đang thực hiện'
            ) A", new { maqn }, conn, tx);

        if (!string.IsNullOrEmpty(activeReason))
        {
            throw AppException.Conflict(
                $"Chặn trùng trạng thái vắng: Quân nhân {soldier["hoten"]} ({maqn}) hiện {activeReason}. Mỗi quân nhân chỉ có tối đa 1 lượt vắng/nhiệm vụ hiệu lực tại một thời điểm.",
                "SOLDIER_ALREADY_ABSENT");
        }

        return soldier;
    }

    public async Task<string> NextCodeAsync(
        SqlConnection conn,
        SqlTransaction tx,
        string tableName,
        string pkCol,
        string prefix,
        int padLength = 3)
    {
        var sql = $@"
            SELECT TOP 1 {pkCol}
            FROM dbo.{tableName} WITH (TABLOCKX, HOLDLOCK)
            WHERE {pkCol} LIKE @prefix + '%'
            ORDER BY LEN({pkCol}) DESC, {pkCol} DESC";
        var last = await _db.ExecuteScalarAsync<string>(sql, new { prefix }, conn, tx);
        int nextNum = 1;
        if (!string.IsNullOrEmpty(last) && last.Length > prefix.Length &&
            int.TryParse(last[prefix.Length..], out var parsed))
        {
            nextNum = parsed + 1;
        }
        return prefix + nextNum.ToString().PadLeft(padLength, '0');
    }

    // Ghi nhật ký kiểm soát kèm chuỗi băm Hash-Chain SHA-256 (Mục 4.4)
    public async Task WriteAuditAsync(
        UserContext user,
        string hanhdong,
        string bangTacDong,
        string? khoaBanGhi,
        string? chiTiet,
        SqlConnection? conn = null,
        SqlTransaction? tx = null)
    {
        var lastHash = await _db.ExecuteScalarAsync<string>(
            "SELECT TOP 1 curr_hash FROM dbo.NHATKY_KIEMSOAT WITH (UPDLOCK, HOLDLOCK) ORDER BY id DESC",
            null, conn, tx) ?? new string('0', 64);

        var now = DateTime.UtcNow.AddHours(7);
        var canonical = $"{lastHash}|{now:O}|{user.Username}|{user.VaiTro}|{hanhdong}|{bangTacDong}|{khoaBanGhi ?? ""}|{chiTiet ?? ""}";
        var currHash = _security.ComputeSha256(canonical);

        await _db.ExecuteAsync(@"
            INSERT INTO dbo.NHATKY_KIEMSOAT
                (thoigian, username, vaitro, hanhdong, bang_tacdong, khoa_ban_ghi, chi_tiet, ip_client, prev_hash, curr_hash)
            VALUES
                (@thoigian, @username, @vaitro, @hanhdong, @bang, @khoa, @chitiet, @ip, @prev, @curr)",
            new
            {
                thoigian = now,
                username = user.Username,
                vaitro = user.VaiTro,
                hanhdong,
                bang = bangTacDong,
                khoa = khoaBanGhi,
                chitiet = chiTiet,
                ip = user.IpAddress,
                prev = lastHash,
                curr = currHash
            }, conn, tx);
    }

    public async Task<object> VerifyAuditChainAsync()
    {
        var rows = await _db.QueryListAsync("SELECT id, CONVERT(VARCHAR(33), thoigian, 127) AS thoigian_iso, username, vaitro, hanhdong, bang_tacdong, khoa_ban_ghi, chi_tiet, prev_hash, curr_hash FROM dbo.NHATKY_KIEMSOAT ORDER BY id ASC");
        string expectedPrev = new('0', 64);
        var brokenItems = new List<object>();

        foreach (var r in rows)
        {
            var prev = r["prev_hash"]?.ToString() ?? "";
            var curr = r["curr_hash"]?.ToString() ?? "";
            if (!string.Equals(prev, expectedPrev, StringComparison.OrdinalIgnoreCase))
            {
                brokenItems.Add(new { id = r["id"], issue = "Đứt gãy liên kết prev_hash so với bản ghi liền trước", expectedPrev, actualPrev = prev });
            }
            expectedPrev = curr;
        }

        return new
        {
            totalRecords = rows.Count,
            isValid = brokenItems.Count == 0,
            lastChainHash = expectedPrev,
            verifiedAt = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss"),
            brokenItems
        };
    }
}
