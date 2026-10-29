// MOD-3 · /api/khsx — bóc tách, lập / sửa / xoá: ADMIN, QUAN_DOC; duyệt / huỷ: CHỈ ADMIN; xem: thêm QA_QC, THU_KHO (SRS F3.2–F3.5).
import express from 'express';
import {
  calculateBOM, getKHSXList, createKHSX, updateKHSX, updateKHSXStatus, deleteKHSX,
} from '../controllers/khsxController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  idValidator, bocTachValidator, luuKeHoachValidator, suaKeHoachValidator, trangThaiValidator,
} from '../validators/bomKhsxValidators.js';

const router = express.Router();
const nguoiLap = authorizeRoles('ADMIN', 'QUAN_DOC');

router.post('/boc-tach', protect, nguoiLap, bocTachValidator, validateRequest, calculateBOM);

router.route('/')
  .get(protect, authorizeRoles('ADMIN', 'QUAN_DOC', 'QA_QC', 'THU_KHO'), getKHSXList)
  .post(protect, nguoiLap, luuKeHoachValidator, validateRequest, createKHSX);

router.patch('/:id/status', protect, authorizeRoles('ADMIN'), trangThaiValidator, validateRequest, updateKHSXStatus);

router.route('/:id')
  .put(protect, nguoiLap, suaKeHoachValidator, validateRequest, updateKHSX)
  .delete(protect, nguoiLap, idValidator, validateRequest, deleteKHSX);

export default router;
