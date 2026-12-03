import sql from 'mssql';
import 'dotenv/config';

let poolPromise: Promise<sql.ConnectionPool> | undefined;
export function getPool(): Promise<sql.ConnectionPool> {
  if (!poolPromise) {
    const password = process.env.DB_PASSWORD;
    if (!password || password === 'CHANGE_ME_LOCAL_ONLY') {
      throw new Error('Chưa cấu hình DB_PASSWORD trong backend/.env');
    }
    const config: sql.config = {
      server: process.env.DB_SERVER ?? '127.0.0.1',
      port: Number(process.env.DB_PORT ?? 1433),
      user: process.env.DB_USER ?? 'sa',
      password,
      database: process.env.DB_NAME ?? 'QLQS_DaiDoi',
      options: {
        encrypt: process.env.DB_ENCRYPT === 'true',
        trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE === 'true',
      },
      pool: { max: 5, min: 0, idleTimeoutMillis: 30000 },
    };
    poolPromise = new sql.ConnectionPool(config).connect().catch(error => {
      poolPromise = undefined;
      throw error;
    });
  }
  return poolPromise;
}
