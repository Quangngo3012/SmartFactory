// Các bảng kho (schema.sql) — MOD-5, SRS Bước 5 F5.0, F5.1.
//   PhieuNhapXuat + PhieuNhapXuat_ChiTiet: chứng từ · TonKho: số dư hiện tại (2 ô: thường / cách ly) · TheKho: nhật ký từng biến động
// Tên thuộc tính khoá ngoại có hậu tố Id (nguoiThucHienId ↔ cột nguoiThucHien) để tên quan hệ (`nguoiThucHien`, `hangHoa`)
// trả ra JSON đúng hình dạng giao diện đang dùng: phieu.nguoiThucHien.hoTen, dong.hangHoa.tenHangHoa.
import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/db.js';

export const LOAI_PHIEU_NHAP = ['NHAP_MUA', 'NHAP_SAN_XUAT', 'NHAP_KHAC'];
export const LOAI_PHIEU_XUAT = ['XUAT_SAN_XUAT', 'XUAT_BAN', 'XUAT_KHAC'];
// Chỉ hệ thống sinh (hoàn tất phiếu đề nghị trả lại, kết luận QC) — người dùng không tạo tay được (US-TK-02 AC4)
export const LOAI_PHIEU_HE_THONG = ['NHAP_TRA_LAI', 'GIAI_PHONG_CACH_LY', 'XUAT_HUY', 'XUAT_TRA_NCC', 'XUAT_DAO', 'NHAP_DAO'];
// v7 — phiếu đảo khi huỷ phiếu lập sai (US-AD-06): huỷ phiếu nhập = xuất đảo, huỷ phiếu xuất = nhập đảo
export const LOAI_PHIEU_DAO = ['XUAT_DAO', 'NHAP_DAO'];

// Mỗi cột một object khai báo riêng (xem M3 mục 3.1)
const khoaChinh = () => ({ type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, field: 'Id' });
const so4 = (macDinh = 0) => ({ type: DataTypes.DECIMAL(18, 4), allowNull: macDinh === null, defaultValue: macDinh ?? undefined });
const tien = () => ({ type: DataTypes.DECIMAL(18, 2), allowNull: false, defaultValue: 0 });

export class PhieuNhapXuat extends Model {}
PhieuNhapXuat.init({
  id: khoaChinh(),
  maPhieu: { type: DataTypes.STRING(30), allowNull: false, unique: true },
  loaiPhieu: { type: DataTypes.STRING(30), allowNull: false },
  nguoiThucHienId: { type: DataTypes.INTEGER, allowNull: false, field: 'nguoiThucHien' },
  ngayThucHien: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  phieuThamChieu: { type: DataTypes.STRING(1000), allowNull: true },
  toSanXuatId: { type: DataTypes.INTEGER, allowNull: true }, // phiếu sản xuất — S4, khoá ngoại ToSanXuat
  doiTac: { type: DataTypes.STRING(200), allowNull: true },
  trangThai: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'HOAN_THANH' },
  ghiChu: { type: DataTypes.STRING(1000), allowNull: true },
  phieuGocId: { type: DataTypes.INTEGER, allowNull: true }, // v7 — chỉ phiếu đảo: phiếu bị huỷ (CK_PNX_dao)
}, { sequelize, modelName: 'PhieuNhapXuat', tableName: 'PhieuNhapXuat' });

export class PhieuNhapXuatChiTiet extends Model {}
PhieuNhapXuatChiTiet.init({
  id: khoaChinh(),
  phieuId: { type: DataTypes.INTEGER, allowNull: false },
  hangHoaId: { type: DataTypes.INTEGER, allowNull: false },
  soLuong: so4(),          // theo ĐƠN VỊ TỒN (số ghi vào kho)
  donGia: so4(),           // theo đơn vị tồn
  soLuongMua: so4(null),   // lưu vết quy đổi (chỉ NHAP_MUA có đơn vị mua)
  donViMua: { type: DataTypes.STRING(30), allowNull: true },
  donGiaMua: so4(null),
  quyCachLo: { type: DataTypes.STRING(200), allowNull: true },
}, { sequelize, modelName: 'PhieuNhapXuatChiTiet', tableName: 'PhieuNhapXuat_ChiTiet', timestamps: false });

export class TonKho extends Model {}
TonKho.init({
  id: khoaChinh(),
  hangHoaId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
  soLuong: so4(),          // ô THƯỜNG — xuất được, tính tồn khả dụng
  donGiaBinhQuan: so4(),
  giaTriTon: tien(),
  soLuongCachLy: so4(),    // ô CÁCH LY — hàng lỗi chờ QC, không xuất được
  giaTriCachLy: tien(),
  viTri: { type: DataTypes.STRING(100), allowNull: false, defaultValue: 'Kho Tổng' },
}, { sequelize, modelName: 'TonKho', tableName: 'TonKho' });

export class TheKho extends Model {}
TheKho.init({
  id: khoaChinh(),
  hangHoaId: { type: DataTypes.INTEGER, allowNull: false },
  phieuId: { type: DataTypes.INTEGER, allowNull: false },
  loaiGiaoDich: { type: DataTypes.STRING(10), allowNull: false },               // NHAP | XUAT
  loaiTon: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'THUONG' }, // THUONG | CACH_LY
  soLuongGiaoDich: so4(),
  tonTruoc: so4(),         // tồn CỦA Ô loaiTon trước giao dịch
  tonSau: so4(),
  donGiaVon: so4(),
  thanhTienVon: tien(),
  phieuThamChieu: { type: DataTypes.STRING(1000), allowNull: false, defaultValue: '' },
  dienGiai: { type: DataTypes.STRING(1000), allowNull: false, defaultValue: '' },
  nguoiThucHienId: { type: DataTypes.INTEGER, allowNull: false, field: 'nguoiThucHien' },
  ngayGiaoDich: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, { sequelize, modelName: 'TheKho', tableName: 'TheKho' });

// Quan hệ — gọi một lần ở models/index.js
export function lienKetKho({ NguoiDung, HangHoa, ToSanXuat }) {
  PhieuNhapXuat.belongsTo(ToSanXuat, { as: 'toSanXuat', foreignKey: 'toSanXuatId' });
  PhieuNhapXuat.hasMany(PhieuNhapXuatChiTiet, { as: 'danhSachHang', foreignKey: 'phieuId' });
  PhieuNhapXuat.belongsTo(NguoiDung, { as: 'nguoiThucHien', foreignKey: 'nguoiThucHienId' });
  // v7: phiếu đảo ↔ phiếu bị huỷ (mỗi phiếu bị huỷ tối đa một lần — UX_PNX_PhieuGoc)
  PhieuNhapXuat.belongsTo(PhieuNhapXuat, { as: 'phieuGoc', foreignKey: 'phieuGocId' });
  PhieuNhapXuat.hasOne(PhieuNhapXuat, { as: 'phieuDao', foreignKey: 'phieuGocId' });
  PhieuNhapXuatChiTiet.belongsTo(HangHoa, { as: 'hangHoa', foreignKey: 'hangHoaId' });
  TonKho.belongsTo(HangHoa, { as: 'hangHoa', foreignKey: 'hangHoaId' });
  TheKho.belongsTo(HangHoa, { as: 'hangHoa', foreignKey: 'hangHoaId' });
  TheKho.belongsTo(PhieuNhapXuat, { as: 'phieu', foreignKey: 'phieuId' });
  TheKho.belongsTo(NguoiDung, { as: 'nguoiThucHien', foreignKey: 'nguoiThucHienId' });
}
