import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const nguoiDungSchema = new mongoose.Schema({
  maNhanVien: {
    type: String,
    required: true,
    unique: true,
  },
  hoTen: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
  },
  matKhau: {
    type: String,
    required: true,
  },
  vaiTro: {
    type: String,
    enum: ['ADMIN', 'THU_KHO', 'QUAN_DOC', 'QA_QC'],
    required: true,
    default: 'THU_KHO'
  },
  trangThai: {
    type: String,
    enum: ['HoatDong', 'TamKhoa'],
    default: 'HoatDong'
  }
}, { timestamps: true });

// Mã hóa mật khẩu trước khi lưu
nguoiDungSchema.pre('save', async function (next) {
  if (!this.isModified('matKhau')) {
    return next();
  }
  const salt = await bcrypt.genSalt(10);
  this.matKhau = await bcrypt.hash(this.matKhau, salt);
});

// Hàm kiểm tra mật khẩu
nguoiDungSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.matKhau);
};

const NguoiDung = mongoose.model('NguoiDung', nguoiDungSchema);

export default NguoiDung;
