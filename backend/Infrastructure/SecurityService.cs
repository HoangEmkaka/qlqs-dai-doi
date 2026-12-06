using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using Qlqs.Api.Common;

namespace Qlqs.Api.Infrastructure;

public class SecurityService
{
    private readonly string _jwtKey;
    private readonly string _jwtIssuer;
    private readonly string _jwtAudience;
    private readonly byte[] _aesKey;
    private readonly byte[] _hmacKey;

    public SecurityService(IConfiguration config)
    {
        _jwtKey = config["Security:JwtKey"] ?? throw new InvalidOperationException("Missing Security:JwtKey");
        _jwtIssuer = config["Security:JwtIssuer"] ?? "QLQS.DaiDoi159";
        _jwtAudience = config["Security:JwtAudience"] ?? "QLQS.WebClient";
        _aesKey = Convert.FromHexString(config["Security:AesKeyHex"] ?? "4a6f8c12e93b71d504fa88c31952e7b09d41c6a82f73e510b8942c6d71a3f50e");
        _hmacKey = Convert.FromHexString(config["Security:HmacKeyHex"] ?? "91b3c7d5e2f40816395a7c8e1b2d4f6082a4c6e813579bdf02468ace13579bdf");
    }

    public string HashPassword(string password) => BCrypt.Net.BCrypt.HashPassword(password, workFactor: 10);

    public bool VerifyPassword(string password, string hash) => BCrypt.Net.BCrypt.Verify(password, hash);

    public string GenerateJwt(string username, string vaitro, string hoten, string? maqn, string? madv)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.Name, username),
            new(ClaimTypes.Role, vaitro),
            new("hoten", hoten),
            new("maqn", maqn ?? ""),
            new("madv", madv ?? "")
        };
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_jwtKey));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(
            issuer: _jwtIssuer,
            audience: _jwtAudience,
            claims: claims,
            expires: DateTime.UtcNow.AddHours(12),
            signingCredentials: creds
        );
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    // Mã hóa cấp trường AES-256-GCM chuẩn bảo vệ quyền riêng tư khi lộ CSDL (Mục 4.11)
    public string? EncryptField(string? plainText)
    {
        if (string.IsNullOrEmpty(plainText)) return null;
        var nonce = RandomNumberGenerator.GetBytes(12);
        var plainBytes = Encoding.UTF8.GetBytes(plainText);
        var cipherBytes = new byte[plainBytes.Length];
        var tag = new byte[16];

        using var aes = new AesGcm(_aesKey, 16);
        aes.Encrypt(nonce, plainBytes, cipherBytes, tag);

        var combined = new byte[12 + 16 + cipherBytes.Length];
        Buffer.BlockCopy(nonce, 0, combined, 0, 12);
        Buffer.BlockCopy(tag, 0, combined, 12, 16);
        Buffer.BlockCopy(cipherBytes, 0, combined, 28, cipherBytes.Length);
        return "ENCv1:" + Convert.ToBase64String(combined);
    }

    public string? DecryptField(string? cipherToken)
    {
        if (string.IsNullOrEmpty(cipherToken)) return null;
        if (!cipherToken.StartsWith("ENCv1:")) return cipherToken;
        try
        {
            var raw = Convert.FromBase64String(cipherToken[6..]);
            var nonce = raw[..12];
            var tag = raw[12..28];
            var cipherBytes = raw[28..];
            var plainBytes = new byte[cipherBytes.Length];

            using var aes = new AesGcm(_aesKey, 16);
            aes.Decrypt(nonce, cipherBytes, tag, plainBytes);
            return Encoding.UTF8.GetString(plainBytes);
        }
        catch
        {
            return "[Lỗi giải mã]";
        }
    }

    public string? ComputeBlindIndex(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        using var hmac = new HMACSHA256(_hmacKey);
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(value.Trim().ToLowerInvariant()));
        return Convert.ToHexStringLower(hash);
    }

    public string ComputeSha256(string content)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(content));
        return Convert.ToHexStringLower(bytes);
    }

    public string PseudonymizeId(string maqn)
        => "QN_PSEUDO_" + ComputeBlindIndex(maqn)?[..10];

    public static string? MaskPhone(string? sdt, string role)
    {
        if (string.IsNullOrWhiteSpace(sdt)) return null;
        if (role is Roles.Admin or Roles.ChiHuy) return sdt;
        return sdt.Length >= 7 ? $"{sdt[..4]}***{sdt[^3..]}" : "***";
    }

    public static string? MaskMedicalText(string? text, string? mucRiengTu, string role, string? viewerMaQn, string? ownerMaQn)
    {
        if (string.IsNullOrWhiteSpace(text)) return text;
        if (role is Roles.Admin or Roles.ChiHuy) return text;
        if (!string.IsNullOrEmpty(viewerMaQn) && string.Equals(viewerMaQn, ownerMaQn, StringComparison.OrdinalIgnoreCase)) return text;
        if (string.Equals(mucRiengTu, "NHAY_CAM", StringComparison.OrdinalIgnoreCase))
            return "[Bệnh án nhạy cảm - Đã ẩn theo quyền riêng tư]";
        return text;
    }
}
