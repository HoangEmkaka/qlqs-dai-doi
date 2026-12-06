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

    protected void EnforceSelfScope(string? targetMaqn)
    {
        if (CurrentUser.VaiTro == Roles.QuanNhan &&
            !string.Equals(CurrentUser.MaQN, targetMaqn, StringComparison.OrdinalIgnoreCase))
        {
            throw AppException.Forbidden("Quân nhân chỉ được phép thao tác trên thông tin của bản thân.");
        }
    }

    protected IActionResult OkResult<T>(T data, string? message = null, object? meta = null)
        => Ok(new ApiResponse<T>(true, data, message, meta));

    protected static (int Page, int PageSize) ParsePaging(int? page, int? pageSize, bool? all = null)
    {
        if (all == true) return (1, 500);
        var safePage = Math.Max(1, page ?? 1);
        var safeSize = pageSize is > 0 ? Math.Clamp(pageSize.Value, 1, 500) : 10;
        return (safePage, safeSize);
    }

    protected IActionResult OkPaged(Qlqs.Api.Infrastructure.PagedRows paged, string? message = null)
        => OkResult(paged.Items, message, new PaginationMeta(paged.Page, paged.PageSize, paged.Total, paged.TotalPages));

    protected static (List<T> Items, PaginationMeta Meta) PaginateList<T>(IReadOnlyList<T> source, int page, int pageSize)
    {
        var safePage = Math.Max(1, page);
        var safeSize = Math.Clamp(pageSize, 1, 500);
        var total = source.Count;
        var totalPages = Math.Max(1, (int)Math.Ceiling(total / (double)safeSize));
        var items = source.Skip((safePage - 1) * safeSize).Take(safeSize).ToList();
        return (items, new PaginationMeta(safePage, safeSize, total, totalPages));
    }
}
