// MOD-2 · /api/tosanxuat — xem: mọi vai trò; thêm / sửa / xoá: ADMIN (SRS F2.3).
import express from 'express';
import { toSanXuat } from '../controllers/danhMucController.js';
import { protect, admin } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { idValidator, taoToValidator, suaToValidator } from '../validators/danhMucValidators.js';

const router = express.Router();

router.route('/')
  .get(protect, toSanXuat.getDanhSach)
  .post(protect, admin, taoToValidator, validateRequest, toSanXuat.tao);

router.route('/:id')
  .put(protect, admin, suaToValidator, validateRequest, toSanXuat.capNhat)
  .delete(protect, admin, idValidator, validateRequest, toSanXuat.xoa);

export default router;
