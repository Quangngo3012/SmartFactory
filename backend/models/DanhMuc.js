// Các bảng danh mục đơn giản (schema.sql) — MOD-2, SRS Bước 5 F2.3, F2.4.
// Gom một file vì cùng một khuôn: mã duy nhất + tên + trạng thái dùng / ngừng dùng.
import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/db.js';

export const LOAI_DOI_TAC = ['NCC', 'DAI_LY', 'KHACH_LE'];

// Mỗi cột một object khai báo riêng (dùng chung object → Sequelize trỏ nhiều cột về một cột, xem M3 mục 3.1)
const khoaChinh = () => ({ type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, field: 'Id' });
const chuoi = (doDai, macDinh) => ({ type: DataTypes.STRING(doDai), allowNull: macDinh === null, defaultValue: macDinh ?? undefined });
const dangDung = () => ({ type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }); // BIT: 1 = đang dùng

export class Kho extends Model {}
Kho.init({
  id: khoaChinh(),
  maKho: { type: DataTypes.STRING(20), allowNull: false, unique: true }, // ứng dụng tự viết HOA
  tenKho: { type: DataTypes.STRING(150), allowNull: false },
  diaChi: chuoi(255, ''),
  moTa: chuoi(255, ''),
  trangThai: dangDung(),
}, { sequelize, modelName: 'Kho', tableName: 'Kho' });

export class ToSanXuat extends Model {}
ToSanXuat.init({
  id: khoaChinh(),
  maTo: { type: DataTypes.STRING(20), allowNull: false, unique: true },
  tenTo: { type: DataTypes.STRING(150), allowNull: false },
  moTa: chuoi(255, null),
  trangThai: dangDung(),
}, { sequelize, modelName: 'ToSanXuat', tableName: 'ToSanXuat' });

export class DoiTac extends Model {}
DoiTac.init({
  id: khoaChinh(),
  maDoiTac: { type: DataTypes.STRING(50), allowNull: false, unique: true },
  tenDoiTac: { type: DataTypes.STRING(200), allowNull: false },
  loaiDoiTac: { type: DataTypes.STRING(20), allowNull: false, validate: { isIn: [LOAI_DOI_TAC] } },
  soDienThoai: chuoi(30, null),
  diaChi: chuoi(255, null),
  email: chuoi(100, null),
  ghiChu: chuoi(500, null),
  trangThai: dangDung(),
}, { sequelize, modelName: 'DoiTac', tableName: 'DoiTac' });

// Đúng MỘT dòng, Id = 1 — CSDL tự chặn dòng thứ hai bằng CK_CauHinh_singleton
export class CauHinhHeThong extends Model {
  // Chưa có dòng nào (CSDL mới) → tự tạo với giá trị mặc định của schema
  static async layCauHinh() {
    const [cauHinh] = await CauHinhHeThong.findOrCreate({ where: { id: 1 }, defaults: { id: 1 } });
    return cauHinh;
  }
}
CauHinhHeThong.init({
  id: { type: DataTypes.INTEGER, primaryKey: true, field: 'Id', defaultValue: 1 }, // KHÔNG tự tăng
  tenCongTy: chuoi(200, 'CÔNG TY TNHH GIA THÁI'),
  maSoThue: chuoi(30, ''),
  diaChi: chuoi(255, ''),
  soDienThoai: chuoi(30, ''),
  email: chuoi(100, ''),
  website: chuoi(150, ''),
  logo: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' }, // NVARCHAR(MAX): URL hoặc ảnh base64
  nguoiCapNhat: { type: DataTypes.INTEGER, allowNull: true },
}, { sequelize, modelName: 'CauHinhHeThong', tableName: 'CauHinhHeThong' });
