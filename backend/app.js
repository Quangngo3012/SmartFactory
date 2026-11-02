// Ứng dụng Express — tách khỏi server.js để kiểm thử (supertest) dùng được mà không mở cổng mạng.
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { QueryTypes } from 'sequelize';
import sequelize from './config/db.js';
import './models/index.js';
import logger from './utils/logger.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import hangHoaRoutes from './routes/hangHoaRoutes.js';
import khoRoutes from './routes/khoRoutes.js';
import toSanXuatRoutes from './routes/toSanXuatRoutes.js';
import doiTacRoutes from './routes/doiTacRoutes.js';
import cauHinhRoutes from './routes/cauHinhRoutes.js';
import phieuNhapXuatRoutes from './routes/phieuNhapXuatRoutes.js';
import bomRoutes from './routes/bomRoutes.js';
import khsxRoutes from './routes/khsxRoutes.js';
import lenhSanXuatRoutes from './routes/lenhSanXuatRoutes.js';
import qaqcRoutes from './routes/qaqcRoutes.js';
import phieuDeNghiRoutes from './routes/phieuDeNghiRoutes.js';
import tonKhoRoutes from './routes/tonKhoRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';

const app = express();

app.use(helmet());

const nguonDuocPhep = (process.env.CORS_ORIGINS || 'http://localhost:5175')
  .split(',').map((o) => o.trim()).filter(Boolean);
app.use(cors({
  origin(origin, cb) {
    if (!origin || nguonDuocPhep.includes(origin)) return cb(null, true);
    const loi = new Error('Nguồn gọi API không được phép (CORS)');
    loi.status = 403;
    return cb(loi);
  },
  credentials: true,
  optionsSuccessStatus: 204,
}));

app.use(express.json({ limit: '1mb' })); // 1 MB đủ cho logo base64 (F2.4), chặn thân request quá lớn
if (process.env.NODE_ENV === 'development') app.use(morgan('dev'));

// Kiểm tra sống: máy chủ chạy + CSDL trả lời. Không lộ phiên bản / cấu hình (xem F2.5 cho Quản trị).
app.get('/api/health', async (req, res) => {
  try {
    await sequelize.query('SELECT 1 AS ok', { type: QueryTypes.SELECT });
    res.json({ trangThai: 'ok', csdl: 'ok' });
  } catch (err) {
    logger.error(`Health check: ${err.message}`);
    res.status(503).json({ trangThai: 'loi', csdl: 'khong_ket_noi', message: 'Không kết nối được cơ sở dữ liệu' });
  }
});

// ---- Các module đã chuyển sang SQL Server — gắn dần theo thứ tự SRS Phần 0 mục 0.6 ----
app.use('/api/auth', authRoutes); // MOD-1 · Xác thực & Người dùng
app.use('/api/hanghoa', hangHoaRoutes); // MOD-2 · Danh mục — hàng hoá
app.use('/api/kho', khoRoutes); // MOD-2 · Danh mục — kho
app.use('/api/tosanxuat', toSanXuatRoutes); // MOD-2 · Danh mục — tổ sản xuất
app.use('/api/doitac', doiTacRoutes); // MOD-2 · Danh mục — đối tác
app.use('/api/cauhinh', cauHinhRoutes); // MOD-2 · Cấu hình công ty + thông tin hệ thống
app.use('/api/phieunhapxuat', phieuNhapXuatRoutes); // MOD-5 · Phiếu nhập / xuất kho (F5.0, F5.1)
app.use('/api/bom', bomRoutes); // MOD-3 · Định mức BOM
app.use('/api/khsx', khsxRoutes); // MOD-3 · Kế hoạch sản xuất + bóc tách (MRP)
app.use('/api/lenhsx', lenhSanXuatRoutes); // MOD-4 · Lệnh sản xuất (F4.1–F4.3)
app.use('/api/qaqc', qaqcRoutes); // MOD-4 · Kiểm tra chất lượng (F4.4, F4.5)
app.use('/api/phieudenghi', phieuDeNghiRoutes); // MOD-5 · Phiếu đề nghị xuất / nhập (F5.2–F5.6)
app.use('/api/tonkho', tonKhoRoutes); // MOD-6 · Tồn kho, thẻ kho, báo cáo nhập – xuất – tồn (F6.1–F6.3)
app.use('/api/dashboard', dashboardRoutes); // MOD-6 · Trang chủ

app.use(notFound);
app.use(errorHandler);

export default app;
