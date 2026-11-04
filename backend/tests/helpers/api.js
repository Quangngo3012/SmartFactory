// Tiện ích gọi API trong kiểm thử. Tài khoản demo lấy từ DATN/sql/sample_data.sql (cùng mật khẩu demo).
import assert from 'node:assert/strict';
import http from 'node:http';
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

// MỘT server lắng nghe sẵn + MỘT kết nối giữ lại (keep-alive) cho cả file kiểm thử — KHÔNG dùng request(app) mặc định
// (mỗi request mở một server tạm + một kết nối TCP mới rồi đóng ngay). Lý do (M8 mục 7): khi HAI ĐẦU kết nối nằm chung một
// tiến trình, nhịp mở – đóng socket dồn dập làm node.exe (Node 24.15, Windows) sập native 0xC0000409, không in lỗi —
// tái tạo 3/3 lần với tải có ghi; cùng tải mà chỉ dùng 1 kết nối, hoặc khách là fetch, hoặc backend ở tiến trình riêng: 0 lần.
// maxSockets: 1 BẮT BUỘC — supertest trả kết quả TRƯỚC khi socket cũ về lại agent; không giới hạn thì request sau mở socket
// mới, keep-alive vô tác dụng (đo được: 200 request → 201 kết nối). Các ca "hai người cùng lúc" chỉ có MỘT request HTTP
// đang chạy (người kia thao tác thẳng trên CSDL) nên không bị xếp hàng sai.
// unref server + từng kết nối phía server: không giữ tiến trình sống khi file kiểm thử xong. Giữ keepAliveTimeout mặc
// định (5 s) — agent tự bỏ socket rảnh sớm hơn theo tiêu đề Keep-Alive, tránh gửi trúng lúc server đang đóng kết nối.
const server = app.listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
server.unref();
server.on('connection', (socket) => socket.unref());
const giuKetNoi = new http.Agent({ keepAlive: true, maxSockets: 1 });
const may = request(server);
const PHUONG_THUC = ['get', 'post', 'put', 'patch', 'delete'];

export const api = () => Object.fromEntries(PHUONG_THUC.map((pt) => [pt, (url) => may[pt](url).agent(giuKetNoi)]));
export const auth = (token) => ({ Authorization: `Bearer ${token}` });

export async function dangNhap(email, matKhau = MAT_KHAU_DEMO) {
  const res = await api().post('/api/auth/login').send({ email, matKhau });
  assert.equal(res.status, 200, `Đăng nhập ${email} thất bại: ${res.body.message}`);
  return res.body.token;
}
