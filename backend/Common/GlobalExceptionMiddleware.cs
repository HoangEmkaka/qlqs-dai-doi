using System.Collections.Concurrent;
using System.Text.Json;
using Qlqs.Api.Common;

namespace Qlqs.Api.Infrastructure;

public record SystemLogEntry(
    DateTime Timestamp,
    string Level,
    string Method,
    string Path,
    int StatusCode,
    string User,
    string ErrorCode,
    string Message,
    long DurationMs
);

public class AppLogger
{
    private readonly ConcurrentQueue<SystemLogEntry> _recentLogs = new();
    private readonly string _logDir;
    private readonly object _fileLock = new();

    public AppLogger(IWebHostEnvironment env)
    {
        _logDir = Path.Combine(env.ContentRootPath, "logs");
        Directory.CreateDirectory(_logDir);
    }

    public void Log(SystemLogEntry entry)
    {
        _recentLogs.Enqueue(entry);
        while (_recentLogs.Count > 300) _recentLogs.TryDequeue(out _);

        var line = $"[{entry.Timestamp:yyyy-MM-dd HH:mm:ss.fff}] [{entry.Level}] {entry.Method} {entry.Path} -> {entry.StatusCode} ({entry.DurationMs}ms) user={entry.User} code={entry.ErrorCode} msg={entry.Message}";
        lock (_fileLock)
        {
            var filePath = Path.Combine(_logDir, $"qlqs-{DateTime.Now:yyyyMMdd}.log");
            // Chỉ ghi BOM khi tạo file mới để tránh chèn ký tự BOM vào giữa các dòng tiếp theo
            if (!File.Exists(filePath))
                File.WriteAllText(filePath, line + Environment.NewLine, new System.Text.UTF8Encoding(true));
            else
                File.AppendAllText(filePath, line + Environment.NewLine, new System.Text.UTF8Encoding(false));
        }
    }

    public IReadOnlyList<SystemLogEntry> GetRecentLogs(int limit = 100)
        => _recentLogs.Reverse().Take(limit).ToList();
}

public class GlobalExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly AppLogger _appLogger;
    private readonly ILogger<GlobalExceptionMiddleware> _logger;

    public GlobalExceptionMiddleware(RequestDelegate next, AppLogger appLogger, ILogger<GlobalExceptionMiddleware> logger)
    {
        _next = next;
        _appLogger = appLogger;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        var sw = System.Diagnostics.Stopwatch.StartNew();
        try
        {
            await _next(context);
            sw.Stop();
            if (context.Response.StatusCode >= 400)
            {
                _appLogger.Log(new SystemLogEntry(
                    DateTime.Now, "WARN", context.Request.Method, context.Request.Path,
                    context.Response.StatusCode, context.User.Identity?.Name ?? "anonymous",
                    $"HTTP_{context.Response.StatusCode}", "HTTP status >= 400", sw.ElapsedMilliseconds));
            }
        }
        catch (AppException ex)
        {
            sw.Stop();
            _appLogger.Log(new SystemLogEntry(
                DateTime.Now, "BUSINESS_ERR", context.Request.Method, context.Request.Path,
                ex.StatusCode, context.User.Identity?.Name ?? "anonymous",
                ex.ErrorCode, ex.Message, sw.ElapsedMilliseconds));

            context.Response.StatusCode = ex.StatusCode;
            context.Response.ContentType = "application/json; charset=utf-8";
            var payload = new ApiResponse<object>(false, null, ex.Message, null, ex.ErrorCode);
            await context.Response.WriteAsync(JsonSerializer.Serialize(payload, JsonOpts));
        }
        catch (Microsoft.Data.SqlClient.SqlException sqlEx)
        {
            sw.Stop();
            _logger.LogError(sqlEx, "SQL Error on {Path}", context.Request.Path);
            var status = sqlEx.Number is 2627 or 2601 or 547 or 2628 or 8152 ? 400 : 500;
            var msg = sqlEx.Number switch
            {
                2627 or 2601 => $"Dữ liệu bị trùng mã hoặc vi phạm ràng buộc duy nhất ({sqlEx.Message}).",
                547 => $"Dữ liệu vi phạm ràng buộc kiểm tra (CHECK) hoặc khóa ngoại CSDL: {sqlEx.Message}",
                2628 or 8152 => $"Độ dài chuỗi vượt quá giới hạn cột quy định trong từ điển dữ liệu: {sqlEx.Message}",
                _ => $"Lỗi xử lý cơ sở dữ liệu: {sqlEx.Message}"
            };
            _appLogger.Log(new SystemLogEntry(
                DateTime.Now, "SQL_ERR", context.Request.Method, context.Request.Path,
                status, context.User.Identity?.Name ?? "anonymous",
                $"SQL_{sqlEx.Number}", sqlEx.Message, sw.ElapsedMilliseconds));

            context.Response.StatusCode = status;
            context.Response.ContentType = "application/json; charset=utf-8";
            var payload = new ApiResponse<object>(false, null, msg, null, $"SQL_{sqlEx.Number}");
            await context.Response.WriteAsync(JsonSerializer.Serialize(payload, JsonOpts));
        }
        catch (Exception ex)
        {
            sw.Stop();
            _logger.LogError(ex, "Unhandled exception on {Path}", context.Request.Path);
            _appLogger.Log(new SystemLogEntry(
                DateTime.Now, "CRITICAL", context.Request.Method, context.Request.Path,
                500, context.User.Identity?.Name ?? "anonymous",
                "INTERNAL_ERROR", ex.Message, sw.ElapsedMilliseconds));

            context.Response.StatusCode = 500;
            context.Response.ContentType = "application/json; charset=utf-8";
            var payload = new ApiResponse<object>(false, null, $"Lỗi hệ thống: {ex.Message}", null, "INTERNAL_ERROR");
            await context.Response.WriteAsync(JsonSerializer.Serialize(payload, JsonOpts));
        }
    }

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };
}
