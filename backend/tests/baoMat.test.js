// M8 · Rà soát bảo mật — chèn SQL, token giả, tiêu đề HTTP. (Phân quyền từng route: k7.maTranPhanQuyen.test.js;
// CORS: nen.test.js; giới hạn đăng nhập: mod1.gioiHanDangNhap.test.js; không lộ lỗi gốc: loi.test.js.)
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { api, auth, dangNhap, TK } from './helpers/api.js';

after(() => sequelize.close()); // như mọi file khác — thiếu thì tiến trình chờ kết nối CSDL tự hết hạn (~10 s) mới thoát

const demBang = async () => (await sequelize.query(
  `SELECT (SELECT COUNT(*) FROM sys.tables) AS soBang, (SELECT COUNT(*) FROM dbo.HangHoa) AS hangHoa,
          (SELECT COUNT(*) FROM dbo.Kho) AS kho, (SELECT COUNT(*) FROM dbo.NguoiDung) AS nguoiDung`,
  { type: QueryTypes.SELECT }))[0];

describe('M8 · Bảo mật — chèn SQL qua ô tìm kiếm / tham số', () => {
  let token;
  before(async () => { token = await dangNhap(TK.ADMIN); });

  const CHUOI_DOC = ["' OR 1=1 --", "x'; DROP TABLE dbo.Kho; --", "%' UNION SELECT matKhau FROM dbo.NguoiDung --"];

  it('từ khoá chứa câu SQL → được hiểu là chữ thường: không lỗi, không trả thêm dòng, không bảng nào bị xoá', async () => {
    const truoc = await demBang();
    for (const kw of CHUOI_DOC) {
      const q = encodeURIComponent(kw);
      for (const url of [`/api/hanghoa?keyword=${q}`, `/api/hanghoa?page=1&keyword=${q}`, `/api/tonkho?keyword=${q}`,
        `/api/phieunhapxuat?page=1&keyword=${q}`, `/api/phieudenghi?page=1&keyword=${q}`]) {
        const res = await api().get(url).set(auth(token));
        assert.equal(res.status, 200, `${url} → ${res.status}`);
        const ds = Array.isArray(res.body) ? res.body : res.body.data;
        assert.equal(ds.length, 0, `${url} trả ${ds.length} dòng — từ khoá bị chạy như câu SQL`);
      }
    }
    assert.deepEqual(await demBang(), truoc);
  });

  it('mã hàng hoá / email chứa câu SQL → 404 / 401 như dữ liệu sai bình thường', async () => {
    const theKho = await api().get(`/api/tonkho/lichsu?maHangHoa=${encodeURIComponent(CHUOI_DOC[0])}`).set(auth(token));
    assert.equal(theKho.status, 404);
    const dn = await api().post('/api/auth/login').send({ email: "admin@demo.local' --", matKhau: 'x' });
    assert.ok([400, 401].includes(dn.status), `đăng nhập → ${dn.status}`);
  });
});

describe('M8 · Bảo mật — token giả và tiêu đề HTTP', () => {
  it('token tự ký bằng khoá khác, token alg "none", token của tài khoản không tồn tại → 401', async () => {
    const khoaKhac = jwt.sign({ id: 1 }, 'khoa-doan-mo', { expiresIn: '1h' });
    const khongKy = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from('{"id":1}').toString('base64url')}.`;
    const nguoiMa = jwt.sign({ id: 999999 }, process.env.JWT_SECRET, { expiresIn: '1h' });
    for (const t of [khoaKhac, khongKy, nguoiMa]) {
      const res = await api().get('/api/auth/users').set(auth(t));
      assert.equal(res.status, 401, `token ${t.slice(0, 20)}… → ${res.status}`);
    }
  });

  it('Helmet: chặn đoán kiểu nội dung, chặn nhúng khung, có chính sách nội dung; không lộ "X-Powered-By: Express"', async () => {
    const res = await api().get('/api/health');
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.ok(res.headers['x-frame-options'], 'thiếu X-Frame-Options');
    assert.ok(res.headers['content-security-policy'], 'thiếu Content-Security-Policy');
    assert.equal(res.headers['x-powered-by'], undefined);
  });
});
