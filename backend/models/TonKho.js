import mongoose from 'mongoose';

const tonKhoSchema = new mongoose.Schema({
  hangHoa: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'HangHoa',
    required: true,
    unique: true // Mỗi mặt hàng chỉ có 1 bản ghi tổng tồn kho
  },
  soLuong: {
    type: Number,
    required: true,
    default: 0,
    min: 0
  },
  // Giá vốn — bình quân gia quyền liên hoàn (cập nhật lại sau mỗi lần nhập)
  donGiaBinhQuan: {
    type: Number,
    default: 0,
    min: 0
  },
  giaTriTon: {
    type: Number,
    default: 0,
    min: 0 // = soLuong × donGiaBinhQuan
  },
  // Tồn CÁCH LY — hàng SX trả lại vì lỗi, đang chờ QC kết luận (đạt / sửa / trả NCC / huỷ).
  // Tách khỏi soLuong nên KHÔNG xuất được, KHÔNG tính vào tồn khả dụng khi bóc tách BOM.
  // Tồn vật lý = soLuong + soLuongCachLy
  soLuongCachLy: {
    type: Number,
    default: 0,
    min: 0
  },
  giaTriCachLy: {
    type: Number,
    default: 0,
    min: 0 // giữ theo đơn giá lúc xuất gốc, không trộn vào donGiaBinhQuan
  },
  viTri: {
    type: String,
    default: 'Kho Tổng' // Có thể mở rộng ra Kho A, Kho B sau này
  }
}, { timestamps: true });

const TonKho = mongoose.model('TonKho', tonKhoSchema);
export default TonKho;
