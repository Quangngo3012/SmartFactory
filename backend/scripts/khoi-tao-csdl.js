// Khởi tạo CSDL cho bản triển khai Docker / Dokploy (Linux) — thay cho db:login + db:demo vốn chạy bằng PowerShell trên Windows.
//
//   node scripts/khoi-tao-csdl.js
//
// Làm theo thứ tự, chạy lại nhiều lần vẫn an toàn:
//   1. Chờ SQL Server sẵn sàng (container SQL thường lên chậm hơn ứng dụng).
//   2. Chưa có CSDL DB_NAME → tạo mới (Vietnamese_CI_AS, AUTO_CLOSE OFF).
//   3. CSDL CHƯA CÓ BẢNG NÀO → chạy schema.sql + bom_mrp.sql (+ sample_data.sql nếu DU_LIEU_MAU=1).
//      Đã có bảng → BỎ QUA (schema.sql xoá rồi tạo lại bảng — chạy lại sẽ mất dữ liệu).
//   4. Tạo / cập nhật mật khẩu login ứng dụng DB_USER, cấp quyền tối thiểu (đọc, ghi, EXECUTE) — như tao-login.ps1.
//   5. Tài khoản đăng nhập web:
//      - DU_LIEU_MAU=1: đổi mật khẩu MỌI tài khoản mẫu thành MAT_KHAU_TAI_KHOAN_MAU (mật khẩu mẫu nằm công khai trên GitHub).
//      - Không có dữ liệu mẫu: chưa có người dùng nào → tạo Quản trị đầu tiên từ QUAN_TRI_EMAIL + QUAN_TRI_MAT_KHAU.
//
// Biến môi trường: DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD (login ứng dụng)
//                  DB_ADMIN_USER (mặc định sa), DB_ADMIN_PASSWORD — chỉ cần cho bước khởi tạo, xong có thể xoá
//                  THU_MUC_SQL (mặc định ../DATN/sql so với backend; trong image Docker là /app/sql)
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { Sequelize, QueryTypes } from 'sequelize';

const env = process.env;
const thuMucSql = env.THU_MUC_SQL || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../DATN/sql');
const csdl = env.DB_NAME || 'SmartFactory';
const login = env.DB_USER || 'smartfactory_app';
const duLieuMau = env.DU_LIEU_MAU === '1';

const dung = (thongBao) => { console.error(`!! ${thongBao}`); process.exit(1); };
const tenHopLe = (ten, loai) => { if (!/^[A-Za-z][A-Za-z0-9_]{0,99}$/.test(ten)) dung(`Tên ${loai} không hợp lệ: ${ten}`); };
tenHopLe(csdl, 'CSDL');
tenHopLe(login, 'login');
if (!env.DB_ADMIN_PASSWORD) dung('Thiếu DB_ADMIN_PASSWORD (mật khẩu tài khoản quản trị SQL Server, ví dụ sa)');
if (!env.DB_PASSWORD) dung('Thiếu DB_PASSWORD (mật khẩu login ứng dụng sẽ được tạo)');
if (duLieuMau && (env.MAT_KHAU_TAI_KHOAN_MAU || '').length < 8) {
  dung('DU_LIEU_MAU=1 thì phải đặt MAT_KHAU_TAI_KHOAN_MAU (≥ 8 ký tự) — mật khẩu mẫu trong repo là công khai');
}

const ketNoi = (tenCsdl) => new Sequelize(tenCsdl, env.DB_ADMIN_USER || 'sa', env.DB_ADMIN_PASSWORD, {
  dialect: 'mssql',
  host: env.DB_HOST || 'localhost',
  port: Number(env.DB_PORT) || 1433,
  logging: false,
  dialectOptions: { options: { encrypt: true, trustServerCertificate: true, requestTimeout: 300000 } },
  pool: { max: 1, min: 0 },
});

// ---- 1. Chờ SQL Server ----
const master = ketNoi('master');
for (let lan = 1; ; lan++) {
  try { await master.authenticate(); break; } catch (err) {
    if (lan >= 30) dung(`Không kết nối được SQL Server ${env.DB_HOST}:${env.DB_PORT || 1433} — ${err.message}`);
    console.log(`.. chờ SQL Server (${lan}/30): ${err.message}`);
    await new Promise((r) => setTimeout(r, 3000));
  }
}

// ---- 2. Tạo CSDL ----
const [{ id }] = await master.query('SELECT DB_ID(:ten) AS id', { replacements: { ten: csdl }, type: QueryTypes.SELECT });
if (id === null) {
  await master.query(`CREATE DATABASE [${csdl}] COLLATE Vietnamese_CI_AS`);
  await master.query(`ALTER DATABASE [${csdl}] SET AUTO_CLOSE OFF`);
  console.log(`== Đã tạo CSDL ${csdl} (Vietnamese_CI_AS, AUTO_CLOSE OFF)`);
}

// ---- 4a. Login ứng dụng (tạo trước để CREATE USER ở bước 4b dùng được) ----
await master.query(`
DECLARE @sql NVARCHAR(MAX);
IF SUSER_ID(:ten) IS NULL
    SET @sql = N'CREATE LOGIN ' + QUOTENAME(:ten) + N' WITH PASSWORD = ' + QUOTENAME(:mk, N'''')
             + N', CHECK_POLICY = ON, CHECK_EXPIRATION = OFF, DEFAULT_DATABASE = ' + QUOTENAME(:csdl);
ELSE
    SET @sql = N'ALTER LOGIN ' + QUOTENAME(:ten) + N' WITH PASSWORD = ' + QUOTENAME(:mk, N'''');
EXEC (@sql);`, { replacements: { ten: login, mk: env.DB_PASSWORD, csdl } });
console.log(`== Login ứng dụng ${login} đã sẵn sàng`);
await master.close();

// ---- 3. Dựng bảng (chỉ khi CSDL còn trống) ----
const db = ketNoi(csdl);
const [{ soBang }] = await db.query("SELECT COUNT(*) AS soBang FROM sys.tables WHERE is_ms_shipped = 0", { type: QueryTypes.SELECT });
const chayFile = async (ten) => {
  const dong = fs.readFileSync(path.join(thuMucSql, ten), 'utf8').replace(/^﻿/, '').split(/\r?\n/);
  let khoi = [];
  let dongDau = 1;
  const chayKhoi = async (soDong) => {
    const sql = khoi.join('\n');
    if (sql.trim()) {
      try { await db.query(sql, { raw: true }); } catch (err) {
        dung(`${ten}, khối bắt đầu dòng ${dongDau}: ${err.parent?.message || err.message}`);
      }
    }
    khoi = []; dongDau = soDong + 1;
  };
  for (let i = 0; i < dong.length; i++) {
    if (/^\s*GO\s*(--.*)?$/i.test(dong[i])) await chayKhoi(i + 1); else khoi.push(dong[i]);
  }
  await chayKhoi(dong.length);
  console.log(`== Đã chạy ${ten}`);
};
const moiDung = soBang === 0;
if (moiDung) {
  await chayFile('schema.sql');
  await chayFile('bom_mrp.sql');
  if (duLieuMau) await chayFile('sample_data.sql');
} else {
  console.log(`-- CSDL ${csdl} đã có ${soBang} bảng → giữ nguyên dữ liệu, không chạy lại schema`);
}

// ---- 4b. Quyền tối thiểu cho login ứng dụng ----
// EXEC (...) chỉ nhận chuỗi / biến ghép lại, không gọi hàm bên trong → QUOTENAME trước vào biến @q
await db.query(`
DECLARE @ten SYSNAME = :ten;
DECLARE @q NVARCHAR(300) = QUOTENAME(@ten);
IF DATABASE_PRINCIPAL_ID(@ten) IS NULL EXEC (N'CREATE USER ' + @q + N' FOR LOGIN ' + @q);
-- CSDL khôi phục từ .bak của máy khác: user đã có nhưng "mồ côi" (SID của login máy cũ) → gắn lại vào login ở máy này
ELSE EXEC (N'ALTER USER ' + @q + N' WITH LOGIN = ' + @q);
EXEC (N'ALTER ROLE db_datareader ADD MEMBER ' + @q);
EXEC (N'ALTER ROLE db_datawriter ADD MEMBER ' + @q);
EXEC (N'GRANT EXECUTE TO ' + @q);`, { replacements: { ten: login } });
console.log(`== Đã cấp quyền đọc / ghi / EXECUTE trên ${csdl} cho ${login}`);

// ---- 5. Tài khoản đăng nhập web ----
if (moiDung && duLieuMau) {
  const bam = await bcrypt.hash(env.MAT_KHAU_TAI_KHOAN_MAU, 10);
  await db.query('UPDATE dbo.NguoiDung SET matKhau = :bam, updatedAt = SYSDATETIME()', { replacements: { bam } });
  console.log('== Đã đổi mật khẩu mọi tài khoản mẫu thành MAT_KHAU_TAI_KHOAN_MAU');
}
const [{ soNguoi }] = await db.query('SELECT COUNT(*) AS soNguoi FROM dbo.NguoiDung', { type: QueryTypes.SELECT });
if (soNguoi === 0) {
  if (!env.QUAN_TRI_EMAIL || (env.QUAN_TRI_MAT_KHAU || '').length < 8) {
    dung('Chưa có tài khoản nào: đặt QUAN_TRI_EMAIL và QUAN_TRI_MAT_KHAU (≥ 8 ký tự) để tạo Quản trị đầu tiên');
  }
  const bam = await bcrypt.hash(env.QUAN_TRI_MAT_KHAU, 10);
  await db.query(`INSERT dbo.NguoiDung (maNhanVien, hoTen, email, matKhau, vaiTro) VALUES ('NV001', N'Quản trị hệ thống', :email, :bam, 'ADMIN')`,
    { replacements: { email: env.QUAN_TRI_EMAIL.trim().toLowerCase(), bam } });
  console.log(`== Đã tạo tài khoản Quản trị đầu tiên: ${env.QUAN_TRI_EMAIL}`);
}
await db.close();
console.log('== Khởi tạo CSDL xong');
