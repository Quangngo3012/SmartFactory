import express from 'express';
import HangHoa from '../models/HangHoa.js';
import DinhMucBOM from '../models/DinhMucBOM.js';
import {
  getDanhSachBOM,
  getChiTietBOM,
  luuDinhMucBOM,
  xoaBOM,
} from '../controllers/bomController.js';
import { protect, admin, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { saveBomValidator, bomIdParamValidator } from '../validators/bomValidators.js';

const router = express.Router();

router.route('/')
  .get(protect, getDanhSachBOM)
  .post(protect, authorizeRoles('ADMIN', 'QUAN_DOC'), saveBomValidator, validateRequest, luuDinhMucBOM);

router.route('/:id')
  .get(protect, bomIdParamValidator, validateRequest, getChiTietBOM)
  .delete(protect, admin, bomIdParamValidator, validateRequest, xoaBOM);

// Nhập định mức hàng loạt
router.post('/import', protect, authorizeRoles('ADMIN', 'QUAN_DOC'), async (req, res) => {
  try {
    const { items } = req.body; // items: [{ maThanhPham, maVatTu, soLuong, haoHut }]
    if (!items || !Array.isArray(items)) return res.status(400).json({ message: 'Dữ liệu không hợp lệ' });

    // Lấy tất cả mã hàng hóa xuất hiện trong file
    const allCodes = [...new Set(items.flatMap(i => [i.maThanhPham, i.maVatTu]))];
    const hangHoasList = await HangHoa.find({ maHangHoa: { $in: allCodes } });
    const hhMap = new Map(hangHoasList.map(hh => [hh.maHangHoa, hh]));

    // Nhóm theo Thanh Pham
    const groups = {};
    items.forEach(item => {
      if (!groups[item.maThanhPham]) groups[item.maThanhPham] = [];
      groups[item.maThanhPham].push(item);
    });

    const results = [];
    for (const maTP in groups) {
      const tp = hhMap.get(maTP);
      if (!tp) continue;

      const danhSachVatTu = groups[maTP].map(v => {
        const vt = hhMap.get(v.maVatTu);
        if (!vt) return null;
        return {
          vatTuId: vt._id,
          soLuong: Number(v.soLuong),
          haoHut_PhanTram: Number(v.haoHut || 0)
        };
      }).filter(v => v !== null);

      if (danhSachVatTu.length > 0) {
        await DinhMucBOM.findOneAndUpdate(
          { thanhPhamId: tp._id },
          { danhSachVatTu, trangThai: 'DANG_SU_DUNG' },
          { upsert: true, new: true }
        );
        results.push(maTP);
      }
    }

    res.json({ message: `Đã nhập/cập nhật BOM cho ${results.length} sản phẩm.`, importedProducts: results });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi khi nhập BOM hàng loạt', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
});

export default router;
