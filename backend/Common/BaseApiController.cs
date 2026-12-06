using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Qlqs.Api.Common;

[ApiController]
[Authorize]
public abstract class BaseApiController : ControllerBase
{
    protected UserContext CurrentUser
    {
        get
        {
            var user = HttpContext.User;
            var username = user.FindFirstValue(ClaimTypes.Name) ?? "anonymous";
            var role = user.FindFirstValue(ClaimTypes.Role) ?? "";
            var hoTen = user.FindFirstValue("hoten") ?? username;
            var maqn = user.FindFirstValue("maqn");
            var madv = user.FindFirstValue("madv");
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "127.0.0.1";
            return new UserContext(username, role, hoTen, string.IsNullOrWhiteSpace(maqn) ? null : maqn, string.IsNullOrWhiteSpace(madv) ? null : madv, ip);
        }
    }

    protected void RequireRoles(params string[] allowedRoles)
    {
        if (!allowedRoles.Contains(CurrentUser.VaiTro))
        {
            throw AppException.Forbidden($"Chức năng này yêu cầu vai trò: {string.Join(", ", allowedRoles)} (hiện tại: {CurrentUser.VaiTro}).");
        }
    }

    protected void EnforceUnitScope(string? targetMadv)
    {
        if (CurrentUser.VaiTro == Roles.LopTruong && !string.IsNullOrEmpty(CurrentUser.MaDVPhamVi) &&
            !string.Equals(CurrentUser.MaDVPhamVi, targetMadv, StringComparison.OrdinalIgnoreCase))
        {
            throw AppException.Forbidden($"Lớp trưởng chỉ được phép thao tác dữ liệu thuộc đơn vị {CurrentUser.MaDVPhamVi}.");
        }
    }

    protected IActionResult OkResult<T>(T data, string? message = null, object? meta = null)
        => Ok(new ApiResponse<T>(true, data, message, meta));
}
