using System.Data;
using Microsoft.Data.SqlClient;

namespace Qlqs.Api.Infrastructure;

public class DbHelper
{
    public string ConnectionString { get; }

    public DbHelper(IConfiguration config)
    {
        ConnectionString = config.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Missing DefaultConnection in appsettings.json");
    }

    public async Task<SqlConnection> OpenConnectionAsync()
    {
        var conn = new SqlConnection(ConnectionString);
        await conn.OpenAsync();
        return conn;
    }

    public async Task<T> RunInTransactionAsync<T>(
        Func<SqlConnection, SqlTransaction, Task<T>> action,
        IsolationLevel isolationLevel = IsolationLevel.Serializable)
    {
        await using var conn = await OpenConnectionAsync();
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync(isolationLevel);
        try
        {
            var result = await action(conn, tx);
            await tx.CommitAsync();
            return result;
        }
        catch
        {
            await tx.RollbackAsync();
            throw;
        }
    }

    public async Task<List<Dictionary<string, object?>>> QueryListAsync(
        string sql,
        object? parameters = null,
        SqlConnection? existingConn = null,
        SqlTransaction? tx = null,
        CommandType commandType = CommandType.Text)
    {
        if (existingConn != null)
        {
            await using var cmd = CreateCommand(existingConn, tx, sql, parameters, commandType);
            await using var reader = await cmd.ExecuteReaderAsync();
            return await ReadRowsAsync(reader);
        }

        await using var conn = await OpenConnectionAsync();
        await using var cmdNew = CreateCommand(conn, null, sql, parameters, commandType);
        await using var readerNew = await cmdNew.ExecuteReaderAsync();
        return await ReadRowsAsync(readerNew);
    }

    public async Task<Dictionary<string, object?>?> QueryFirstOrDefaultAsync(
        string sql,
        object? parameters = null,
        SqlConnection? existingConn = null,
        SqlTransaction? tx = null,
        CommandType commandType = CommandType.Text)
    {
        var rows = await QueryListAsync(sql, parameters, existingConn, tx, commandType);
        return rows.Count > 0 ? rows[0] : null;
    }

    public async Task<T?> ExecuteScalarAsync<T>(
        string sql,
        object? parameters = null,
        SqlConnection? existingConn = null,
        SqlTransaction? tx = null)
    {
        if (existingConn != null)
        {
            await using var cmd = CreateCommand(existingConn, tx, sql, parameters, CommandType.Text);
            var val = await cmd.ExecuteScalarAsync();
            return ConvertValue<T>(val);
        }

        await using var conn = await OpenConnectionAsync();
        await using var cmdNew = CreateCommand(conn, null, sql, parameters, CommandType.Text);
        var valNew = await cmdNew.ExecuteScalarAsync();
        return ConvertValue<T>(valNew);
    }

    public async Task<int> ExecuteAsync(
        string sql,
        object? parameters = null,
        SqlConnection? existingConn = null,
        SqlTransaction? tx = null)
    {
        if (existingConn != null)
        {
            await using var cmd = CreateCommand(existingConn, tx, sql, parameters, CommandType.Text);
            return await cmd.ExecuteNonQueryAsync();
        }

        await using var conn = await OpenConnectionAsync();
        await using var cmdNew = CreateCommand(conn, null, sql, parameters, CommandType.Text);
        return await cmdNew.ExecuteNonQueryAsync();
    }

    public Task<List<Dictionary<string, object?>>> ExecuteSpAsync(string spName, object? parameters = null)
        => QueryListAsync(spName, parameters, null, null, CommandType.StoredProcedure);

    private static SqlCommand CreateCommand(SqlConnection conn, SqlTransaction? tx, string sql, object? parameters, CommandType commandType)
    {
        var cmd = new SqlCommand(sql, conn, tx) { CommandType = commandType, CommandTimeout = 30 };
        if (parameters != null)
        {
            if (parameters is IDictionary<string, object?> dict)
            {
                foreach (var kv in dict)
                    cmd.Parameters.AddWithValue(kv.Key.StartsWith('@') ? kv.Key : "@" + kv.Key, kv.Value ?? DBNull.Value);
            }
            else
            {
                foreach (var prop in parameters.GetType().GetProperties())
                {
                    var val = prop.GetValue(parameters);
                    cmd.Parameters.AddWithValue("@" + prop.Name, val ?? DBNull.Value);
                }
            }
        }
        return cmd;
    }

    private static async Task<List<Dictionary<string, object?>>> ReadRowsAsync(SqlDataReader reader)
    {
        var list = new List<Dictionary<string, object?>>();
        var cols = Enumerable.Range(0, reader.FieldCount).Select(reader.GetName).ToArray();
        while (await reader.ReadAsync())
        {
            var row = new Dictionary<string, object?>(StringComparer.OrdinalIgnoreCase);
            for (int i = 0; i < cols.Length; i++)
            {
                var v = reader.IsDBNull(i) ? null : reader.GetValue(i);
                if (v is DateTime dt)
                {
                    row[cols[i]] = dt.TimeOfDay == TimeSpan.Zero && cols[i].StartsWith("ngay", StringComparison.OrdinalIgnoreCase)
                        ? dt.ToString("yyyy-MM-dd")
                        : dt.ToString("yyyy-MM-dd HH:mm:ss");
                }
                else if (v is TimeSpan ts)
                {
                    row[cols[i]] = ts.ToString(@"hh\:mm");
                }
                else
                {
                    row[cols[i]] = v;
                }
            }
            list.Add(row);
        }
        return list;
    }

    private static T? ConvertValue<T>(object? val)
    {
        if (val == null || val == DBNull.Value) return default;
        var targetType = Nullable.GetUnderlyingType(typeof(T)) ?? typeof(T);
        return (T)Convert.ChangeType(val, targetType);
    }
}
