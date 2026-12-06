using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Qlqs.Api.Common;
using Qlqs.Api.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton<AppLogger>();
builder.Services.AddSingleton<DbHelper>();
builder.Services.AddSingleton<SecurityService>();
builder.Services.AddSingleton<AuditAndGuardService>();
builder.Services.AddSingleton<DatabaseInitializer>();
builder.Services.AddMemoryCache();

builder.Services.AddControllers()
    .ConfigureApiBehaviorOptions(options =>
    {
        options.InvalidModelStateResponseFactory = ctx =>
        {
            var errors = ctx.ModelState.Values
                .SelectMany(v => v.Errors)
                .Select(e => e.ErrorMessage)
                .ToList();
            var msg = string.Join("; ", errors);
            return new Microsoft.AspNetCore.Mvc.BadRequestObjectResult(
                new ApiResponse<object>(false, null, $"Dữ liệu đầu vào không hợp lệ: {msg}", errors, "VALIDATION_ERROR"));
        };
    });

builder.Services.AddCors(options =>
{
    options.AddPolicy("LocalClient", policy =>
        policy.WithOrigins("http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:4173")
              .AllowAnyHeader()
              .AllowAnyMethod());
});

var jwtKey = builder.Configuration["Security:JwtKey"] ?? throw new InvalidOperationException("Missing JwtKey");
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Security:JwtIssuer"] ?? "QLQS.DaiDoi159",
            ValidAudience = builder.Configuration["Security:JwtAudience"] ?? "QLQS.WebClient",
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ClockSkew = TimeSpan.FromMinutes(2)
        };
        options.Events = new JwtBearerEvents
        {
            OnChallenge = async context =>
            {
                context.HandleResponse();
                context.Response.StatusCode = 401;
                context.Response.ContentType = "application/json; charset=utf-8";
                await context.Response.WriteAsJsonAsync(new ApiResponse<object>(
                    false, null, "Yêu cầu đăng nhập (thiếu hoặc sai Bearer Token).", null, "UNAUTHORIZED"));
            }
        };
    });

builder.Services.AddAuthorization();

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "QLQS Đại Đội 159 API (.NET 9)", Version = "v1" });
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "Nhập: Bearer {token}",
        Name = "Authorization",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.ApiKey,
        Scheme = "Bearer"
    });
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

app.UseMiddleware<GlobalExceptionMiddleware>();
app.UseCors("LocalClient");
app.UseSwagger();
app.UseSwaggerUI();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/api/health", async (DbHelper db) =>
{
    try
    {
        var count = await db.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM dbo.QUANNHAN");
        return Results.Ok(new ApiResponse<object>(true, new
        {
            status = "ok",
            project = "QLQS-DaiDoi-159",
            backend = "ASP.NET Core 9.0 C#",
            database = "SQL Server Connected",
            totalSoldiers = count,
            serverTime = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss")
        }, "Hệ thống hoạt động bình thường."));
    }
    catch (Exception ex)
    {
        return Results.Json(new ApiResponse<object>(false, null, $"Lỗi kết nối CSDL: {ex.Message}", null, "DB_DISCONNECTED"), statusCode: 503);
    }
});

app.MapControllers();

using (var scope = app.Services.CreateScope())
{
    var initializer = scope.ServiceProvider.GetRequiredService<DatabaseInitializer>();
    await initializer.InitializeAsync();
}

app.Run();
