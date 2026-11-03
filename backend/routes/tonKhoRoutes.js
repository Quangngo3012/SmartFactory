// MOD-6 · /api/tonkho — chỉ đọc, 4 vai trò văn phòng (SRS F6.1–F6.3); tổ trưởng không xem tồn kho (Q3).
// Bản gốc còn POST /init, /import-bulk, /update — SRS 0.4: không làm thành API (nạp tồn qua API riêng là đường ghi kho thứ hai, trái D8).
import express from 'express';
import { getTonKho, getTheKho, getBaoCaoNXT } from '../controllers/tonKhoController.js';
import { protect, vanPhong } from '../middleware/authMiddleware.js';

const router = express.Router();
router.use(protect, vanPhong);

router.get('/', getTonKho);
router.get('/lichsu', getTheKho);
router.get('/baocao', getBaoCaoNXT);

export default router;
