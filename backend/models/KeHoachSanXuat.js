import mongoose from 'mongoose';

// Một dòng nhu cầu do SERVER tự bóc tách lúc lưu kế hoạch (đã làm tròn theo ĐVT)
const dongNhuCauSchema = new mongoose.Schema({
  vatTu: { type: mongoose.Schema.Types.ObjectId, ref: 'HangHoa', required: true },
  tongCanThiet: { type: Number, required: true },
}, { _id: false });

const keHoachSanXuatSchema = new mongoose.Schema({
  maKeHoach: {
    type: String,
    required: true,
    unique: true,
  },
  toSanXuat: {
    type: String,
    required: true,
  },
  ngayLap: {
    type: Date,
    default: Date.now,
  },
  nguoiLap: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'NguoiDung',
    required: true,
  },
  danhSachThanhPham: [{
    thanhPham: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'HangHoa',
      required: true,
    },
    soLuongSanXuat: {
      type: Number,
      required: true,
      min: 1,
    }
  }],
  // Bảng lưu tổng hợp các vật tư cần thiết sau khi đã bóc tách BOM
  bangVatTuCanThiet: [{
    vatTu: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'HangHoa',
      required: true,
    },
    tongCanThiet: {
      type: Number,
      required: true,
    },
    tonKhoHienTai: {
      type: Number,
      required: true,
    },
    // Lượng đã bị các kế hoạch khác đang mở giữ chỗ tại thời điểm lập
    daCamKet: {
      type: Number,
      default: 0,
    },
    // = tonKhoHienTai - daCamKet (có thể ÂM nếu đã hứa vượt tồn)
    tonKhaDung: {
      type: Number,
      default: 0,
    },
    canMuaThem: {
      type: Number,
      required: true,
    }
  }],
  // ⚠️ bangVatTuCanThiet ở trên chỉ là bảng HIỂN THỊ theo chế độ người lập chọn (cấp 1 hoặc nổ hết)
  // → không dùng để cộng "đã cam kết" giữa các kế hoạch, vì hai chế độ cho ra hai CẤP vật tư khác nhau.
  // Hai bảng dưới do server bóc tách ở CẢ HAI cấp mỗi lần lưu, bất kể chế độ đang xem.
  // Rỗng = kế hoạch cũ chưa bóc tách → chạy seeder/backfillNhuCauHaiCap.js
  nhuCauCap1:   { type: [dongNhuCauSchema], default: [] },  // con trực tiếp (kể cả bán thành phẩm)
  nhuCauNVLGoc: { type: [dongNhuCauSchema], default: [] },  // nổ hết tới nguyên vật liệu gốc
  trangThai: {
    type: String,
    enum: ['DANG_LAP', 'CHO_DUYET', 'DA_DUYET', 'HOAN_THANH', 'DA_HUY'],
    default: 'DANG_LAP',
  },
  nguoiDuyet: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'NguoiDung',
  },
  ngayDuyet: {
    type: Date,
  }
}, { timestamps: true });

// Index cho Dashboard queries
keHoachSanXuatSchema.index({ trangThai: 1 });
keHoachSanXuatSchema.index({ toSanXuat: 1 });

const KeHoachSanXuat = mongoose.model('KeHoachSanXuat', keHoachSanXuatSchema);
export default KeHoachSanXuat;
