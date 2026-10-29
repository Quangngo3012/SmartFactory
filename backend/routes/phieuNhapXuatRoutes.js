// MOD-5 · /api/phieunhapxuat — lập phiếu: ADMIN, THU_KHO; xem: thêm QUAN_DOC (SRS F5.1).
import express from 'express';
import { createPhieu, getPhieuList, getPhieuChiTiet } from '../controllers/phieuNhapXuatController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { taoPhieuValidator, danhSachPhieuValidator, idPhieuValidator } from '../validators/phieuNhapXuatValidators.js';

const router = express.Router();
const xem = authorizeRoles('ADMIN', 'THU_KHO', 'QUAN_DOC');

router.route('/')
  .get(protect, xem, danhSachPhieuValidator, validateRequest, getPhieuList)
  .post(protect, authorizeRoles('ADMIN', 'THU_KHO'), taoPhieuValidator, validateRequest, createPhieu);

router.get('/:id', protect, xem, idPhieuValidator, validateRequest, getPhieuChiTiet);

export default router;
