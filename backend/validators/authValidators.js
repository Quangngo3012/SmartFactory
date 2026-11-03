// Kiểm định dạng TRƯỚC controller (SRS Bước 5 mục 0). Quy tắc nghiệp vụ (trùng email, tự khoá mình…) kiểm trong controller.
import { body, param } from 'express-validator';
import { VAI_TRO } from '../models/NguoiDung.js';

// Không dùng normalizeEmail() như bản gốc: mặc định nó XOÁ dấu chấm của địa chỉ Gmail (ho.ten@gmail.com → hoten@gmail.com)
// → lưu một đằng, đăng nhập một nẻo. Chỉ cắt khoảng trắng + chữ thường.
const email = (truong = 'email') => body(truong).trim().toLowerCase()
  .isEmail().withMessage('Email không đúng định dạng')
  .isLength({ max: 100 }).withMessage('Email tối đa 100 ký tự');
const matKhau = (truong) => body(truong).isString().withMessage('Mật khẩu phải là chuỗi')
  .isLength({ min: 6, max: 128 }).withMessage('Mật khẩu phải có từ 6 đến 128 ký tự');
const hoTen = () => body('hoTen').isString().withMessage('Họ tên phải là chuỗi').trim()
  .notEmpty().withMessage('Họ tên không được để trống')
  .isLength({ max: 100 }).withMessage('Họ tên tối đa 100 ký tự');
const vaiTro = () => body('vaiTro').isIn(VAI_TRO).withMessage(`Vai trò phải là một trong: ${VAI_TRO.join(', ')}`);

export const loginValidator = [email(), matKhau('matKhau')];

// Q3 (v6): tổ của tổ trưởng — bắt buộc hay không tuỳ vai trò, kiểm trong controller
const toSanXuatId = () => body('toSanXuatId').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('Tổ sản xuất không hợp lệ').toInt();

export const registerValidator = [hoTen(), email(), matKhau('matKhau'), vaiTro(), toSanXuatId()];

export const updateUserValidator = [
  param('id').isInt({ min: 1 }).withMessage('Mã tài khoản không hợp lệ'),
  hoTen().optional(),
  email().optional(),
  vaiTro().optional(),
  toSanXuatId(),
  matKhau('matKhau').optional({ values: 'falsy' }), // để trống = không đổi mật khẩu
];

export const profileValidator = [hoTen()];

export const userIdParamValidator = [param('id').isInt({ min: 1 }).withMessage('Mã tài khoản không hợp lệ')];
