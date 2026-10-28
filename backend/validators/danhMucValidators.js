// F2.3, F2.4 — kiểm định dạng kho, tổ sản xuất, đối tác, cấu hình công ty. Độ dài theo cột NVARCHAR(n) của schema.sql.
import { body, param } from 'express-validator';
import { LOAI_DOI_TAC } from '../models/DanhMuc.js';

const chuoi = (truong, ten, max) => body(truong).optional({ values: 'null' })
  .isString().withMessage(`${ten} phải là chuỗi`).trim()
  .isLength({ max }).withMessage(`${ten} tối đa ${max} ký tự`);
const batBuoc = (truong, ten, max) => body(truong)
  .isString().withMessage(`${ten} phải là chuỗi`).trim()
  .notEmpty().withMessage(`${ten} không được để trống`)
  .isLength({ max }).withMessage(`${ten} tối đa ${max} ký tự`);
const trangThai = () => body('trangThai').optional().isBoolean().withMessage('Trạng thái phải là đúng / sai').toBoolean();
const email = () => body('email').optional({ values: 'falsy' }).trim()
  .isEmail().withMessage('Email không đúng định dạng').isLength({ max: 100 }).withMessage('Email tối đa 100 ký tự');

export const idValidator = [param('id').isInt({ min: 1 }).withMessage('Mã bản ghi (id) không hợp lệ')];

// Tạo: trường chính bắt buộc. Sửa: cùng quy tắc nhưng trường nào không gửi thì giữ nguyên.
const tao = (cacTruong) => cacTruong.map(([truong, ten, max, bb]) => (bb ? batBuoc(truong, ten, max) : chuoi(truong, ten, max)));
const sua = (cacTruong) => [...idValidator, ...cacTruong.map(([truong, ten, max]) => batBuoc(truong, ten, max).optional())];

const TRUONG_KHO = [['maKho', 'Mã kho', 20, true], ['tenKho', 'Tên kho', 150, true], ['diaChi', 'Địa chỉ', 255], ['moTa', 'Mô tả', 255]];
const TRUONG_TO = [['maTo', 'Mã tổ', 20, true], ['tenTo', 'Tên tổ', 150, true], ['moTa', 'Mô tả', 255]];
const TRUONG_DOI_TAC = [['maDoiTac', 'Mã đối tác', 50, true], ['tenDoiTac', 'Tên đối tác', 200, true],
  ['soDienThoai', 'Số điện thoại', 30], ['diaChi', 'Địa chỉ', 255], ['ghiChu', 'Ghi chú', 500]];
const loaiDoiTac = () => body('loaiDoiTac').isIn(LOAI_DOI_TAC).withMessage('Loại đối tác phải là NCC, DAI_LY hoặc KHACH_LE');

export const taoKhoValidator = [...tao(TRUONG_KHO), trangThai()];
export const suaKhoValidator = [...sua(TRUONG_KHO.filter(([, , , bb]) => bb)), chuoi('diaChi', 'Địa chỉ', 255), chuoi('moTa', 'Mô tả', 255), trangThai()];
export const taoToValidator = [...tao(TRUONG_TO), trangThai()];
export const suaToValidator = [...sua(TRUONG_TO.filter(([, , , bb]) => bb)), chuoi('moTa', 'Mô tả', 255), trangThai()];
export const taoDoiTacValidator = [...tao(TRUONG_DOI_TAC), loaiDoiTac(), email(), trangThai()];
export const suaDoiTacValidator = [...sua(TRUONG_DOI_TAC.filter(([, , , bb]) => bb)), loaiDoiTac().optional(),
  ...TRUONG_DOI_TAC.filter(([, , , bb]) => !bb).map(([t, ten, max]) => chuoi(t, ten, max)), email(), trangThai()];

// F2.4 — logo chỉ nhận URL http(s) hoặc ảnh base64 (data:image/...): chặn chuỗi kiểu "javascript:" lọt vào thẻ <img> của phiếu in
export const cauHinhValidator = [
  batBuoc('tenCongTy', 'Tên công ty', 200).optional(),
  chuoi('maSoThue', 'Mã số thuế', 30), chuoi('diaChi', 'Địa chỉ', 255), chuoi('soDienThoai', 'Số điện thoại', 30),
  chuoi('website', 'Website', 150), email(),
  body('logo').optional().isString().withMessage('Logo phải là chuỗi')
    .custom((v) => v === '' || /^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,/i.test(v) || /^https?:\/\//i.test(v))
    .withMessage('Logo phải là đường dẫn http(s) hoặc ảnh base64 (data:image/…)'),
];
