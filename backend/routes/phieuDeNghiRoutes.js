// MOD-5 · /api/phieudenghi — xem / theo dõi: ADMIN, THU_KHO, QUAN_DOC, QA_QC (QC chọn phiếu khi kiểm); lập / sửa: ADMIN, THU_KHO,
// QUAN_DOC; duyệt / từ chối / hoàn tất: CHỈ ADMIN, THU_KHO (SRS F5.2–F5.6). Bản gốc chỉ có protect — QA/QC gọi thẳng API hoàn tất được 🔧
import express from 'express';
import {
  getDanhSach, getChiTiet, taoPhieu, capNhatPhieu, xoaPhieu, duyetPhieu, tuChoiPhieu, hoanTatPhieu, getTheoDoi,
} from '../controllers/phieuDeNghiController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  idValidator, taoPhieuValidator, suaPhieuValidator, duyetValidator, tuChoiValidator,
} from '../validators/phieuDeNghiValidators.js';

const router = express.Router();
// Q3 (v6): tổ trưởng lập / xem phiếu của TỔ MÌNH — phạm vi kiểm trong controller (phamViToTruong)
const xem = authorizeRoles('ADMIN', 'THU_KHO', 'QUAN_DOC', 'QA_QC', 'TO_TRUONG');
const lap = authorizeRoles('ADMIN', 'THU_KHO', 'QUAN_DOC', 'TO_TRUONG');
const kho = authorizeRoles('ADMIN', 'THU_KHO');

router.route('/')
  .get(protect, xem, getDanhSach)
  .post(protect, lap, taoPhieuValidator, validateRequest, taoPhieu);

router.get('/:id/theo-doi', protect, xem, idValidator, validateRequest, getTheoDoi);
router.put('/:id/duyet', protect, kho, duyetValidator, validateRequest, duyetPhieu);
router.put('/:id/tuchoi', protect, kho, tuChoiValidator, validateRequest, tuChoiPhieu);
router.put('/:id/hoantat', protect, kho, idValidator, validateRequest, hoanTatPhieu);

router.route('/:id')
  .get(protect, xem, idValidator, validateRequest, getChiTiet)
  .put(protect, lap, suaPhieuValidator, validateRequest, capNhatPhieu)
  .delete(protect, lap, idValidator, validateRequest, xoaPhieu); // chỉ phiếu chờ duyệt, người lập hoặc ADMIN — kiểm trong controller

export default router;
