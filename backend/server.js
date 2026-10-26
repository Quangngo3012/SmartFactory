import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);
import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import mongoSanitize from 'express-mongo-sanitize';
import logger from './utils/logger.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';

// Cấu hình biến môi trường
dotenv.config();

const app = express();

// Middlewares
app.use(express.json({ limit: '1mb' })); // 1mb đủ cho logo base64; chặn payload quá lớn
app.use((req, _res, next) => {
  if (req.body) {
    req.body = mongoSanitize.sanitize(req.body, { replaceWith: '_' });
  }
  if (req.params) {
    req.params = mongoSanitize.sanitize(req.params, { replaceWith: '_' });
  }
  next();
});
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('CORS not allowed'));
  },
  credentials: true,
  optionsSuccessStatus: 204
}));
app.use(helmet());
app.use(morgan('dev'));

import authRoutes from './routes/authRoutes.js';
import hangHoaRoutes from './routes/hangHoaRoutes.js';
import bomRoutes from './routes/bomRoutes.js';
import tonKhoRoutes from './routes/tonKhoRoutes.js';
import khsxRoutes from './routes/khsxRoutes.js';
import qaqcRoutes from './routes/qaqcRoutes.js';
import phieuNhapXuatRoutes from './routes/phieuNhapXuatRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import doiTacRoutes from './routes/doiTacRoutes.js';
import toSanXuatRoutes from './routes/toSanXuatRoutes.js';
import lenhSanXuatRoutes from './routes/lenhSanXuatRoutes.js';
import phieuDeNghiRoutes from './routes/phieuDeNghiRoutes.js';
import cauHinhRoutes from './routes/cauHinhRoutes.js';
import khoRoutes from './routes/khoRoutes.js';

// Định tuyến API
app.use('/api/auth', authRoutes);
app.use('/api/hanghoa', hangHoaRoutes);
app.use('/api/bom', bomRoutes);
app.use('/api/tonkho', tonKhoRoutes);
app.use('/api/khsx', khsxRoutes);
app.use('/api/qaqc', qaqcRoutes);
app.use('/api/phieunhapxuat', phieuNhapXuatRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/doitac', doiTacRoutes);
app.use('/api/tosanxuat', toSanXuatRoutes);
app.use('/api/lenhsx', lenhSanXuatRoutes);
app.use('/api/phieudenghi', phieuDeNghiRoutes);
app.use('/api/cauhinh', cauHinhRoutes);
app.use('/api/kho', khoRoutes);

// Route kiểm tra cơ bản
app.get('/', (req, res) => {
  res.json({ message: 'Chào mừng bạn đến với API Hệ thống Quản lý Sản xuất & Kho SmartFactory' });
});

// Middleware xử lý lỗi
app.use(notFound);
app.use(errorHandler);

// Kết nối MongoDB
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI);
    logger.info('MongoDB connected', { host: conn.connection.host });
  } catch (error) {
    logger.error('MongoDB connection error', { message: error.message, stack: error.stack });
    process.exit(1);
  }
};

// Khởi động Server
const PORT = process.env.PORT || 5001;
if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, async () => {
    await connectDB();
    logger.info('Server started', { env: process.env.NODE_ENV, port: PORT });
  });
}

export { app, connectDB };
