// MOD-5 · /api/phieunhapxuat — lập phiếu: ADMIN, THU_KHO; xem: thêm QUAN_DOC; huỷ bằng phiếu đảo: chỉ ADMIN (SRS F5.1, F5.7).
import express from 'express';
import { createPhieu, getPhieuList, getPhieuChiTiet, huyPhieu } from '../controllers/phieuNhapXuatController.js';
import { protect, admin, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  taoPhieuValidator, danhSachPhieuValidator, idPhieuValidator, huyPhieuValidator,
} from '../validators/phieuNhapXuatValidators.js';

const router = express.Router();
const xem = authorizeRoles('ADMIN', 'THU_KHO', 'QUAN_DOC');

router.route('/')
  .get(protect, xem, danhSachPhieuValidator, validateRequest, getPhieuList)
  .post(protect, authorizeRoles('ADMIN', 'THU_KHO'), taoPhieuValidator, validateRequest, createPhieu);

router.get('/:id', protect, xem, idPhieuValidator, validateRequest, getPhieuChiTiet);
router.post('/:id/huy', protect, admin, huyPhieuValidator, validateRequest, huyPhieu); // US-AD-06

export default router;
