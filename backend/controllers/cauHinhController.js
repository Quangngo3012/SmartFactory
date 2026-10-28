// MOD-2 · Cấu hình công ty (F2.4) và thông tin hệ thống (F2.5) — story US-AD-05.
import { createRequire } from 'node:module';
import { QueryTypes } from 'sequelize';
import sequelize, { tenCSDL } from '../config/db.js';
import { CauHinhHeThong } from '../models/DanhMuc.js';

const { version: PHIEN_BAN } = createRequire(import.meta.url)('../package.json');
const TRUONG = ['tenCongTy', 'maSoThue', 'diaChi', 'soDienThoai', 'email', 'website', 'logo'];

// F2.4 · GET /api/cauhinh — mọi vai trò (đầu phiếu in cần tên, địa chỉ, logo công ty)
export const getCauHinh = async (req, res) => {
  res.json(await CauHinhHeThong.layCauHinh());
};

// F2.4 · PUT /api/cauhinh — ADMIN. Ghi lại ai sửa lần cuối.
export const updateCauHinh = async (req, res) => {
  const cauHinh = await CauHinhHeThong.layCauHinh();
  for (const t of TRUONG) if (req.body[t] !== undefined) cauHinh[t] = req.body[t] ?? '';
  cauHinh.nguoiCapNhat = req.user.id;
  await cauHinh.save();
  res.json(cauHinh);
};

// F2.5 · GET /api/cauhinh/system-info — ADMIN. Không trả tên đăng nhập / mật khẩu CSDL.
export const getSystemInfo = async (req, res) => {
  const [[csdl], [soLieu]] = await Promise.all([
    sequelize.query(`SELECT CAST(SERVERPROPERTY('ProductVersion') AS NVARCHAR(30)) AS phienBanSQLServer,
                            CAST(SERVERPROPERTY('Edition') AS NVARCHAR(100)) AS banSQLServer`, { type: QueryTypes.SELECT }),
    sequelize.query(`SELECT (SELECT COUNT(*) FROM dbo.NguoiDung)     AS nguoiDung,
                            (SELECT COUNT(*) FROM dbo.HangHoa)       AS hangHoa,
                            (SELECT COUNT(*) FROM dbo.Kho)           AS kho,
                            (SELECT COUNT(*) FROM dbo.ToSanXuat)     AS toSanXuat,
                            (SELECT COUNT(*) FROM dbo.DoiTac)        AS doiTac,
                            (SELECT COUNT(*) FROM dbo.PhieuNhapXuat) AS phieuNhapXuat,
                            (SELECT COUNT(*) FROM dbo.PhieuDeNghi)   AS phieuDeNghi`, { type: QueryTypes.SELECT }),
  ]);
  res.json({
    phienBan: PHIEN_BAN,
    nodeVersion: process.version,
    moiTruong: process.env.NODE_ENV || 'development',
    uptimeGiay: Math.floor(process.uptime()),
    thoiGianServer: new Date().toISOString(),
    csdl: {
      ketNoi: true, // tới được đây nghĩa là vừa truy vấn thành công
      ten: tenCSDL,
      mayChu: `${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || 1433}`,
      ...csdl,
    },
    soLieu,
  });
};
