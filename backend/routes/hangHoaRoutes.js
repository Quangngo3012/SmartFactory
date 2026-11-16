// MOD-2 · /api/hanghoa — xem: mọi vai trò; thêm / sửa / xoá / import giá: ADMIN (SRS F2.1, F2.2).
import express from 'express';
import {
  getDanhSachHangHoa, taoHangHoa, capNhatHangHoa, xoaHangHoa, importGiaVon, importHangHoa,
} from '../controllers/hangHoaController.js';
import { protect, admin } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { taoHangHoaValidator, suaHangHoaValidator, idHangHoaValidator } from '../validators/hangHoaValidators.js';

const router = express.Router();

router.route('/')
  .get(protect, getDanhSachHangHoa)
  .post(protect, admin, taoHangHoaValidator, validateRequest, taoHangHoa);

router.post('/import-gia', protect, admin, importGiaVon);
router.post('/import', protect, admin, importHangHoa); // US-AD-07 — danh mục từ Excel

router.route('/:id')
  .put(protect, admin, suaHangHoaValidator, validateRequest, capNhatHangHoa)
  .delete(protect, admin, idHangHoaValidator, validateRequest, xoaHangHoa);

export default router;
