import mongoose from 'mongoose';

// Cấu hình hệ thống dạng singleton (chỉ tồn tại 1 bản ghi duy nhất).
// Dùng để lưu thông tin công ty — sẽ in lên header các phiếu (Đề nghị, KHSX...).
const cauHinhHeThongSchema = new mongoose.Schema({
  tenCongTy:    { type: String, default: 'CÔNG TY TNHH GIA THÁI', trim: true },
  maSoThue:     { type: String, default: '', trim: true },
  diaChi:       { type: String, default: '', trim: true },
  soDienThoai:  { type: String, default: '', trim: true },
  email:        { type: String, default: '', trim: true },
  website:      { type: String, default: '', trim: true },
  logo:         { type: String, default: '' }, // URL hoặc data:image base64
  nguoiCapNhat: { type: mongoose.Schema.Types.ObjectId, ref: 'NguoiDung' },
}, { timestamps: true });

// Lấy (hoặc tạo nếu chưa có) bản ghi cấu hình duy nhất
cauHinhHeThongSchema.statics.layCauHinh = async function () {
  let cauHinh = await this.findOne();
  if (!cauHinh) {
    cauHinh = await this.create({});
  }
  return cauHinh;
};

const CauHinhHeThong = mongoose.model('CauHinhHeThong', cauHinhHeThongSchema);
export default CauHinhHeThong;
