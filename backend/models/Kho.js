import mongoose from 'mongoose';

// Danh mục Kho — thay cho mảng KHO_OPTIONS hardcode trong PhieuDeNghiPage.
const khoSchema = new mongoose.Schema({
  maKho: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    uppercase: true,
  },
  tenKho: {
    type: String,
    required: true,
    trim: true,
  },
  diaChi: { type: String, default: '', trim: true },
  moTa:   { type: String, default: '', trim: true },
  trangThai: { type: Boolean, default: true }, // true = đang dùng
}, { timestamps: true });

const Kho = mongoose.model('Kho', khoSchema);
export default Kho;
