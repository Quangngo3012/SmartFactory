// MOD-4 · /api/qaqc — chỉ ADMIN, QA_QC (SRS F4.4).
import express from 'express';
import { getDanhSachKiemDinh, taoPhieuKiemDinh, suaPhieuKiemDinh, xoaPhieuKiemDinh } from '../controllers/qaqcController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { idValidator, phieuQCValidator, suaPhieuQCValidator } from '../validators/lenhSxQcValidators.js';

const router = express.Router();
router.use(protect, authorizeRoles('ADMIN', 'QA_QC'));

router.route('/')
  .get(getDanhSachKiemDinh)
  .post(phieuQCValidator, validateRequest, taoPhieuKiemDinh);

router.route('/:id')
  .put(suaPhieuQCValidator, validateRequest, suaPhieuKiemDinh)
  .delete(idValidator, validateRequest, xoaPhieuKiemDinh); // chỉ phiếu nháp — US-QC-05

export default router;
