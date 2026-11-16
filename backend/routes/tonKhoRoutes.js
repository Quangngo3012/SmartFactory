// MOD-6 · /api/tonkho — đọc: 4 vai trò văn phòng (SRS F6.1–F6.3); tổ trưởng không xem tồn kho (Q3).
// Bản gốc còn POST /init, /import-bulk, /update ghi thẳng bảng tồn — không làm (trái D8). Điều chỉnh tồn đi qua /kiem-ke:
// chênh lệch thành phiếu nhập khác / xuất khác qua F5.0 (F5.8, US-TK-06).
import express from 'express';
import { getTonKho, getTheKho, getBaoCaoNXT, kiemKe } from '../controllers/tonKhoController.js';
import { protect, vanPhong, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();
router.use(protect, vanPhong);

router.get('/', getTonKho);
router.get('/lichsu', getTheKho);
router.get('/baocao', getBaoCaoNXT);
router.post('/kiem-ke', authorizeRoles('ADMIN', 'THU_KHO'), kiemKe);

export default router;
