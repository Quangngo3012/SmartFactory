// Bảng dbo.NguoiDung (schema.sql) — tài khoản nhân viên, 5 vai trò. MOD-1, SRS Bước 5 F1.1–F1.6.
// TO_TRUONG (v6, Q3): chỉ lập / theo dõi phiếu đề nghị và xem tiến độ của TỔ MÌNH (toSanXuatId).
import { DataTypes, Model } from 'sequelize';
import bcrypt from 'bcryptjs';
import sequelize from '../config/db.js';

export const VAI_TRO = ['ADMIN', 'THU_KHO', 'QUAN_DOC', 'QA_QC', 'TO_TRUONG'];
export const TRANG_THAI = ['HoatDong', 'TamKhoa'];
const SALT = 10;

class NguoiDung extends Model {
  static lienKet({ ToSanXuat }) {
    NguoiDung.belongsTo(ToSanXuat, { as: 'toSanXuat', foreignKey: 'toSanXuatId' });
  }

  static bamMatKhau(matKhau) {
    return bcrypt.hash(matKhau, SALT);
  }

  khopMatKhau(matKhau) {
    return bcrypt.compare(matKhau, this.getDataValue('matKhau'));
  }

  // Lớp bảo vệ thứ hai: kể cả khi lỡ đọc kèm cột matKhau, JSON trả cho client cũng không có nó (US-AD-01 AC1)
  toJSON() {
    const { matKhau, ...conLai } = super.toJSON();
    return conLai;
  }
}

NguoiDung.init({
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, field: 'Id' },
  maNhanVien: { type: DataTypes.STRING(20), allowNull: false, unique: true },
  hoTen: { type: DataTypes.STRING(100), allowNull: false },
  email: { type: DataTypes.STRING(100), allowNull: false, unique: true },
  matKhau: { type: DataTypes.STRING(255), allowNull: false },
  vaiTro: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'THU_KHO', validate: { isIn: [VAI_TRO] } },
  trangThai: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'HoatDong', validate: { isIn: [TRANG_THAI] } },
  toSanXuatId: { type: DataTypes.INTEGER, allowNull: true }, // chỉ tổ trưởng — CK_NguoiDung_toTruong
}, {
  sequelize,
  modelName: 'NguoiDung',
  tableName: 'NguoiDung',
  // Mặc định KHÔNG đọc cột matKhau — chỉ chỗ cần so mật khẩu mới gọi NguoiDung.unscoped()
  defaultScope: { attributes: { exclude: ['matKhau'] } },
});

export default NguoiDung;
