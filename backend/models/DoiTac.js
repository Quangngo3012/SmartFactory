import mongoose from 'mongoose';

const doiTacSchema = new mongoose.Schema({
  maDoiTac: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  tenDoiTac: {
    type: String,
    required: true,
    trim: true
  },
  loaiDoiTac: {
    type: String,
    enum: ['NCC', 'DAI_LY', 'KHACH_LE'],
    required: true
  },
  soDienThoai: String,
  diaChi: String,
  email: String,
  ghiChu: String,
  trangThai: {
    type: Boolean,
    default: true
  }
}, { timestamps: true });

const DoiTac = mongoose.model('DoiTac', doiTacSchema);
export default DoiTac;
