import { body, param } from 'express-validator';

export const phieuNhapXuatValidator = [
  body('loaiPhieu')
    .isIn(['NHAP_MUA', 'NHAP_SAN_XUAT', 'XUAT_SAN_XUAT', 'XUAT_BAN', 'KHAC'])
    .withMessage('Loại phiếu không hợp lệ'),
  body('phieuThamChieu')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 100 }).withMessage('Phiếu tham chiếu tối đa 100 ký tự'),
  body('ghiChu')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 500 }).withMessage('Ghi chú tối đa 500 ký tự'),
  body('danhSachHang')
    .isArray({ min: 1 }).withMessage('Danh sách hàng hóa không được để trống'),
  body('danhSachHang.*.hangHoa')
    .isMongoId().withMessage('ID hàng hóa không hợp lệ'),
  body('danhSachHang.*.soLuong')
    .isFloat({ min: 0.001 }).withMessage('Số lượng phải lớn hơn 0'),
  // Nhập mua BẮT BUỘC có đơn giá — thiếu giá mua thì không tính được giá vốn/giá thành
  body('danhSachHang.*.donGia')
    .if(body('loaiPhieu').equals('NHAP_MUA'))
    .isFloat({ gt: 0 }).withMessage('Phiếu nhập mua bắt buộc nhập đơn giá lớn hơn 0'),
  body('danhSachHang.*.donGia')
    .optional()
    .isFloat({ min: 0 }).withMessage('Đơn giá không hợp lệ'),
  // Trường lưu vết quy đổi (đơn vị mua) — tùy chọn
  body('danhSachHang.*.soLuongMua')
    .optional({ nullable: true })
    .isFloat({ gt: 0 }).withMessage('Số lượng mua phải lớn hơn 0'),
  body('danhSachHang.*.donGiaMua')
    .optional({ nullable: true })
    .isFloat({ min: 0 }).withMessage('Đơn giá mua không hợp lệ'),
  body('danhSachHang.*.donViMua')
    .optional({ nullable: true })
    .isString().trim().isLength({ max: 30 }).withMessage('Đơn vị mua tối đa 30 ký tự'),
  body('danhSachHang.*.quyCachLo')
    .optional({ nullable: true })
    .isString().trim().isLength({ max: 120 }).withMessage('Quy cách lô tối đa 120 ký tự'),
];

export const phieuIdParamValidator = [
  param('id').isMongoId().withMessage('ID phiếu không hợp lệ')
];
