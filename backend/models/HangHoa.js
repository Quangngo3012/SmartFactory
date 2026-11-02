// Bảng dbo.HangHoa (schema.sql) — danh mục vật tư / bán thành phẩm / thành phẩm. MOD-2, SRS Bước 5 F2.1–F2.2.
import { DataTypes, Model } from 'sequelize';
import sequelize from '../config/db.js';

export const LOAI_HANG_HOA = ['VAT_TU', 'BAN_THANH_PHAM', 'THANH_PHAM'];
export const KIEU_QUY_DOI = ['KHONG', 'CO_DINH', 'BIEN_THIEN'];

// DECIMAL(18,4): tedious trả về kiểu number của JS (đã kiểm). Giá trị thực tế của xưởng < 10⁹ với tối đa 4 số lẻ
// → dưới 15 chữ số có nghĩa, nằm gọn trong độ chính xác của number, không sai số khi đọc.
// ⚠️ Phải là HÀM trả object MỚI cho từng cột: Sequelize ghi tên cột (field) vào chính object khai báo → dùng chung
// một object cho 3 cột thì cả 3 trỏ về một cột (đã gặp: import giá vốn ghi nhầm vào tonToiThieu).
const soThapPhan = () => ({ type: DataTypes.DECIMAL(18, 4), allowNull: false, defaultValue: 0 });

class HangHoa extends Model {
  static lienKet({ ToSanXuat }) {
    HangHoa.belongsTo(ToSanXuat, { as: 'toSanXuat', foreignKey: 'toSanXuatId' });
  }
}

HangHoa.init({
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, field: 'Id' },
  maHangHoa: { type: DataTypes.STRING(50), allowNull: false, unique: true },
  tenHangHoa: { type: DataTypes.STRING(300), allowNull: false },
  loaiHangHoa: { type: DataTypes.STRING(20), allowNull: false, validate: { isIn: [LOAI_HANG_HOA] } },
  donViTinh: { type: DataTypes.STRING(30), allowNull: false },          // đơn vị TỒN KHO (đơn vị cơ sở)
  quyCach: { type: DataTypes.STRING(300), allowNull: false, defaultValue: '' },
  toSanXuatId: { type: DataTypes.INTEGER, allowNull: true }, // tổ phụ trách (tuỳ chọn) — S4, khoá ngoại ToSanXuat
  tonToiThieu: soThapPhan(),
  giaVon: soThapPhan(),        // giá vốn ĐỊNH MỨC (≠ giá bình quân ở TonKho)
  donViMua: { type: DataTypes.STRING(30), allowNull: false, defaultValue: '' },
  kieuQuyDoi: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'KHONG', validate: { isIn: [KIEU_QUY_DOI] } },
  heSoQuyDoi: soThapPhan(),    // chỉ dùng khi CO_DINH: 1 đơn vị mua = hệ số × ĐVT
}, {
  sequelize,
  modelName: 'HangHoa',
  tableName: 'HangHoa',
});

export default HangHoa;
