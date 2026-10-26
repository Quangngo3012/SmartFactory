import mongoose from 'mongoose';

const theKhoSchema = new mongoose.Schema({
  hangHoa: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'HangHoa',
    required: true
  },
  phieu: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PhieuNhapXuat',
    required: true
  },
  loaiGiaoDich: {
    type: String,
    enum: ['NHAP', 'XUAT'],
    required: true
  },
  // Ô tồn bị biến động. tonTruoc/tonSau là tồn CỦA Ô NÀY (thường hoặc cách ly), không phải tổng.
  // Báo cáo NXT chỉ tính THUONG.
  loaiTon: {
    type: String,
    enum: ['THUONG', 'CACH_LY'],
    default: 'THUONG'
  },
  soLuongGiaoDich: {
    type: Number,
    required: true
  },
  tonTruoc: {
    type: Number,
    required: true
  },
  tonSau: {
    type: Number,
    required: true
  },
  // Giá vốn tại thời điểm giao dịch (NHAP: đơn giá nhập, XUAT: đơn giá bình quân hiện hành)
  donGiaVon: {
    type: Number,
    default: 0
  },
  thanhTienVon: {
    type: Number,
    default: 0 // = soLuongGiaoDich × donGiaVon
  },
  phieuThamChieu: {
    type: String,
    default: ''
  },
  dienGiai: {
    type: String,
    default: ''
  },
  nguoiThucHien: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'NguoiDung',
    required: true
  },
  ngayGiaoDich: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

// Index để truy xuất lịch sử hàng hoá nhanh
theKhoSchema.index({ hangHoa: 1, ngayGiaoDich: -1 });

const TheKho = mongoose.model('TheKho', theKhoSchema);
export default TheKho;
