import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import {
  getDanhSach, getChiTiet, taoPhieu, capNhatPhieu,
  duyetPhieu, hoanTatPhieu, tuChoiPhieu, getTheoDoi,
} from '../controllers/phieuDeNghiController.js';

const router = express.Router();

router.route('/')
  .get(protect, getDanhSach)
  .post(protect, taoPhieu);

router.route('/:id')
  .get(protect, getChiTiet)
  .put(protect, capNhatPhieu);

router.get('/:id/theo-doi', protect, getTheoDoi);   // truy vết trả lại / xuất bù / QC
router.put('/:id/duyet',   protect, duyetPhieu);
router.put('/:id/hoantat', protect, hoanTatPhieu);
router.put('/:id/tuchoi',  protect, tuChoiPhieu);

export default router;
