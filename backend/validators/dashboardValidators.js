// F6.4 — tổ cần xem tiến độ. Quản trị / Quản đốc truyền ?toSanXuatId=; tổ trưởng bỏ qua (máy chủ lấy tổ của tài khoản).
import { query } from 'express-validator';

export const tienDoToValidator = [
  query('toSanXuatId').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('Tổ sản xuất không hợp lệ').toInt(),
];
