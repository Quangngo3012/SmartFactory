// F5.1 — kiểm định dạng phiếu nhập / xuất. Câu thông báo theo AC của US-TK-01, TK-02.
import { body, param, query } from 'express-validator';
import { LOAI_PHIEU_NHAP, LOAI_PHIEU_XUAT } from '../models/NhapXuatTon.js';

const chuoi = (truong, ten, max) => body(truong).optional({ values: 'null' })
  .isString().withMessage(`${ten} phải là chuỗi`).trim().isLength({ max }).withMessage(`${ten} tối đa ${max} ký tự`);
const soTuyChon = (truong, ten, dieuKien) => body(truong).optional({ values: 'null' })
  .isFloat(dieuKien).withMessage(ten).toFloat();

export const taoPhieuValidator = [
  // Chỉ 6 loại người dùng được lập; 4 loại của vòng hàng trả lại do hệ thống tự sinh (US-TK-02 AC4)
  body('loaiPhieu').isIn([...LOAI_PHIEU_NHAP, ...LOAI_PHIEU_XUAT]).withMessage('Loại phiếu không hợp lệ'),
  body('ngayThucHien').optional({ values: 'falsy' }).isISO8601().withMessage('Ngày phiếu không đúng định dạng'),
  chuoi('phieuThamChieu', 'Phiếu tham chiếu', 1000),
  chuoi('ghiChu', 'Ghi chú', 1000),
  chuoi('doiTac', 'Đối tác', 200),
  body('toSanXuatId').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('Tổ sản xuất không hợp lệ').toInt(),
  body('danhSachHang').isArray({ min: 1 }).withMessage('Danh sách hàng hóa không được để trống'),
  body('danhSachHang.*.hangHoaId').isInt({ min: 1 }).withMessage('Dòng hàng chưa chọn hàng hoá').toInt(),
  body('danhSachHang.*.soLuong').isFloat({ gt: 0, max: 99999999999999 }).withMessage('Số lượng phải lớn hơn 0').toFloat(),
  // Nhập mua BẮT BUỘC đơn giá > 0 — không có giá mua thì không tính được giá vốn, giá thành (US-TK-01 AC3)
  body('danhSachHang.*.donGia')
    .if(body('loaiPhieu').equals('NHAP_MUA'))
    .isFloat({ gt: 0 }).withMessage('Phiếu nhập mua bắt buộc nhập đơn giá lớn hơn 0'),
  soTuyChon('danhSachHang.*.donGia', 'Đơn giá không hợp lệ', { min: 0 }),
  // Lưu vết quy đổi đơn vị mua (chỉ NHAP_MUA dùng)
  soTuyChon('danhSachHang.*.soLuongMua', 'Số lượng mua phải lớn hơn 0', { gt: 0 }),
  soTuyChon('danhSachHang.*.donGiaMua', 'Đơn giá mua không hợp lệ', { min: 0 }),
  chuoi('danhSachHang.*.donViMua', 'Đơn vị mua', 30),
  chuoi('danhSachHang.*.quyCachLo', 'Quy cách lô', 200),
];

export const danhSachPhieuValidator = [
  query('fromDate').optional({ values: 'falsy' }).isISO8601().withMessage('Khoảng thời gian không hợp lệ'),
  query('toDate').optional({ values: 'falsy' }).isISO8601().withMessage('Khoảng thời gian không hợp lệ'),
];

export const idPhieuValidator = [param('id').isInt({ min: 1 }).withMessage('Mã phiếu (id) không hợp lệ')];

// F5.7 — huỷ phiếu bằng phiếu đảo (US-AD-06 AC5): lý do bắt buộc, ghi vào phiếu đảo + thẻ kho
export const huyPhieuValidator = [
  ...idPhieuValidator,
  body('lyDo').isString().withMessage('Phải ghi lý do huỷ phiếu').trim()
    .notEmpty().withMessage('Phải ghi lý do huỷ phiếu').isLength({ max: 500 }).withMessage('Lý do tối đa 500 ký tự'),
];
