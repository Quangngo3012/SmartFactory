import express from 'express';
import { getTonKho, initTonKho, getTonKhoReport } from '../controllers/tonKhoController.js';
import { protect, authorizeRoles, admin } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { initTonKhoValidator, importBulkValidator } from '../validators/tonKhoValidators.js';
import HangHoa from '../models/HangHoa.js';
import TonKho from '../models/TonKho.js';
import TheKho from '../models/TheKho.js';

const router = express.Router();

// Lấy danh sách tồn kho (Admin, Thủ Kho, Quản Đốc, QA/QC)
router.get('/', protect, authorizeRoles('ADMIN', 'THU_KHO', 'QUAN_DOC', 'QA_QC'), getTonKho);

// Lấy báo cáo N-X-T
router.get('/baocao', protect, authorizeRoles('ADMIN', 'THU_KHO', 'QUAN_DOC', 'QA_QC'), getTonKhoReport);

// Lịch sử thẻ kho theo mặt hàng
router.get('/lichsu', protect, authorizeRoles('ADMIN', 'THU_KHO', 'QUAN_DOC', 'QA_QC'), async (req, res) => {
  try {
    const { maHangHoa, fromDate, toDate, page = 1, limit = 25 } = req.query;

    let hangHoa = null;
    if (maHangHoa) {
      hangHoa = await HangHoa.findOne({ maHangHoa: maHangHoa.trim() }).lean();
      if (!hangHoa) return res.status(404).json({ message: 'Không tìm thấy mã hàng hoá' });
    }

    const filter = {};
    if (hangHoa) filter.hangHoa = hangHoa._id;
    if (fromDate || toDate) {
      filter.ngayGiaoDich = {};
      if (fromDate) { const d = new Date(fromDate); d.setHours(0, 0, 0, 0); filter.ngayGiaoDich.$gte = d; }
      if (toDate)   { const d = new Date(toDate);   d.setHours(23, 59, 59, 999); filter.ngayGiaoDich.$lte = d; }
    }

    const skip = (Number(page) - 1) * Number(limit);
    const total = await TheKho.countDocuments(filter);

    const transactions = await TheKho.find(filter)
      .populate('hangHoa', 'maHangHoa tenHangHoa donViTinh')
      .populate('nguoiThucHien', 'hoTen')
      .populate('phieu', 'maPhieu loaiPhieu')
      .sort({ ngayGiaoDich: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean();

    const tonKhoDoc = hangHoa ? await TonKho.findOne({ hangHoa: hangHoa._id }).lean() : null;

    res.json({
      hangHoa,
      tonHienTai: tonKhoDoc?.soLuong ?? null,
      tonCachLy: tonKhoDoc?.soLuongCachLy ?? 0,
      transactions,
      total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)),
    });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi khi lấy lịch sử thẻ kho', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
});

// Khởi tạo dữ liệu mẫu (Chỉ Admin)
router.post('/init', protect, admin, initTonKhoValidator, validateRequest, initTonKho);

// Nhập dữ liệu hàng loạt từ mảng JSON (Admin, Thủ Kho)
router.post('/import-bulk', protect, authorizeRoles('ADMIN', 'THU_KHO'), importBulkValidator, validateRequest, async (req, res) => {
  try {
    const { items } = req.body; // items: [{ maHangHoa, soLuong, viTri }]
    
    if (!items || !Array.isArray(items)) {
      return res.status(400).json({ message: 'Dữ liệu không hợp lệ' });
    }

    const hangHoasList = await HangHoa.find({ maHangHoa: { $in: items.map(i => i.maHangHoa) } });
    const hhMap = new Map(hangHoasList.map(hh => [hh.maHangHoa, hh._id]));

    const bulkOps = items.map(item => {
      const hhId = hhMap.get(item.maHangHoa);
      if (!hhId) return null;
      return {
        updateOne: {
          filter: { hangHoa: hhId },
          update: { 
            $set: { 
              soLuong: Number(item.soLuong), 
              viTri: item.viTri || 'Kho Tổng' 
            } 
          },
          upsert: true
        }
      };
    }).filter(op => op !== null);

    if (bulkOps.length > 0) {
      await TonKho.bulkWrite(bulkOps);
    }

    res.json({ message: `Đã nhập thành công ${bulkOps.length} mã hàng.`, total: items.length });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi khi nhập dữ liệu hàng loạt', error: process.env.NODE_ENV === 'production' ? undefined : error.message });
  }
});

export default router;
