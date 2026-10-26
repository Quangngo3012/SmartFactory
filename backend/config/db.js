// Kết nối SQL Server qua Sequelize + tedious (SRS Phần 0 — D1, D2).
// CSDL do DATN/sql/*.sql tạo và quản lý → KHÔNG BAO GIỜ gọi sequelize.sync().
import 'dotenv/config';
import { Sequelize, QueryTypes } from 'sequelize';
import logger from '../utils/logger.js';

const laKiemThu = process.env.NODE_ENV === 'test';
export const tenCSDL = laKiemThu
  ? (process.env.DB_NAME_TEST || 'QLSX_XuongGT_Test')
  : (process.env.DB_NAME || 'QLSX_XuongGT');

// Kiểm thử tạo lại dữ liệu từ đầu → chặn cứng việc lỡ trỏ vào CSDL thật (SRS D11)
if (laKiemThu && !/_Test$/.test(tenCSDL)) {
  throw new Error(`Kiểm thử chỉ được chạy trên CSDL *_Test (đang cấu hình: ${tenCSDL})`);
}

export const sequelize = new Sequelize(tenCSDL, process.env.DB_USER, process.env.DB_PASSWORD, {
  dialect: 'mssql',
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 1433,
  // Cột thời gian mặc định SYSDATETIME() = giờ địa phương, kiểu DATETIME2 (không lưu múi giờ).
  // Vì vậy: GHI theo giờ +07:00 (timezone) và ĐỌC coi là giờ địa phương (useUTC: false) — nếu để mặc định
  // (UTC) thì giờ do ứng dụng ghi và giờ do CSDL tự điền sẽ lệch nhau 7 tiếng.
  timezone: process.env.DB_TIMEZONE || '+07:00',
  dialectOptions: {
    options: {
      useUTC: false,
      encrypt: true,
      trustServerCertificate: true, // SQL Express trên máy dev dùng chứng chỉ tự ký
      requestTimeout: 30000,
    },
  },
  define: { freezeTableName: true, timestamps: true },
  pool: { max: 10, min: 0, idle: 10000, acquire: 30000 },
  logging: process.env.DB_LOG === '1' ? (sql) => logger.debug(sql) : false,
});

// Thử kết nối + trả vài thông tin để in lúc khởi động và kiểm thử
export async function kiemTraKetNoi() {
  if (!process.env.DB_USER || !process.env.DB_PASSWORD) {
    throw new Error('Chưa cấu hình DB_USER / DB_PASSWORD trong backend/.env — chạy "npm run db:login" để tạo login SQL');
  }
  const [tt] = await sequelize.query(
    `SELECT DB_NAME() AS csdl, SUSER_SNAME() AS dangNhap,
            CAST(SERVERPROPERTY('ProductVersion') AS NVARCHAR(30)) AS phienBan, SYSDATETIME() AS gioMayChu`,
    { type: QueryTypes.SELECT },
  );
  return tt;
}

export default sequelize;
