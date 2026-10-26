import express from 'express';
import { getDanhSachKiemDinh, createPhieuKiemDinh, updatePhieuKiemDinh } from '../controllers/qaqcController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { createQaqcValidator, updateQaqcValidator } from '../validators/qaqcValidators.js';

const router = express.Router();

// Tất cả các route QA/QC đều cần quyền ADMIN hoặc QA_QC
router.use(protect);
router.use(authorizeRoles('ADMIN', 'QA_QC'));

router.route('/')
  .get(getDanhSachKiemDinh)
  .post(createQaqcValidator, validateRequest, createPhieuKiemDinh);

router.route('/:id')
  .put(updateQaqcValidator, validateRequest, updatePhieuKiemDinh);

export default router;
