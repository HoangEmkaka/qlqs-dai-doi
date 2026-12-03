import { Router } from 'express';
import { getPool } from '../../db.js';

export const quanNhanRouter = Router();

// Demo đọc dữ liệu: API chưa bật xác thực; KHÔNG đưa lên mạng công cộng.
quanNhanRouter.get('/', async (_req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT TOP (50) q.MaQN, q.HoTen, q.CapBac, q.DoiTuong,
             d.TenDV, q.TrangThaiQuanLy
      FROM dbo.QUANNHAN q
      JOIN dbo.DONVI d ON d.MaDV = q.MaDV
      ORDER BY q.MaQN DESC
    `);
    res.json({ data: result.recordset });
  } catch (error) {
    console.error('Lỗi truy vấn QUANNHAN:', error);
    res.status(503).json({ error: 'Chưa kết nối được SQL Server hoặc chưa tạo CSDL.' });
  }
});
