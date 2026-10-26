import express from 'express';
import {
  getDanhSachHangHoa,
  getChiTietHangHoa,
  taoHangHoa,
  capNhatHangHoa,
  xoaHangHoa,
  tinhGiaThanhBOM,
  importGiaVon,
} from '../controllers/hangHoaController.js';
import { protect, admin } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { 
  hangHoaValidator, 
  updateHangHoaValidator, 
  hangHoaIdParamValidator 
} from '../validators/hangHoaValidator.js';

const router = express.Router();

router.route('/')
  .get(protect, getDanhSachHangHoa)
  .post(protect, admin, hangHoaValidator, validateRequest, taoHangHoa);

router.post('/import-gia', protect, admin, importGiaVon);
router.get('/:id/giachanh', protect, hangHoaIdParamValidator, validateRequest, tinhGiaThanhBOM);

router.route('/:id')
  .get(protect, hangHoaIdParamValidator, validateRequest, getChiTietHangHoa)
  .put(protect, admin, hangHoaIdParamValidator, updateHangHoaValidator, validateRequest, capNhatHangHoa)
  .delete(protect, admin, hangHoaIdParamValidator, validateRequest, xoaHangHoa);

export default router;
