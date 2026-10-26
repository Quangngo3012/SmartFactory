import mongoose from 'mongoose';

const lenhSanXuatSchema = new mongoose.Schema({
  maLenh: { type: String, required: true, unique: true, trim: true },
  keHoach: { type: mongoose.Schema.Types.ObjectId, ref: 'KeHoachSanXuat', default: null },
  toSanXuat: { type: String, required: true },
  ngayPhatLenh: { type: Date, default: Date.now },
  ngayYeuCau: { type: Date },
  danhSachSanPham: [{
    sanPham: { type: mongoose.Schema.Types.ObjectId, ref: 'HangHoa', required: true },
    soLuongYeuCau: { type: Number, required: true, min: 1 },
    soLuongDaLam: { type: Number, default: 0, min: 0 }, // tổ SX tự khai đã làm ra
    // ── Kết quả QC (chỉ QC ghi, đồng bộ từ phiếu kiểm định — xem utils/dongBoQC.js) ──
    soLuongDat: { type: Number, default: 0, min: 0 },     // đạt, kết luận cuối
    soLuongHuy: { type: Number, default: 0, min: 0 },     // lỗi bỏ hẳn, kết luận cuối
    soLuongSuaLai: { type: Number, default: 0, min: 0 },  // số lượt bị trả về sửa (thông tin)
  }],
  nguoiPhatLenh: { type: mongoose.Schema.Types.ObjectId, ref: 'NguoiDung', required: true },
  ghiChu: { type: String, default: '' },
  trangThai: {
    type: String,
    // CHO_QC: tổ SX đã làm đủ số lượng, đang chờ QC kết luận. Chỉ QC mới đóng được lệnh.
    enum: ['CHUA_THUC_HIEN', 'DANG_THUC_HIEN', 'CHO_QC', 'HOAN_THANH', 'DA_HUY'],
    default: 'CHUA_THUC_HIEN',
  },
}, { timestamps: true });

lenhSanXuatSchema.index({ trangThai: 1 });
lenhSanXuatSchema.index({ toSanXuat: 1 });

const LenhSanXuat = mongoose.model('LenhSanXuat', lenhSanXuatSchema);
export default LenhSanXuat;
