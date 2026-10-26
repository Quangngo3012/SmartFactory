import { body } from 'express-validator';

export const createPhieuValidator = [
  body('loaiPhieu').isIn(['NHAP_MUA', 'NHAP_SAN_XUAT', 'XUAT_SAN_XUAT', 'XUAT_BAN', 'KHAC']),
  body('phieuThamChieu').optional().isString().trim().isLength({ max: 100 }),
  body('ghiChu').optional().isString().trim().isLength({ max: 500 }),
  body('danhSachHang').isArray({ min: 1 }),
  body('danhSachHang.*.hangHoa').isMongoId(),
  body('danhSachHang.*.soLuong').isFloat({ gt: 0 }),
  body('danhSachHang.*.donGia').optional().isFloat({ min: 0 })
];
