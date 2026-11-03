// Tiện ích gọi API trong kiểm thử. Tài khoản demo lấy từ DATN/sql/sample_data.sql (cùng mật khẩu demo).
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../../app.js';

export const MAT_KHAU_DEMO = 'Demo@2026';
export const TK = {
  ADMIN: 'admin@demo.local',
  THU_KHO: 'thukho@demo.local',
  QUAN_DOC: 'quandoc@demo.local',
  QA_QC: 'qc@demo.local',
  TO_TRUONG: 'totruong@demo.local', // v6 (Q3) — Tổ May bọc
};
// 4 vai trò "văn phòng" — tổ trưởng chỉ dùng phiếu đề nghị + tiến độ tổ
export const VAN_PHONG = ['ADMIN', 'THU_KHO', 'QUAN_DOC', 'QA_QC'];

export const api = () => request(app);
export const auth = (token) => ({ Authorization: `Bearer ${token}` });

export async function dangNhap(email, matKhau = MAT_KHAU_DEMO) {
  const res = await api().post('/api/auth/login').send({ email, matKhau });
  assert.equal(res.status, 200, `Đăng nhập ${email} thất bại: ${res.body.message}`);
  return res.body.token;
}
