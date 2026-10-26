import mongoose from 'mongoose';

const toSanXuatSchema = new mongoose.Schema({
  maTo: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  tenTo: {
    type: String,
    required: true,
    trim: true
  },
  moTa: String,
  trangThai: {
    type: Boolean,
    default: true
  }
}, { timestamps: true });

const ToSanXuat = mongoose.model('ToSanXuat', toSanXuatSchema);
export default ToSanXuat;
