import mongoose from 'mongoose';

const chiTietSchema = new mongoose.Schema({
  hangHoa:   { type: mongoose.Schema.Types.ObjectId, ref: 'HangHoa' },
  maHang:    { type: String, default: '' },
  tenHang:   { type: String, default: '' },
  dvt:       { type: String, default: '' },
  slCan:     { type: Number, default: 0 },
  thucXuat:  { type: Number, default: 0 },
  ghiChu:    { type: String, default: '' },
}, { _id: false });

const phieuDeNghiSchema = new mongoose.Schema({
  maPhieu:       { type: String, required: true, unique: true },
  loaiPhieu:     {
    type: String,
    required: true,
    enum: ['XUAT_NVL', 'XUAT_DIEU_CHUYEN', 'XUAT_BAN', 'NHAP_NVL', 'TRA_LAI_SX'],
  },
  // TRA_LAI_SX: phiếu XUAT_NVL đã giao hàng lỗi (bắt buộc)
  phieuXuatGoc:  { type: mongoose.Schema.Types.ObjectId, ref: 'PhieuDeNghi', default: null },
  // XUAT_NVL: nếu có → đây là phiếu XUẤT BÙ cho phiếu trả lại này
  phieuTraLai:   { type: mongoose.Schema.Types.ObjectId, ref: 'PhieuDeNghi', default: null },
  ngay:          { type: Date, default: Date.now },
  nguoiDeNghi:   { type: String, default: '' },
  boPhan:        { type: String, default: '' },
  khoXuat:       { type: String, default: 'Kho Dĩ An Bình Dương' },
  khoNhap:       { type: String, default: '' },   // XUAT_DIEU_CHUYEN
  lyDo:          { type: String, default: '' },
  phuongTienVC:  { type: String, default: '' },   // XUAT_DIEU_CHUYEN
  benChiuPhiVC:  { type: String, default: '' },   // XUAT_DIEU_CHUYEN
  maSoThue:      { type: String, default: '' },   // XUAT_BAN
  soDienThoai:   { type: String, default: '' },   // XUAT_BAN
  danhSachHang:  { type: [chiTietSchema], default: [] },
  trangThai:     {
    type: String,
    enum: ['CHO_DUYET', 'DA_DUYET', 'HOAN_THANH', 'TU_CHOI'],
    default: 'CHO_DUYET',
  },
  nguoiTao:      { type: mongoose.Schema.Types.ObjectId, ref: 'NguoiDung', required: true },
  nguoiDuyet:    { type: mongoose.Schema.Types.ObjectId, ref: 'NguoiDung' },
  ngayDuyet:     { type: Date },
  ghiChu:        { type: String, default: '' },
}, { timestamps: true });

export default mongoose.model('PhieuDeNghi', phieuDeNghiSchema);
