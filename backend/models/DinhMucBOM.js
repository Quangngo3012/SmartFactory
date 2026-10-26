import mongoose from 'mongoose';

const dinhMucBOMSchema = new mongoose.Schema({
  thanhPhamId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'HangHoa',
    required: true,
  },
  danhSachVatTu: [
    {
      vatTuId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'HangHoa',
        required: true,
      },
      soLuong: {
        type: Number,
        required: true,
        min: 0.0001
      },
      haoHut_PhanTram: {
        type: Number,
        default: 0,
        min: 0,
        max: 100
      }
    }
  ],
  ngayHieuLuc: {
    type: Date,
    default: Date.now,
  },
  trangThai: {
    type: String,
    enum: ['DANG_SU_DUNG', 'NGUNG_SU_DUNG'],
    default: 'DANG_SU_DUNG',
  }
}, {
  timestamps: true,
});

// Index cho bóc tách BOM
dinhMucBOMSchema.index({ thanhPhamId: 1 });

const DinhMucBOM = mongoose.model('DinhMucBOM', dinhMucBOMSchema);
export default DinhMucBOM;
