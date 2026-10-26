import mongoose from 'mongoose';

const phieuNhapXuatSchema = mongoose.Schema({
  maPhieu: {
    type: String,
    required: true,
    unique: true
  },
  loaiPhieu: {
    type: String,
    enum: [
      'NHAP_MUA', 'NHAP_SAN_XUAT', 'XUAT_SAN_XUAT', 'XUAT_BAN', 'KHAC',
      // Chỉ hệ thống tự sinh (không tạo tay được) — vòng hàng lỗi SX trả lại, xem utils/hangTraLai.js
      'NHAP_TRA_LAI',        // SX trả hàng lỗi → vào tồn cách ly
      'GIAI_PHONG_CACH_LY',  // QC kết luận đạt → cách ly chuyển về tồn thường
      'XUAT_HUY',            // QC kết luận huỷ → xuất khỏi cách ly
      'XUAT_TRA_NCC',        // QC kết luận trả nhà cung cấp → xuất khỏi cách ly
    ],
    required: true
  },
  nguoiThucHien: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'NguoiDung'
  },
  ngayThucHien: {
    type: Date,
    default: Date.now
  },
  phieuThamChieu: {
    type: String // Mã KHSX, Mã Đơn Hàng...
  },
  toSanXuat: {
    type: String,
  },
  doiTac: {
    type: String,
    trim: true
  },
  danhSachHang: [
    {
      hangHoa: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        ref: 'HangHoa'
      },
      soLuong: {
        type: Number,
        required: true,
        min: 0.001
      },                              // = LƯỢNG THỰC theo ĐƠN VỊ CƠ SỞ (số ghi vào kho)
      donGia: {
        type: Number,
        default: 0
      },                              // = ĐƠN GIÁ theo đơn vị cơ sở (dùng tính giá vốn)
      // ── Lưu vết quy đổi (chỉ phiếu NHAP_MUA có đơn vị mua) ──────────
      soLuongMua: { type: Number },   // số theo đơn vị mua, vd 3 (cuộn)
      donViMua:   { type: String },   // đơn vị mua tại thời điểm nhập (sửa được từng lô: Cuộn/Kg...)
      donGiaMua:  { type: Number },   // giá theo đơn vị mua, vd 500000 (đ/cuộn)
      quyCachLo:  { type: String }    // quy cách lô / NCC, vd 'cuộn 100m - NCC B' (truy vết)
    }
  ],
  trangThai: {
    type: String,
    enum: ['CHO_DUYET', 'HOAN_THANH', 'TU_CHOI'],
    default: 'HOAN_THANH' // Tạm thời để HOAN_THANH cho đơn giản, sau có thể sửa thành duyệt
  },
  ghiChu: {
    type: String
  }
}, {
  timestamps: true
});

// Index cho tìm kiếm & sắp xếp
phieuNhapXuatSchema.index({ ngayThucHien: -1 });
phieuNhapXuatSchema.index({ loaiPhieu: 1 });

const PhieuNhapXuat = mongoose.model('PhieuNhapXuat', phieuNhapXuatSchema);
export default PhieuNhapXuat;
