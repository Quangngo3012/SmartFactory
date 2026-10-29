// Phiếu đề nghị xuất / nhập kho — PHẦN ĐẦU phiếu (schema.sql).
// MOD-4 mới cần đọc (QC "Kiểm hàng xuất kho" phải gắn phiếu Xuất NVL đã duyệt — F4.4); các dòng hàng (PhieuDeNghi_ChiTiet),
// quan hệ và nghiệp vụ duyệt / hoàn tất làm ở MOD-5 (F5.2–F5.6).
import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/db.js';

export const LOAI_PHIEU_DE_NGHI = ['XUAT_NVL', 'XUAT_DIEU_CHUYEN', 'XUAT_BAN', 'NHAP_NVL', 'TRA_LAI_SX'];
export const TRANG_THAI_PDN = ['CHO_DUYET', 'DA_DUYET', 'HOAN_THANH', 'TU_CHOI'];

const chuoi = (max, macDinh = '') => ({ type: DataTypes.STRING(max), allowNull: false, defaultValue: macDinh });

export default class PhieuDeNghi extends Model {}
PhieuDeNghi.init({
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, field: 'Id' },
  maPhieu: { type: DataTypes.STRING(30), allowNull: false, unique: true },
  loaiPhieu: { type: DataTypes.STRING(20), allowNull: false },
  phieuXuatGocId: { type: DataTypes.INTEGER, allowNull: true },  // TRA_LAI_SX → phiếu XUAT_NVL gốc
  phieuTraLaiId: { type: DataTypes.INTEGER, allowNull: true },   // XUAT_NVL xuất bù → phiếu trả lại
  ngay: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  nguoiDeNghi: chuoi(100),
  boPhan: chuoi(100),
  khoXuat: chuoi(150, 'Kho Dĩ An Bình Dương'),
  khoNhap: chuoi(150),
  lyDo: chuoi(1000),
  phuongTienVC: chuoi(150),
  benChiuPhiVC: chuoi(100),
  maSoThue: chuoi(30),
  soDienThoai: chuoi(30),
  trangThai: chuoi(20, 'CHO_DUYET'),
  nguoiTaoId: { type: DataTypes.INTEGER, allowNull: false, field: 'nguoiTao' },
  nguoiDuyetId: { type: DataTypes.INTEGER, allowNull: true, field: 'nguoiDuyet' },
  ngayDuyet: { type: DataTypes.DATE, allowNull: true },
  ghiChu: chuoi(1000),
}, { sequelize, modelName: 'PhieuDeNghi', tableName: 'PhieuDeNghi' });
