import mongoose from 'mongoose';

const kiemTraChatLuongSchema = mongoose.Schema({
  maKiemTra: {
    type: String,
    required: true,
    unique: true
  },
  loaiKiemDinh: {
    type: String,
    enum: [
      'DAU_VAO',       // vật tư nhập kho
      'XUAT_KHO',      // hàng kho xuất cho SX — gắn phieuDeNghi (XUAT_NVL), không động kho
      'HANG_TRA_LAI',  // xử lý hàng SX trả lại đang cách ly — gắn phieuDeNghi (TRA_LAI_SX), CÓ ghi kho
      'DAU_RA'         // thành phẩm — gắn lenhSanXuat
    ],
    required: true,
    default: 'DAU_VAO'
  },
  // Kiểm 100% hay kiểm xác suất (lấy mẫu). XAC_SUAT: soLuongKiemTra là cỡ mẫu, soLuongLo là cỡ lô.
  hinhThucKiem: {
    type: String,
    enum: ['TOAN_BO', 'XAC_SUAT'],
    default: 'TOAN_BO'
  },
  nguoiKiem: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'NguoiDung'
  },
  phieuThamChieu: {
    type: String, // Có thể là mã Phiếu Nhập hoặc mã KHSX
    required: false
  },
  // Nối phiếu kiểm ĐẦU RA với lệnh sản xuất → kết quả QC quyết định lệnh có hoàn thành hay không
  lenhSanXuat: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'LenhSanXuat',
    default: null
  },
  // XUAT_KHO → phiếu Xuất NVL được kiểm; HANG_TRA_LAI → phiếu Trả lại cần xử lý
  phieuDeNghi: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PhieuDeNghi',
    default: null
  },
  // Bắt buộc khi có dòng trả NCC
  nhaCungCap: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'DoiTac',
    default: null
  },
  danhSachKiemTra: [
    {
      hangHoa: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        ref: 'HangHoa'
      },
      soLuongLo: { type: Number, default: 0 }, // cỡ lô — dùng khi kiểm xác suất
      soLuongKiemTra: { type: Number, required: true },
      soLuongDat: { type: Number, required: true },
      soLuongLoi: { type: Number, required: true, default: 0 }, // = soLuongSuaLai + soLuongHuy + soLuongTraNCC
      soLuongSuaLai: { type: Number, default: 0 }, // sửa rồi kiểm lại — kết luận TẠM
      soLuongHuy: { type: Number, default: 0 },    // bỏ hẳn — kết luận cuối
      soLuongTraNCC: { type: Number, default: 0 }, // trả nhà cung cấp — kết luận cuối, chỉ HANG_TRA_LAI
      loaiLoi: { type: String }
    }
  ],
  ketQua: {
    type: String,
    enum: ['DAT', 'KHONG_DAT', 'DUYET_MOT_PHAN', 'CHO_KIEM_TRA'],
    default: 'CHO_KIEM_TRA'
  },
  // HANG_TRA_LAI: đã sinh phiếu kho cho kết luận này chưa → true thì khoá, không sửa được nữa
  daGhiKho: { type: Boolean, default: false },
  phieuKhoSinhRa: [{ type: mongoose.Schema.Types.ObjectId, ref: 'PhieuNhapXuat' }],
  ghiChu: {
    type: String
  }
}, {
  timestamps: true
});

kiemTraChatLuongSchema.index({ phieuDeNghi: 1 });

const KiemTraChatLuong = mongoose.model('KiemTraChatLuong', kiemTraChatLuongSchema);
export default KiemTraChatLuong;
