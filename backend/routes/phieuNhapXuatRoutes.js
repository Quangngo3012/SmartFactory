import express from 'express';
import { createPhieu, getPhieuList, getPhieuChiTiet } from '../controllers/phieuNhapXuatController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { phieuNhapXuatValidator, phieuIdParamValidator } from '../validators/phieuNhapXuatValidator.js';
import { validateRequest } from '../middleware/validateRequest.js';

const router = express.Router();

router.route('/')
  .get(protect, authorizeRoles('ADMIN', 'THU_KHO', 'QUAN_DOC'), getPhieuList)
  .post(protect, authorizeRoles('ADMIN', 'THU_KHO'), phieuNhapXuatValidator, validateRequest, createPhieu);

router.get('/:id', protect, authorizeRoles('ADMIN', 'THU_KHO', 'QUAN_DOC'), phieuIdParamValidator, validateRequest, getPhieuChiTiet);

export default router;
