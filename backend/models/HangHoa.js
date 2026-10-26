import mongoose from 'mongoose';

const hangHoaSchema = new mongoose.Schema({
  maHangHoa: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  tenHangHoa: {
    type: String,
    required: true,
  },
  loaiHangHoa: {
    type: String,
    enum: ['VAT_TU', 'BAN_THANH_PHAM', 'THANH_PHAM'],
    required: true,
  },
  donViTinh: {
    type: String,
    required: true,
  },
  quyCach: {
    type: String,
    default: '',
  },
  toSanXuat: {
    type: String,
    default: '',
  },
  tonToiThieu: {
    type: Number,
    default: 0,
    min: 0,
  },
  giaVon: {
    type: Number,
    default: 0,
    min: 0,
  },
  // ── Đơn vị mua & quy đổi (Multi-UOM) ──────────────────────────────
  // donViTinh (ở trên) = ĐƠN VỊ CƠ SỞ = đơn vị đo nhỏ nhất (mét/kg/cái).
  // Mọi dữ liệu nội bộ (tồn kho, thẻ kho, BOM, giá vốn, báo cáo N-X-T) chạy trên đơn vị này.
  donViMua: {
    type: String,
    default: '',        // vd 'Cuộn', 'Bao'. Rỗng = không mua theo đơn vị khác
    trim: true,
  },
  kieuQuyDoi: {
    type: String,
    enum: ['KHONG', 'CO_DINH', 'BIEN_THIEN'],
    default: 'KHONG',   // KHONG = mua & tồn cùng đơn vị (hành vi cũ)
  },
  heSoQuyDoi: {
    type: Number,
    default: 0,         // CHỈ dùng khi CO_DINH: 1 donViMua = heSoQuyDoi × donViTinh
    min: 0,
  },
}, {
  timestamps: true,
});

const HangHoa = mongoose.model('HangHoa', hangHoaSchema);
export default HangHoa;
