import express from 'express';
import cors from 'cors';
import { quanNhanRouter } from './modules/quan-nhan/routes.js';

export const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json({ limit: '100kb' }));
app.get('/api/health', (_req, res) => res.json({ status: 'ok', project: 'QLQS-DaiDoi', mode: 'starter' }));
app.use('/api/quan-nhan', quanNhanRouter);
app.use((_req, res) => res.status(404).json({ error: 'Endpoint không tồn tại' }));
