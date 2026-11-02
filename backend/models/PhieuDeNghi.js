// Phiếu đề nghị xuất / nhập kho (schema.sql) — MOD-5, SRS Bước 5 F5.2–F5.6.
// Tên quan hệ (nguoiTao, nguoiDuyet, phieuXuatGoc, phieuTraLai, danhSachHang) trùng hình dạng JSON giao diện đang dùng.
// Dòng hàng CHỤP LẠI mã / tên / ĐVT lúc lập phiếu → phiếu in sau này không đổi khi danh mục đổi tên.
import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/db.js';

export const LOAI_PHIEU_DE_NGHI = ['XUAT_NVL', 'XUAT_DIEU_CHUYEN', 'XUAT_BAN', 'NHAP_NVL', 'TRA_LAI_SX'];
export const TRANG_THAI_PDN = ['CHO_DUYET', 'DA_DUYET', 'HOAN_THANH', 'TU_CHOI'];

// Mỗi cột một object khai báo riêng (xem M3 mục 3.1)
const chuoi = (max, macDinh = '') => ({ type: DataTypes.STRING(max), allowNull: false, defaultValue: macDinh });
const so4 = () => ({ type: DataTypes.DECIMAL(18, 4), allowNull: false, defaultValue: 0 });
const khoaChinh = () => ({ type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, field: 'Id' });

export default class PhieuDeNghi extends Model {}
PhieuDeNghi.init({
  id: khoaChinh(),
  maPhieu: { type: DataTypes.STRING(30), allowNull: false, unique: true },
  loaiPhieu: { type: DataTypes.STRING(20), allowNull: false },
  phieuXuatGocId: { type: DataTypes.INTEGER, allowNull: true },  // TRA_LAI_SX → phiếu XUAT_NVL gốc
  phieuTraLaiId: { type: DataTypes.INTEGER, allowNull: true },   // XUAT_NVL xuất bù → phiếu trả lại
  ngay: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  nguoiDeNghi: chuoi(100),
  // S4 — khoá ngoại thay chuỗi tên. Bộ phận đề nghị = tổ (bắt buộc với xuất NVL / trả lại — CK_PDN_toBatBuoc)
  toSanXuatId: { type: DataTypes.INTEGER, allowNull: true },
  khoXuatId: { type: DataTypes.INTEGER, allowNull: false },  // kho NHẬN với phiếu nhập NVL / trả lại
  khoNhapId: { type: DataTypes.INTEGER, allowNull: true },   // chỉ XUAT_DIEU_CHUYEN (CK_PDN_khoNhap)
  lyDo: chuoi(1000),
  phuongTienVC: chuoi(150),  // XUAT_DIEU_CHUYEN
  benChiuPhiVC: chuoi(100),  // XUAT_DIEU_CHUYEN
  maSoThue: chuoi(30),       // XUAT_BAN
  soDienThoai: chuoi(30),    // XUAT_BAN
  trangThai: chuoi(20, 'CHO_DUYET'),
  nguoiTaoId: { type: DataTypes.INTEGER, allowNull: false, field: 'nguoiTao' },
  nguoiDuyetId: { type: DataTypes.INTEGER, allowNull: true, field: 'nguoiDuyet' },
  ngayDuyet: { type: DataTypes.DATE, allowNull: true },
  ghiChu: chuoi(1000),
}, { sequelize, modelName: 'PhieuDeNghi', tableName: 'PhieuDeNghi' });

export class PhieuDeNghiChiTiet extends Model {}
PhieuDeNghiChiTiet.init({
  id: khoaChinh(),
  phieuId: { type: DataTypes.INTEGER, allowNull: false },
  hangHoaId: { type: DataTypes.INTEGER, allowNull: true }, // CSDL cho NULL (dữ liệu cũ gõ tay); API bắt buộc chọn hàng
  maHang: chuoi(50),
  tenHang: chuoi(300),
  dvt: chuoi(30),
  slCan: so4(),      // số đề nghị
  thucXuat: so4(),   // Thủ kho ghi khi duyệt; 0 = dùng số đề nghị
  donGia: so4(),     // S2 — chỉ phiếu NHAP_NVL dùng (bắt buộc > 0 khi duyệt)
  ghiChu: chuoi(500),
}, { sequelize, modelName: 'PhieuDeNghiChiTiet', tableName: 'PhieuDeNghi_ChiTiet', timestamps: false });

// Số lượng thực của một dòng: thực xuất nếu Thủ kho đã ghi, không thì số đề nghị (US-TK-04 AC2)
export const slThuc = (dong) => (Number(dong.thucXuat) > 0 ? Number(dong.thucXuat) : Number(dong.slCan) || 0);

export function lienKetPhieuDeNghi({ NguoiDung, HangHoa, ToSanXuat, Kho }) {
  PhieuDeNghi.belongsTo(ToSanXuat, { as: 'toSanXuat', foreignKey: 'toSanXuatId' });
  PhieuDeNghi.belongsTo(Kho, { as: 'khoXuat', foreignKey: 'khoXuatId' });
  PhieuDeNghi.belongsTo(Kho, { as: 'khoNhap', foreignKey: 'khoNhapId' });
  PhieuDeNghi.hasMany(PhieuDeNghiChiTiet, { as: 'danhSachHang', foreignKey: 'phieuId' });
  PhieuDeNghiChiTiet.belongsTo(HangHoa, { as: 'hangHoa', foreignKey: 'hangHoaId' });
  PhieuDeNghi.belongsTo(NguoiDung, { as: 'nguoiTao', foreignKey: 'nguoiTaoId' });
  PhieuDeNghi.belongsTo(NguoiDung, { as: 'nguoiDuyet', foreignKey: 'nguoiDuyetId' });
  PhieuDeNghi.belongsTo(PhieuDeNghi, { as: 'phieuXuatGoc', foreignKey: 'phieuXuatGocId' });
  PhieuDeNghi.belongsTo(PhieuDeNghi, { as: 'phieuTraLai', foreignKey: 'phieuTraLaiId' });
}
