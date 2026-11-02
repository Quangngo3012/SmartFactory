// Lệnh sản xuất + phiếu kiểm tra chất lượng (schema.sql) — MOD-4, SRS Bước 5 F4.1–F4.5.
// Tên quan hệ (keHoach, nguoiPhatLenh, danhSachSanPham.sanPham, nguoiKiem, lenhSanXuat, phieuDeNghi, danhSachKiemTra.hangHoa)
// trùng hình dạng JSON giao diện đang dùng → trang Sản xuất / QC chỉ phải đổi _id → id.
import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/db.js';

export const TRANG_THAI_LENH = ['CHUA_THUC_HIEN', 'DANG_THUC_HIEN', 'CHO_QC', 'HOAN_THANH', 'DA_HUY'];
export const LOAI_KIEM_DINH = ['DAU_VAO', 'XUAT_KHO', 'DAU_RA', 'HANG_TRA_LAI'];
export const HINH_THUC_KIEM = ['TOAN_BO', 'XAC_SUAT'];
// Phiếu ĐÃ KẾT LUẬN — chỉ những phiếu này được cộng vào lệnh (US-QC-03 AC5); CHO_KIEM_TRA là phiếu nháp
export const KET_LUAN_QC = ['DAT', 'KHONG_DAT', 'DUYET_MOT_PHAN'];
export const KET_QUA_QC = [...KET_LUAN_QC, 'CHO_KIEM_TRA'];

// Mỗi cột một object khai báo riêng (xem M3 mục 3.1)
const khoaChinh = () => ({ type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, field: 'Id' });
const so4 = () => ({ type: DataTypes.DECIMAL(18, 4), allowNull: false, defaultValue: 0 });
const khoaNgoai = (allowNull = false, field) => ({ type: DataTypes.INTEGER, allowNull, ...(field && { field }) });

export class LenhSanXuat extends Model {}
LenhSanXuat.init({
  id: khoaChinh(),
  maLenh: { type: DataTypes.STRING(30), allowNull: false, unique: true },
  keHoachId: khoaNgoai(true),                       // null = đơn gấp, không qua kế hoạch (US-QD-04 AC2)
  toSanXuatId: { type: DataTypes.INTEGER, allowNull: false }, // S4 — khoá ngoại ToSanXuat (trước: chuỗi tên tổ)
  ngayPhatLenh: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  ngayYeuCau: { type: DataTypes.DATE, allowNull: true },
  nguoiPhatLenhId: khoaNgoai(false, 'nguoiPhatLenh'),
  ghiChu: { type: DataTypes.STRING(1000), allowNull: false, defaultValue: '' },
  trangThai: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'CHUA_THUC_HIEN' },
}, { sequelize, modelName: 'LenhSanXuat', tableName: 'LenhSanXuat' });

export class LenhSXSanPham extends Model {}
LenhSXSanPham.init({
  id: khoaChinh(),
  lenhId: khoaNgoai(),
  sanPhamId: khoaNgoai(),
  soLuongYeuCau: so4(),
  soLuongDaLam: so4(),    // tổ SX tự khai (F4.2)
  soLuongDat: so4(),      // QC kết luận cuối (F4.5)
  soLuongHuy: so4(),      // QC kết luận cuối
  soLuongSuaLai: so4(),   // QC kết luận TẠM — hàng đang quay về tổ sửa
}, { sequelize, modelName: 'LenhSXSanPham', tableName: 'LenhSX_SanPham', timestamps: false });

export class KiemTraChatLuong extends Model {}
KiemTraChatLuong.init({
  id: khoaChinh(),
  maKiemTra: { type: DataTypes.STRING(30), allowNull: false, unique: true },
  loaiKiemDinh: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'DAU_VAO' },
  hinhThucKiem: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'TOAN_BO' },
  nguoiKiemId: khoaNgoai(false, 'nguoiKiem'),
  phieuThamChieu: { type: DataTypes.STRING(1000), allowNull: true },
  lenhSanXuatId: khoaNgoai(true),     // chỉ phiếu ĐẦU RA (CK_QC_lenhChiDauRa)
  phieuDeNghiId: khoaNgoai(true),     // XUAT_KHO bắt buộc (CK_QC_xuatKhoCanPDN); HANG_TRA_LAI — F4.6
  nhaCungCapId: khoaNgoai(true),      // chỉ HANG_TRA_LAI — F4.6
  ketQua: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'CHO_KIEM_TRA' },
  daGhiKho: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false }, // F4.6: true → khoá phiếu
  ghiChu: { type: DataTypes.STRING(1000), allowNull: true },
}, { sequelize, modelName: 'KiemTraChatLuong', tableName: 'KiemTraChatLuong' });

export class QCChiTiet extends Model {}
QCChiTiet.init({
  id: khoaChinh(),
  kiemTraId: khoaNgoai(),
  hangHoaId: khoaNgoai(),
  soLuongLo: so4(),        // cỡ lô — kiểm xác suất
  soLuongKiemTra: so4(),   // cỡ mẫu nếu kiểm xác suất
  soLuongDat: so4(),
  soLuongSuaLai: so4(),    // kết luận TẠM
  soLuongHuy: so4(),       // kết luận cuối
  soLuongTraNCC: so4(),    // kết luận cuối — chỉ HANG_TRA_LAI (F4.6)
  soLuongLoi: so4(),       // = sửa lại + huỷ + trả NCC, máy chủ tự tính (CK_QCCT_soLuongLoi)
  loaiLoi: { type: DataTypes.STRING(300), allowNull: true },
}, { sequelize, modelName: 'QCChiTiet', tableName: 'QC_ChiTiet', timestamps: false });

// F4.6 — phiếu kho mà một phiếu QC hàng trả lại đã sinh ra (khoá chính 2 cột, không có cột Id)
export class QCPhieuKhoSinhRa extends Model {}
QCPhieuKhoSinhRa.init({
  kiemTraId: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true },
  phieuNhapXuatId: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true },
}, { sequelize, modelName: 'QCPhieuKhoSinhRa', tableName: 'QC_PhieuKhoSinhRa', timestamps: false });

export function lienKetSanXuatQC({ NguoiDung, HangHoa, KeHoachSanXuat, PhieuDeNghi, DoiTac, PhieuNhapXuat, ToSanXuat }) {
  LenhSanXuat.belongsTo(ToSanXuat, { as: 'toSanXuat', foreignKey: 'toSanXuatId' });
  LenhSanXuat.belongsTo(KeHoachSanXuat, { as: 'keHoach', foreignKey: 'keHoachId' });
  LenhSanXuat.belongsTo(NguoiDung, { as: 'nguoiPhatLenh', foreignKey: 'nguoiPhatLenhId' });
  LenhSanXuat.hasMany(LenhSXSanPham, { as: 'danhSachSanPham', foreignKey: 'lenhId' });
  LenhSXSanPham.belongsTo(HangHoa, { as: 'sanPham', foreignKey: 'sanPhamId' });

  KiemTraChatLuong.belongsTo(NguoiDung, { as: 'nguoiKiem', foreignKey: 'nguoiKiemId' });
  KiemTraChatLuong.belongsTo(LenhSanXuat, { as: 'lenhSanXuat', foreignKey: 'lenhSanXuatId' });
  KiemTraChatLuong.belongsTo(PhieuDeNghi, { as: 'phieuDeNghi', foreignKey: 'phieuDeNghiId' });
  KiemTraChatLuong.belongsTo(DoiTac, { as: 'nhaCungCap', foreignKey: 'nhaCungCapId' });
  KiemTraChatLuong.hasMany(QCChiTiet, { as: 'danhSachKiemTra', foreignKey: 'kiemTraId' });
  KiemTraChatLuong.belongsToMany(PhieuNhapXuat, {
    as: 'phieuKhoSinhRa', through: QCPhieuKhoSinhRa, foreignKey: 'kiemTraId', otherKey: 'phieuNhapXuatId',
  });
  QCChiTiet.belongsTo(HangHoa, { as: 'hangHoa', foreignKey: 'hangHoaId' });
}
