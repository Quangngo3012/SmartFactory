import express from 'express';
import { calculateBOM, createKHSX, getKHSXList, updateKHSXStatus, deleteKHSX, updateKHSX, tongHopNhuCauVatTu } from '../controllers/khsxController.js';
import { protect, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { bocTachValidator, createKhsxValidator } from '../validators/khsxValidators.js';

const router = express.Router();

router.post('/boc-tach', protect, authorizeRoles('ADMIN', 'QUAN_DOC'), bocTachValidator, validateRequest, calculateBOM);
router.get('/tong-hop-vat-tu', protect, authorizeRoles('ADMIN', 'QUAN_DOC', 'THU_KHO'), tongHopNhuCauVatTu);

router.route('/')
  .post(protect, authorizeRoles('ADMIN', 'QUAN_DOC'), createKhsxValidator, validateRequest, createKHSX)
  .get(protect, authorizeRoles('ADMIN', 'QUAN_DOC', 'QA_QC', 'THU_KHO'), getKHSXList);

router.patch('/:id/status', protect, authorizeRoles('ADMIN'), updateKHSXStatus);
router.delete('/:id', protect, authorizeRoles('ADMIN', 'QUAN_DOC'), deleteKHSX);
router.put('/:id', protect, authorizeRoles('ADMIN', 'QUAN_DOC'), updateKHSX);

export default router;
