import DinhMucBOM from '../models/DinhMucBOM.js';
import HangHoa from '../models/HangHoa.js';
import logger from '../utils/logger.js';

// @desc    Lấy danh sách Định Mức BOM
// @route   GET /api/bom
// @access  Private
export const getDanhSachBOM = async (req, res) => {
  try {
    const boms = await DinhMucBOM.find({})
      .populate('thanhPhamId', 'maHangHoa tenHangHoa donViTinh loaiHangHoa')
      .populate('danhSachVatTu.vatTuId', 'maHangHoa tenHangHoa donViTinh loaiHangHoa')
      .sort({ createdAt: -1 });
    res.json(boms);
  } catch (error) {
    logger.error('getDanhSachBOM failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi server khi lấy danh sách BOM', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Lấy chi tiết 1 Định Mức BOM
// @route   GET /api/bom/:id
// @access  Private
export const getChiTietBOM = async (req, res) => {
  try {
    const bom = await DinhMucBOM.findById(req.params.id)
      .populate('thanhPhamId', 'maHangHoa tenHangHoa donViTinh loaiHangHoa')
      .populate('danhSachVatTu.vatTuId', 'maHangHoa tenHangHoa donViTinh loaiHangHoa');
      
    if (bom) {
      res.json(bom);
    } else {
      res.status(404).json({ message: 'Không tìm thấy Định mức BOM' });
    }
  } catch (error) {
    logger.error('getChiTietBOM failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi server', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Tạo mới / Cập nhật Định Mức BOM (Upsert)
// @route   POST /api/bom
// @access  Private/Admin
export const luuDinhMucBOM = async (req, res) => {
  try {
    const { thanhPhamId, danhSachVatTu } = req.body;

    const hangHoa = await HangHoa.findById(thanhPhamId);
    if (!hangHoa || hangHoa.loaiHangHoa === 'VAT_TU') {
      return res.status(400).json({ message: 'Sản phẩm không hợp lệ (phải là Thành phẩm hoặc Bán thành phẩm)' });
    }

    // Nếu đã có BOM thì cập nhật, chưa có thì tạo mới
    const existingBOM = await DinhMucBOM.findOne({ thanhPhamId });

    if (existingBOM) {
      existingBOM.danhSachVatTu = danhSachVatTu;
      existingBOM.trangThai = 'DANG_SU_DUNG';
      const updatedBOM = await existingBOM.save();
      res.json(updatedBOM);
    } else {
      const newBOM = await DinhMucBOM.create({
        thanhPhamId,
        danhSachVatTu,
        trangThai: 'DANG_SU_DUNG'
      });
      res.status(201).json(newBOM);
    }
  } catch (error) {
    logger.error('luuDinhMucBOM failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi khi lưu Định mức BOM', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};

// @desc    Xoá Định mức BOM
// @route   DELETE /api/bom/:id
// @access  Private/Admin
export const xoaBOM = async (req, res) => {
  try {
    const bom = await DinhMucBOM.findById(req.params.id);

    if (bom) {
      await DinhMucBOM.deleteOne({ _id: req.params.id });
      res.json({ message: 'Đã xoá Định mức BOM' });
    } else {
      res.status(404).json({ message: 'Không tìm thấy Định mức BOM' });
    }
  } catch (error) {
    logger.error('xoaBOM failed', { message: error.message, stack: error.stack });
    res.status(500).json({ message: 'Lỗi khi xoá BOM', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
};
