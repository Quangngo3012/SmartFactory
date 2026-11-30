// Điểm khởi động backend bản đồ án: kiểm tra kết nối SQL Server trước, được mới mở cổng.
import app from './app.js';
import { kiemTraKetNoi } from './config/db.js';
import logger from './utils/logger.js';

const PORT = Number(process.env.PORT) || 5002; // 5001 là app thật của xưởng (SRS D5)

try {
  const tt = await kiemTraKetNoi();
  app.listen(PORT, () => {
    logger.info(`Backend SmartFactory (SQL Server) chạy ở cổng ${PORT} — CSDL ${tt.csdl}, login ${tt.dangNhap}, SQL Server ${tt.phienBan}`);
  });
} catch (err) {
  logger.error(`Không kết nối được SQL Server: ${err.message}`);
  logger.error('Kiểm tra backend/.env (DB_HOST, DB_PORT, DB_USER, DB_PASSWORD). Chưa có login thì chạy: npm run db:login');
  process.exit(1);
}
