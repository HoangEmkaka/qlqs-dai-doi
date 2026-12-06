namespace Qlqs.Api.Common;

public record ApiResponse<T>(
    bool Success,
    T? Data,
    string? Message = null,
    object? Meta = null,
    string? ErrorCode = null
);

public record PaginationMeta(int Page, int PageSize, int Total, int TotalPages);

public class AppException : Exception
{
    public int StatusCode { get; }
    public string ErrorCode { get; }

    public AppException(int statusCode, string errorCode, string message) : base(message)
    {
        StatusCode = statusCode;
        ErrorCode = errorCode;
    }

    public static AppException BadRequest(string message, string code = "BAD_REQUEST") => new(400, code, message);
    public static AppException Unauthorized(string message = "Chưa đăng nhập hoặc phiên hết hạn.") => new(401, "UNAUTHORIZED", message);
    public static AppException Forbidden(string message = "Bạn không có quyền thực hiện chức năng này.") => new(403, "FORBIDDEN", message);
    public static AppException NotFound(string message = "Không tìm thấy bản ghi yêu cầu.") => new(404, "NOT_FOUND", message);
    public static AppException Conflict(string message, string code = "CONFLICT") => new(409, code, message);
}

public static class Roles
{
    public const string Admin = "ADMIN";
    public const string ChiHuy = "BP3_CHIHUY";
    public const string TrucBan = "BP1_TRUCBAN";
    public const string LopTruong = "BP2_LOPTRUONG";
    public const string QuanNhan = "MT1_QUANNHAN";

    public static readonly string[] InternalStaff = [Admin, ChiHuy, TrucBan, LopTruong];
    public static readonly string[] CommandAndDuty = [Admin, ChiHuy, TrucBan];
    public static readonly string[] CommandOnly = [Admin, ChiHuy];
    public static readonly string[] DutyOnly = [Admin, TrucBan];
}

public record UserContext(
    string Username,
    string VaiTro,
    string HoTen,
    string? MaQN,
    string? MaDVPhamVi,
    string IpAddress
)
{
    public string ShortName
    {
        get
        {
            var s = HoTen.Split('(')[0]
                .Replace("Đại úy ", "")
                .Replace("Thượng úy ", "")
                .Replace("Trung úy ", "")
                .Replace("Thiếu úy ", "")
                .Replace("Thượng sĩ ", "")
                .Replace("Trung sĩ ", "")
                .Replace("Hạ sĩ ", "")
                .Trim();
            return s.Length > 30 ? s[..30] : s;
        }
    }
}
