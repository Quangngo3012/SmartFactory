// F2.1 — kiểm định dạng hàng hoá. Độ dài theo cột trong schema.sql (NVARCHAR(n)).
import { body, param } from 'express-validator';
import { LOAI_HANG_HOA, KIEU_QUY_DOI } from '../models/HangHoa.js';

const chuoi = (truong, ten, max) => body(truong).isString().withMessage(`${ten} phải là chuỗi`).trim()
  .isLength({ max }).withMessage(`${ten} tối đa ${max} ký tự`);
const batBuoc = (truong, ten, max) => chuoi(truong, ten, max).notEmpty().withMessage(`${ten} không được để trống`);
const soKhongAm = (truong, ten) => body(truong).optional({ values: 'null' })
  .isFloat({ min: 0, max: 99999999999999 }).withMessage(`${ten} phải là số không âm`).toFloat();

const truongChung = [
  chuoi('quyCach', 'Quy cách', 300).optional(),
  // S4: khoá ngoại ToSanXuat; null / rỗng = mặt hàng không gắn tổ
  body('toSanXuatId').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('Tổ sản xuất không hợp lệ').toInt(),
  soKhongAm('tonToiThieu', 'Tồn tối thiểu'),
  soKhongAm('giaVon', 'Giá vốn'),
  chuoi('donViMua', 'Đơn vị mua', 30).optional(),
  body('kieuQuyDoi').optional().isIn(KIEU_QUY_DOI).withMessage(`Kiểu quy đổi phải là một trong: ${KIEU_QUY_DOI.join(', ')}`),
  soKhongAm('heSoQuyDoi', 'Hệ số quy đổi'),
];

export const taoHangHoaValidator = [
  batBuoc('maHangHoa', 'Mã hàng hoá', 50),
  batBuoc('tenHangHoa', 'Tên hàng hoá', 300),
  body('loaiHangHoa').isIn(LOAI_HANG_HOA).withMessage('Loại hàng hoá phải là Vật tư, Bán thành phẩm hoặc Thành phẩm'),
  batBuoc('donViTinh', 'Đơn vị tính', 30),
  ...truongChung,
];

export const suaHangHoaValidator = [
  param('id').isInt({ min: 1 }).withMessage('Mã hàng hoá (id) không hợp lệ'),
  batBuoc('tenHangHoa', 'Tên hàng hoá', 300).optional(),
  body('loaiHangHoa').optional().isIn(LOAI_HANG_HOA).withMessage('Loại hàng hoá phải là Vật tư, Bán thành phẩm hoặc Thành phẩm'),
  batBuoc('donViTinh', 'Đơn vị tính', 30).optional(),
  ...truongChung,
];

export const idHangHoaValidator = [param('id').isInt({ min: 1 }).withMessage('Mã hàng hoá (id) không hợp lệ')];
