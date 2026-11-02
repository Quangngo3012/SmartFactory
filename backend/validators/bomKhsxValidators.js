// F3.1–F3.5 — kiểm định dạng BOM và kế hoạch. Các câu nghiệp vụ nguyên văn AC (chưa chọn thành phẩm, chưa chọn tổ…)
// kiểm trong controller để trả đúng câu, ở đây chỉ chặn sai KIỂU dữ liệu.
import { body, param } from 'express-validator';
import { TRANG_THAI_KH } from '../models/BomKeHoach.js';

export const idValidator = [param('id').isInt({ min: 1 }).withMessage('Mã bản ghi (id) không hợp lệ')];

export const luuBOMValidator = [
  body('thanhPhamId').isInt({ min: 1 }).withMessage('Chưa chọn sản phẩm').toInt(),
  body('danhSachVatTu').isArray({ min: 1 }).withMessage('Định mức phải có ít nhất một dòng vật tư'),
  body('danhSachVatTu.*.vatTuId').isInt({ min: 1 }).withMessage('Dòng định mức chưa chọn vật tư').toInt(),
  body('danhSachVatTu.*.soLuong').isFloat({ gt: 0, max: 99999999999999 }).withMessage('Số lượng định mức phải lớn hơn 0').toFloat(),
  body('danhSachVatTu.*.haoHut_PhanTram').optional({ values: 'null' })
    .isFloat({ min: 0, max: 100 }).withMessage('Hao hụt phải từ 0 đến 100%').toFloat(),
];

const dongThanhPham = [
  body('danhSachThanhPham.*.thanhPhamId').isInt({ min: 1 }).withMessage('Dòng kế hoạch chưa chọn thành phẩm').toInt(),
  body('danhSachThanhPham.*.soLuong').isInt({ min: 1 }).withMessage('Số lượng sản xuất phải là số nguyên dương').toInt(),
  body('chiCapMot').optional().isBoolean().withMessage('chiCapMot phải là đúng / sai').toBoolean(),
];

export const bocTachValidator = [
  ...dongThanhPham,
  body('boQuaKeHoachId').optional({ values: 'null' }).isInt({ min: 1 }).withMessage('Mã kế hoạch bỏ qua không hợp lệ').toInt(),
];

export const luuKeHoachValidator = [
  ...dongThanhPham,
  // Thiếu tổ → controller báo câu AC "Vui lòng chọn tổ sản xuất" (US-QD-03 AC3); ở đây chỉ chặn sai kiểu
  body('toSanXuatId').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('Tổ sản xuất không hợp lệ').toInt(),
];

export const suaKeHoachValidator = [...idValidator, ...luuKeHoachValidator];

export const trangThaiValidator = [
  ...idValidator,
  body('trangThai').isIn(TRANG_THAI_KH).withMessage('Trạng thái không hợp lệ'),
];
