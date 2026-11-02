// Định mức BOM + kế hoạch sản xuất (schema.sql) — MOD-3, SRS Bước 5 F3.1–F3.5.
// Tên quan hệ (thanhPham, vatTu, danhSachVatTu, danhSachThanhPham, bangVatTuCanThiet, nguoiLap) trùng hình dạng JSON giao diện
// đang dùng → trang BOM / Sản xuất chỉ phải đổi _id → id.
import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/db.js';

export const TRANG_THAI_KH = ['DANG_LAP', 'CHO_DUYET', 'DA_DUYET', 'HOAN_THANH', 'DA_HUY'];

// Mỗi cột một object khai báo riêng (xem M3 mục 3.1)
const khoaChinh = () => ({ type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, field: 'Id' });
const so4 = () => ({ type: DataTypes.DECIMAL(18, 4), allowNull: false, defaultValue: 0 });
const so = () => ({ type: DataTypes.INTEGER, allowNull: false });

export class DinhMucBOM extends Model {}
DinhMucBOM.init({
  id: khoaChinh(),
  thanhPhamId: so(),
  ngayHieuLuc: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  trangThai: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'DANG_SU_DUNG' }, // DANG_SU_DUNG | NGUNG_SU_DUNG
}, { sequelize, modelName: 'DinhMucBOM', tableName: 'DinhMucBOM' });

export class DinhMucBOMChiTiet extends Model {}
DinhMucBOMChiTiet.init({
  id: khoaChinh(),
  bomId: so(),
  vatTuId: so(),
  soLuong: so4(),                                                                    // cho 1 đơn vị sản phẩm
  haoHut_PhanTram: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0 },
}, { sequelize, modelName: 'DinhMucBOMChiTiet', tableName: 'DinhMucBOM_ChiTiet', timestamps: false });

export class KeHoachSanXuat extends Model {}
KeHoachSanXuat.init({
  id: khoaChinh(),
  maKeHoach: { type: DataTypes.STRING(30), allowNull: false, unique: true },
  toSanXuatId: { type: DataTypes.INTEGER, allowNull: false }, // S4 — khoá ngoại ToSanXuat (trước: chuỗi tên tổ)
  ngayLap: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  nguoiLapId: { type: DataTypes.INTEGER, allowNull: false, field: 'nguoiLap' },
  nguoiDuyetId: { type: DataTypes.INTEGER, allowNull: true, field: 'nguoiDuyet' },
  ngayDuyet: { type: DataTypes.DATE, allowNull: true },
  trangThai: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'DANG_LAP' },
}, { sequelize, modelName: 'KeHoachSanXuat', tableName: 'KeHoachSanXuat' });

export class KHSXThanhPham extends Model {}
KHSXThanhPham.init({
  id: khoaChinh(),
  keHoachId: so(),
  thanhPhamId: so(),
  soLuongSanXuat: so4(),
}, { sequelize, modelName: 'KHSXThanhPham', tableName: 'KHSX_ThanhPham', timestamps: false });

// Bảng HIỂN THỊ theo chế độ người lập chọn (chỉ cấp 1 hoặc nổ hết) — ảnh chụp lúc lập, KHÔNG dùng tính "đã cam kết"
export class KHSXVatTu extends Model {}
KHSXVatTu.init({
  id: khoaChinh(),
  keHoachId: so(),
  vatTuId: so(),
  tongCanThiet: so4(),
  tonKhoHienTai: so4(),
  daCamKet: so4(),
  tonKhaDung: so4(),   // có thể âm (đã hứa vượt tồn)
  canMuaThem: so4(),
}, { sequelize, modelName: 'KHSXVatTu', tableName: 'KHSX_VatTu', timestamps: false });

// Nhu cầu CẢ HAI cấp do máy chủ tự bóc tách — nguồn DUY NHẤT để tính "đã cam kết". Khoá chính 3 cột, không có cột Id.
export class KHSXNhuCau extends Model {}
KHSXNhuCau.init({
  keHoachId: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true },
  cap: { type: DataTypes.STRING(10), allowNull: false, primaryKey: true }, // CAP_1 | NVL_GOC
  vatTuId: { type: DataTypes.INTEGER, allowNull: false, primaryKey: true },
  tongCanThiet: so4(),
}, { sequelize, modelName: 'KHSXNhuCau', tableName: 'KHSX_NhuCau', timestamps: false });

export function lienKetBomKeHoach({ NguoiDung, HangHoa, ToSanXuat }) {
  KeHoachSanXuat.belongsTo(ToSanXuat, { as: 'toSanXuat', foreignKey: 'toSanXuatId' });
  DinhMucBOM.belongsTo(HangHoa, { as: 'thanhPham', foreignKey: 'thanhPhamId' });
  DinhMucBOM.hasMany(DinhMucBOMChiTiet, { as: 'danhSachVatTu', foreignKey: 'bomId' });
  DinhMucBOMChiTiet.belongsTo(HangHoa, { as: 'vatTu', foreignKey: 'vatTuId' });

  KeHoachSanXuat.belongsTo(NguoiDung, { as: 'nguoiLap', foreignKey: 'nguoiLapId' });
  KeHoachSanXuat.belongsTo(NguoiDung, { as: 'nguoiDuyet', foreignKey: 'nguoiDuyetId' });
  KeHoachSanXuat.hasMany(KHSXThanhPham, { as: 'danhSachThanhPham', foreignKey: 'keHoachId' });
  KeHoachSanXuat.hasMany(KHSXVatTu, { as: 'bangVatTuCanThiet', foreignKey: 'keHoachId' });
  KeHoachSanXuat.hasMany(KHSXNhuCau, { as: 'nhuCau', foreignKey: 'keHoachId' });
  KHSXThanhPham.belongsTo(HangHoa, { as: 'thanhPham', foreignKey: 'thanhPhamId' });
  KHSXVatTu.belongsTo(HangHoa, { as: 'vatTu', foreignKey: 'vatTuId' });
}
