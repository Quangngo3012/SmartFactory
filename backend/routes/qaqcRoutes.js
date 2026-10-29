// MOD-4 · /api/qaqc — chỉ ADMIN, QA_QC (SRS F4.4).
import express from 'express';
import { getDanhSachKiemDinh, taoPhieuKiemDinh, suaPhieuKiemDinh } from '../controllers/qaqcController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { phieuQCValidator, suaPhieuQCValidator } from '../validators/lenhSxQcValidators.js';

const router = express.Router();
router.use(protect, authorizeRoles('ADMIN', 'QA_QC'));

router.route('/')
  .get(getDanhSachKiemDinh)
  .post(phieuQCValidator, validateRequest, taoPhieuKiemDinh);

router.put('/:id', suaPhieuQCValidator, validateRequest, suaPhieuKiemDinh);

export default router;
