// MOD-2 · /api/kho — xem: mọi vai trò; thêm / sửa / xoá: ADMIN (SRS F2.3).
import express from 'express';
import { kho } from '../controllers/danhMucController.js';
import { protect, admin } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { idValidator, taoKhoValidator, suaKhoValidator } from '../validators/danhMucValidators.js';

const router = express.Router();

router.route('/')
  .get(protect, kho.getDanhSach)
  .post(protect, admin, taoKhoValidator, validateRequest, kho.tao);

router.route('/:id')
  .put(protect, admin, suaKhoValidator, validateRequest, kho.capNhat)
  .delete(protect, admin, idValidator, validateRequest, kho.xoa);

export default router;
