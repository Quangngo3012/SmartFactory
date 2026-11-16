// MOD-3 · /api/bom — xem: 4 vai trò văn phòng (không có tổ trưởng); lưu: ADMIN, QUAN_DOC; xoá: ADMIN (SRS F3.1).
import express from 'express';
import { getDanhSachBOM, getChiTietBOM, luuDinhMucBOM, xoaBOM, importBOM } from '../controllers/bomController.js';
import { protect, admin, authorizeRoles, vanPhong } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { idValidator, luuBOMValidator } from '../validators/bomKhsxValidators.js';

const router = express.Router();

router.route('/')
  .get(protect, vanPhong, getDanhSachBOM)
  .post(protect, authorizeRoles('ADMIN', 'QUAN_DOC'), luuBOMValidator, validateRequest, luuDinhMucBOM);

router.post('/import', protect, authorizeRoles('ADMIN', 'QUAN_DOC'), importBOM); // US-QD-07 — định mức từ Excel

router.route('/:id')
  .get(protect, vanPhong, idValidator, validateRequest, getChiTietBOM)
  .delete(protect, admin, idValidator, validateRequest, xoaBOM);

export default router;
