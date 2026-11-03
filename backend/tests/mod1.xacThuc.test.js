// MOD-1 · Xác thực & Người dùng — mỗi ca mang mã AC của SRS Bước 3 (US-CH-01, CH-02, AD-01, AD-02).
// US-CH-01 AC4 (giới hạn đăng nhập) ở file riêng mod1.gioiHanDangNhap.test.js vì bộ đếm giới hạn dùng chung trong một tiến trình.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { api, auth, dangNhap, TK, MAT_KHAU_DEMO } from './helpers/api.js';

after(() => sequelize.close());

const chon = (sql, replacements) => sequelize.query(sql, { type: QueryTypes.SELECT, replacements });
let tokenAdmin;
let idAdmin;

// Quản trị tạo một tài khoản mới để thử — mỗi ca một email riêng, không phụ thuộc thứ tự
async function taoTaiKhoan(hau, vaiTro = 'QA_QC', matKhau = MAT_KHAU_DEMO) {
  const res = await api().post('/api/auth/register').set(auth(tokenAdmin))
    .send({ hoTen: `Nhân viên thử ${hau}`, email: `thu.${hau}@demo.local`, matKhau, vaiTro });
  assert.equal(res.status, 201, res.body.message);
  return res.body;
}

before(async () => {
  tokenAdmin = await dangNhap(TK.ADMIN);
  idAdmin = jwt.decode(tokenAdmin).id;
});

describe('US-CH-01 · Đăng nhập', () => {
  it('US-CH-01 AC1 · đúng email + mật khẩu → cấp token, trả vai trò, không trả mật khẩu', async () => {
    const res = await api().post('/api/auth/login').send({ email: TK.THU_KHO, matKhau: MAT_KHAU_DEMO });
    assert.equal(res.status, 200);
    assert.equal(res.body.vaiTro, 'THU_KHO');
    assert.equal(res.body.maNhanVien, 'NV002');
    assert.ok(res.body.token);
    assert.equal(res.body.matKhau, undefined);
    // token dùng được: vào được hệ thống (không 401), chỉ là không đủ quyền Quản trị (403)
    const thu = await api().get('/api/auth/users').set(auth(res.body.token));
    assert.equal(thu.status, 403);
  });

  it('US-CH-01 AC1 · email viết hoa / có khoảng trắng vẫn đăng nhập được', async () => {
    const res = await api().post('/api/auth/login').send({ email: '  ThuKho@Demo.Local ', matKhau: MAT_KHAU_DEMO });
    assert.equal(res.status, 200);
  });

  it('US-CH-01 AC2 · sai mật khẩu và email không tồn tại → CÙNG một thông báo 401', async () => {
    const saiMatKhau = await api().post('/api/auth/login').send({ email: TK.THU_KHO, matKhau: 'SaiMatKhau1' });
    const khongCoEmail = await api().post('/api/auth/login').send({ email: 'khong.co@demo.local', matKhau: 'SaiMatKhau1' });
    assert.equal(saiMatKhau.status, 401);
    assert.equal(khongCoEmail.status, 401);
    assert.equal(saiMatKhau.body.message, 'Email hoặc mật khẩu không hợp lệ');
    assert.deepEqual(khongCoEmail.body, saiMatKhau.body);
  });

  it('US-CH-01 AC2 · sai định dạng email → 400, không tới bước so mật khẩu', async () => {
    const res = await api().post('/api/auth/login').send({ email: 'khong-phai-email', matKhau: MAT_KHAU_DEMO });
    assert.equal(res.status, 400);
    assert.match(res.body.message, /Email không đúng định dạng/);
  });

  it('US-CH-01 AC3 · tài khoản bị khoá, nhập đúng mật khẩu → 401 "đã bị khóa"', async () => {
    const nd = await taoTaiKhoan('ac3');
    await api().put(`/api/auth/users/${nd.id}/status`).set(auth(tokenAdmin)).expect(200);
    const res = await api().post('/api/auth/login').send({ email: nd.email, matKhau: MAT_KHAU_DEMO });
    assert.equal(res.status, 401);
    assert.equal(res.body.message, 'Tài khoản của bạn đã bị khóa');
  });

  it('US-CH-01 AC3 · tài khoản bị khoá nhưng nhập SAI mật khẩu → chỉ báo sai, không lộ là đang khoá', async () => {
    const nd = await taoTaiKhoan('ac3b');
    await api().put(`/api/auth/users/${nd.id}/status`).set(auth(tokenAdmin)).expect(200);
    const res = await api().post('/api/auth/login').send({ email: nd.email, matKhau: 'SaiMatKhau1' });
    assert.equal(res.body.message, 'Email hoặc mật khẩu không hợp lệ');
  });

  it('US-CH-01 AC5 · token hết hạn / sai chữ ký / không có token → 401', async () => {
    const hetHan = jwt.sign({ id: idAdmin, exp: Math.floor(Date.now() / 1000) - 10 }, process.env.JWT_SECRET);
    const saiKhoa = jwt.sign({ id: idAdmin }, 'khoa-khong-dung', { expiresIn: '1h' });
    for (const [token, cau] of [[hetHan, 'token hỏng'], [saiKhoa, 'token hỏng']]) {
      const res = await api().get('/api/auth/users').set(auth(token));
      assert.equal(res.status, 401);
      assert.match(res.body.message, new RegExp(cau));
    }
    const khongToken = await api().get('/api/auth/users');
    assert.equal(khongToken.status, 401);
    assert.match(khongToken.body.message, /không có token/);
  });

  it('US-CH-01 AC5 · đang làm việc thì bị khoá → request kế tiếp bị 401 dù token còn hạn', async () => {
    const nd = await taoTaiKhoan('ac5');
    const token = await dangNhap(nd.email);
    await api().put('/api/auth/profile').set(auth(token)).send({ hoTen: 'Vẫn vào được' }).expect(200);
    await api().put(`/api/auth/users/${nd.id}/status`).set(auth(tokenAdmin)).expect(200);
    const res = await api().put('/api/auth/profile').set(auth(token)).send({ hoTen: 'Bị chặn' });
    assert.equal(res.status, 401);
    assert.match(res.body.message, /bị khóa hoặc không tồn tại/);
  });
});

describe('US-CH-02 · Đổi mật khẩu và cập nhật họ tên', () => {
  it('US-CH-02 AC1 · đúng mật khẩu cũ → đổi được, lưu dạng băm bcrypt, mật khẩu cũ hết dùng được', async () => {
    const nd = await taoTaiKhoan('ch02');
    const token = await dangNhap(nd.email);
    const res = await api().put('/api/auth/doi-mat-khau').set(auth(token))
      .send({ matKhauCu: MAT_KHAU_DEMO, matKhauMoi: 'MatKhauMoi@1' });
    assert.equal(res.status, 200);
    assert.equal(res.body.message, 'Đổi mật khẩu thành công');

    const [dong] = await chon('SELECT matKhau FROM dbo.NguoiDung WHERE Id = :id', { id: nd.id });
    assert.match(dong.matKhau, /^\$2[aby]\$10\$/); // chuỗi băm bcrypt, salt 10 — không phải mật khẩu thô
    await dangNhap(nd.email, 'MatKhauMoi@1');
    const cu = await api().post('/api/auth/login').send({ email: nd.email, matKhau: MAT_KHAU_DEMO });
    assert.equal(cu.status, 401);
  });

  it('US-CH-02 AC2 · sai mật khẩu cũ → 400, không đổi', async () => {
    const token = await dangNhap(TK.QA_QC);
    const res = await api().put('/api/auth/doi-mat-khau').set(auth(token))
      .send({ matKhauCu: 'KhongDung1', matKhauMoi: 'MatKhauMoi@1' });
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Mật khẩu cũ không đúng');
    await dangNhap(TK.QA_QC); // mật khẩu demo vẫn dùng được
  });

  it('US-CH-02 AC3 · mật khẩu mới < 6 ký tự hoặc để trống ô → 400 với câu tương ứng', async () => {
    const token = await dangNhap(TK.QA_QC);
    const ngan = await api().put('/api/auth/doi-mat-khau').set(auth(token)).send({ matKhauCu: MAT_KHAU_DEMO, matKhauMoi: '12345' });
    assert.equal(ngan.status, 400);
    assert.equal(ngan.body.message, 'Mật khẩu mới phải có ít nhất 6 ký tự');
    const trong = await api().put('/api/auth/doi-mat-khau').set(auth(token)).send({ matKhauCu: '', matKhauMoi: 'abcdef' });
    assert.equal(trong.status, 400);
    assert.equal(trong.body.message, 'Vui lòng nhập mật khẩu cũ và mật khẩu mới');
  });

  it('US-CH-02 · cập nhật họ tên của chính mình; họ tên trống → 400', async () => {
    const nd = await taoTaiKhoan('hoten');
    const token = await dangNhap(nd.email);
    const res = await api().put('/api/auth/profile').set(auth(token)).send({ hoTen: '  Nguyễn Văn Thử  ' });
    assert.equal(res.status, 200);
    assert.equal(res.body.hoTen, 'Nguyễn Văn Thử');
    const trong = await api().put('/api/auth/profile').set(auth(token)).send({ hoTen: '   ' });
    assert.equal(trong.status, 400);
    assert.match(trong.body.message, /Họ tên không được để trống/);
  });
});

describe('US-AD-01 · Tạo tài khoản và gán vai trò', () => {
  it('US-AD-01 AC1 · tạo tài khoản → Hoạt động, mã NV theo Id, mật khẩu băm, danh sách không bao giờ có mật khẩu', async () => {
    const res = await api().post('/api/auth/register').set(auth(tokenAdmin))
      .send({ hoTen: 'QC thứ hai', email: 'qc2@demo.local', matKhau: 'MatKhau@1', vaiTro: 'QA_QC' });
    assert.equal(res.status, 201);
    assert.equal(res.body.trangThai, 'HoatDong');
    assert.equal(res.body.vaiTro, 'QA_QC');
    assert.equal(res.body.maNhanVien, `NV${String(res.body.id).padStart(3, '0')}`);
    assert.equal(res.body.matKhau, undefined);

    const [dong] = await chon('SELECT matKhau FROM dbo.NguoiDung WHERE Id = :id', { id: res.body.id });
    assert.notEqual(dong.matKhau, 'MatKhau@1');
    assert.match(dong.matKhau, /^\$2[aby]\$10\$/);

    const ds = await api().get('/api/auth/users').set(auth(tokenAdmin));
    assert.equal(ds.status, 200);
    assert.ok(ds.body.length >= 5);
    assert.ok(ds.body.every((u) => !('matKhau' in u)), 'danh sách tài khoản lộ cột matKhau');
  });

  it('US-AD-01 AC2 · trùng email (kể cả khác chữ hoa) → 400 "Email đã tồn tại"', async () => {
    const res = await api().post('/api/auth/register').set(auth(tokenAdmin))
      .send({ hoTen: 'Trùng', email: 'QC2@Demo.Local', matKhau: 'MatKhau@1', vaiTro: 'QA_QC' });
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Email đã tồn tại');
  });

  it('US-AD-01 AC3 · email sai / họ tên trống / mật khẩu < 6 ký tự / vai trò lạ → 400, không tạo', async () => {
    const [{ truoc }] = await chon('SELECT COUNT(*) AS truoc FROM dbo.NguoiDung');
    const sai = [
      { hoTen: 'A', email: 'sai-dinh-dang', matKhau: 'MatKhau@1', vaiTro: 'QA_QC' },
      { hoTen: '  ', email: 'a1@demo.local', matKhau: 'MatKhau@1', vaiTro: 'QA_QC' },
      { hoTen: 'A', email: 'a2@demo.local', matKhau: '123', vaiTro: 'QA_QC' },
      { hoTen: 'A', email: 'a3@demo.local', matKhau: 'MatKhau@1', vaiTro: 'GIAM_DOC' },
    ];
    for (const than of sai) {
      const res = await api().post('/api/auth/register').set(auth(tokenAdmin)).send(than);
      assert.equal(res.status, 400, JSON.stringify(than));
      assert.match(res.body.message, /^Dữ liệu không hợp lệ: /);
    }
    const [{ sau }] = await chon('SELECT COUNT(*) AS sau FROM dbo.NguoiDung');
    assert.equal(sau, truoc);
  });

  it('US-AD-01 AC4 · Thủ kho gọi tạo tài khoản → 403 "Chỉ Admin…"', async () => {
    const token = await dangNhap(TK.THU_KHO);
    const res = await api().post('/api/auth/register').set(auth(token))
      .send({ hoTen: 'Lén tạo', email: 'len@demo.local', matKhau: 'MatKhau@1', vaiTro: 'ADMIN' });
    assert.equal(res.status, 403);
    assert.equal(res.body.message, 'Chỉ Admin mới có quyền thực hiện hành động này');
  });

  it('US-AD-01 AC5 · tạo tài khoản Tổ trưởng gắn Tổ Composite → đăng nhập trả kèm tổ; tổ có tổ trưởng không xoá được', async () => {
    const [{ toComp }] = await chon("SELECT Id AS toComp FROM dbo.ToSanXuat WHERE maTo = 'TO-COMP'");
    const res = await api().post('/api/auth/register').set(auth(tokenAdmin)).send({
      hoTen: 'Tổ trưởng Composite', email: 'tt.comp@demo.local', matKhau: MAT_KHAU_DEMO, vaiTro: 'TO_TRUONG', toSanXuatId: toComp,
    });
    assert.equal(res.status, 201, res.body.message);
    assert.deepEqual([res.body.vaiTro, res.body.toSanXuatId, res.body.toSanXuat.tenTo], ['TO_TRUONG', toComp, 'Tổ Composite']);
    const dn = await api().post('/api/auth/login').send({ email: 'tt.comp@demo.local', matKhau: MAT_KHAU_DEMO });
    assert.deepEqual([dn.body.vaiTro, dn.body.toSanXuat?.tenTo], ['TO_TRUONG', 'Tổ Composite']);
    const ds = (await api().get('/api/auth/users').set(auth(tokenAdmin))).body;
    assert.equal(ds.find((u) => u.email === 'tt.comp@demo.local').toSanXuat.tenTo, 'Tổ Composite');

    // Tổ chỉ có một tài khoản tổ trưởng trỏ tới → xoá tổ bị chặn, báo rõ lý do
    const to = (await api().post('/api/tosanxuat').set(auth(tokenAdmin)).send({ maTo: 'TO-AD01', tenTo: 'Tổ thử AD01' })).body;
    const tt = await api().post('/api/auth/register').set(auth(tokenAdmin)).send({
      hoTen: 'Tổ trưởng AD01', email: 'tt.ad01@demo.local', matKhau: MAT_KHAU_DEMO, vaiTro: 'TO_TRUONG', toSanXuatId: to.id,
    });
    assert.equal(tt.status, 201, tt.body.message);
    const xoa = await api().delete(`/api/tosanxuat/${to.id}`).set(auth(tokenAdmin));
    assert.equal(xoa.body.message, 'Tổ sản xuất "Tổ thử AD01" đang được sử dụng (1 tài khoản tổ trưởng), hãy chuyển sang Ngừng sử dụng');
  });

  it('US-AD-01 AC6 · Tổ trưởng không chọn tổ → 400; vai trò khác gửi kèm tổ → không gắn; đổi khỏi Tổ trưởng → tự bỏ tổ', async () => {
    const [{ toMay }] = await chon("SELECT Id AS toMay FROM dbo.ToSanXuat WHERE maTo = 'TO-MAY'");
    const thieu = await api().post('/api/auth/register').set(auth(tokenAdmin))
      .send({ hoTen: 'Thiếu tổ', email: 'tt.thieu@demo.local', matKhau: MAT_KHAU_DEMO, vaiTro: 'TO_TRUONG' });
    assert.deepEqual([thieu.status, thieu.body.message], [400, 'Tài khoản tổ trưởng phải chọn tổ sản xuất']);
    assert.equal((await chon("SELECT COUNT(*) AS n FROM dbo.NguoiDung WHERE email = 'tt.thieu@demo.local'"))[0].n, 0);

    const thuKho = await api().post('/api/auth/register').set(auth(tokenAdmin))
      .send({ hoTen: 'Thủ kho gửi tổ', email: 'tk.to@demo.local', matKhau: MAT_KHAU_DEMO, vaiTro: 'THU_KHO', toSanXuatId: toMay });
    assert.deepEqual([thuKho.status, thuKho.body.toSanXuatId], [201, null]);

    const nd = await taoTaiKhoan('doiVaiTro', 'QA_QC');
    const len = await api().put(`/api/auth/users/${nd.id}`).set(auth(tokenAdmin)).send({ vaiTro: 'TO_TRUONG' });
    assert.deepEqual([len.status, len.body.message], [400, 'Tài khoản tổ trưởng phải chọn tổ sản xuất']);
    const lenDu = await api().put(`/api/auth/users/${nd.id}`).set(auth(tokenAdmin)).send({ vaiTro: 'TO_TRUONG', toSanXuatId: toMay });
    assert.deepEqual([lenDu.status, lenDu.body.toSanXuat?.tenTo], [200, 'Tổ May bọc'], lenDu.body.message);
    const doiTen = await api().put(`/api/auth/users/${nd.id}`).set(auth(tokenAdmin)).send({ hoTen: 'Vẫn tổ trưởng' });
    assert.equal(doiTen.body.toSanXuatId, toMay, 'sửa phần khác → giữ tổ');
    const xuong = await api().put(`/api/auth/users/${nd.id}`).set(auth(tokenAdmin)).send({ vaiTro: 'QA_QC' });
    assert.deepEqual([xuong.status, xuong.body.vaiTro, xuong.body.toSanXuatId], [200, 'QA_QC', null]);
  });

  it('US-AD-01 · mã nhân viên của người đã xoá KHÔNG bị cấp lại cho người mới 🔧', async () => {
    const a = await taoTaiKhoan('xoa1');
    await api().delete(`/api/auth/users/${a.id}`).set(auth(tokenAdmin)).expect(200);
    const b = await taoTaiKhoan('xoa2');
    assert.notEqual(b.maNhanVien, a.maNhanVien);
  });
});

describe('F1.4 · Sửa tài khoản (API mới 🔧)', () => {
  it('đổi vai trò + họ tên; đặt lại mật khẩu → đăng nhập bằng mật khẩu mới', async () => {
    const nd = await taoTaiKhoan('sua', 'THU_KHO');
    const res = await api().put(`/api/auth/users/${nd.id}`).set(auth(tokenAdmin))
      .send({ hoTen: 'Đã đổi tên', vaiTro: 'QUAN_DOC', matKhau: 'DatLai@123' });
    assert.equal(res.status, 200);
    assert.equal(res.body.vaiTro, 'QUAN_DOC');
    assert.equal(res.body.hoTen, 'Đã đổi tên');
    assert.equal(res.body.matKhau, undefined);
    const dn = await api().post('/api/auth/login').send({ email: nd.email, matKhau: 'DatLai@123' });
    assert.equal(dn.body.vaiTro, 'QUAN_DOC');
  });

  it('để trống mật khẩu = giữ mật khẩu cũ', async () => {
    const nd = await taoTaiKhoan('giuMK');
    await api().put(`/api/auth/users/${nd.id}`).set(auth(tokenAdmin)).send({ hoTen: 'Chỉ đổi tên', matKhau: '' }).expect(200);
    await dangNhap(nd.email);
  });

  it('Quản trị tự hạ vai trò của chính mình → 400', async () => {
    const res = await api().put(`/api/auth/users/${idAdmin}`).set(auth(tokenAdmin)).send({ vaiTro: 'THU_KHO' });
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Bạn không thể tự hạ vai trò của chính mình');
  });

  it('đổi sang email của người khác → 400; id không có → 404; id không phải số → 400', async () => {
    const nd = await taoTaiKhoan('emailTrung');
    const trung = await api().put(`/api/auth/users/${nd.id}`).set(auth(tokenAdmin)).send({ email: TK.THU_KHO });
    assert.equal(trung.status, 400);
    assert.equal(trung.body.message, 'Email đã tồn tại');
    const khongCo = await api().put('/api/auth/users/999999').set(auth(tokenAdmin)).send({ hoTen: 'X' });
    assert.equal(khongCo.status, 404);
    assert.equal(khongCo.body.message, 'Không tìm thấy người dùng');
    const sai = await api().put('/api/auth/users/abc').set(auth(tokenAdmin)).send({ hoTen: 'X' });
    assert.equal(sai.status, 400);
  });
});

describe('US-AD-02 · Khoá / mở khoá / xoá tài khoản', () => {
  it('US-AD-02 AC1 · khoá → thông báo đúng; chứng từ người đó đã lập vẫn giữ tên người lập', async () => {
    const nd = await taoTaiKhoan('khoa');
    await chon(`INSERT dbo.KeHoachSanXuat (maKeHoach, toSanXuatId, nguoiLap) VALUES ('KHSX-T-AD02', (SELECT Id FROM dbo.ToSanXuat WHERE maTo = 'TO-MAY'), :id);
                SELECT 1 AS ok`, { id: nd.id });
    const res = await api().put(`/api/auth/users/${nd.id}/status`).set(auth(tokenAdmin));
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { message: 'Đã Khóa tài khoản thành công', trangThai: 'TamKhoa' });
    const [kh] = await chon(`SELECT nd.hoTen FROM dbo.KeHoachSanXuat kh JOIN dbo.NguoiDung nd ON nd.Id = kh.nguoiLap
                             WHERE kh.maKeHoach = 'KHSX-T-AD02'`);
    assert.equal(kh.hoTen, nd.hoTen);
  });

  it('US-AD-02 AC2 · mở khoá → đăng nhập lại bình thường', async () => {
    const nd = await taoTaiKhoan('moKhoa');
    await api().put(`/api/auth/users/${nd.id}/status`).set(auth(tokenAdmin)).expect(200);
    const res = await api().put(`/api/auth/users/${nd.id}/status`).set(auth(tokenAdmin));
    assert.deepEqual(res.body, { message: 'Đã Mở khóa tài khoản thành công', trangThai: 'HoatDong' });
    await dangNhap(nd.email);
  });

  it('US-AD-02 AC3 · Quản trị tự khoá chính mình → 400', async () => {
    const res = await api().put(`/api/auth/users/${idAdmin}/status`).set(auth(tokenAdmin));
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Bạn không thể tự khóa tài khoản của chính mình');
  });

  it('F1.5 · xoá: tài khoản đã có chứng từ → 400 gợi ý khoá; tự xoá mình → 400; chưa có chứng từ → xoá được', async () => {
    const coChungTu = await taoTaiKhoan('coCT');
    await chon(`INSERT dbo.KeHoachSanXuat (maKeHoach, toSanXuatId, nguoiLap) VALUES ('KHSX-T-XOA', (SELECT Id FROM dbo.ToSanXuat WHERE maTo = 'TO-MAY'), :id);
                SELECT 1 AS ok`, { id: coChungTu.id });
    const biChan = await api().delete(`/api/auth/users/${coChungTu.id}`).set(auth(tokenAdmin));
    assert.equal(biChan.status, 400);
    assert.equal(biChan.body.message, 'Tài khoản đã có chứng từ — hãy khoá thay vì xoá');

    const tuXoa = await api().delete(`/api/auth/users/${idAdmin}`).set(auth(tokenAdmin));
    assert.equal(tuXoa.body.message, 'Không thể tự xóa tài khoản của chính mình');

    const sach = await taoTaiKhoan('khongCT');
    const xoa = await api().delete(`/api/auth/users/${sach.id}`).set(auth(tokenAdmin));
    assert.equal(xoa.status, 200);
    assert.equal(xoa.body.message, 'Đã xóa tài khoản vĩnh viễn');
  });
});

describe('Phân quyền MOD-1 — gọi thẳng API bằng vai trò sai (chỉ số K7)', () => {
  const ROUTE_QUAN_TRI = [
    ['post', '/api/auth/register'], ['get', '/api/auth/users'], ['put', '/api/auth/users/1'],
    ['put', '/api/auth/users/1/status'], ['delete', '/api/auth/users/1'],
  ];

  it('3 vai trò không phải Quản trị → 403 ở mọi route quản lý tài khoản', async () => {
    for (const email of [TK.THU_KHO, TK.QUAN_DOC, TK.QA_QC]) {
      const token = await dangNhap(email);
      for (const [pt, url] of ROUTE_QUAN_TRI) {
        const res = await api()[pt](url).set(auth(token)).send({ hoTen: 'X' });
        assert.equal(res.status, 403, `${email} ${pt.toUpperCase()} ${url} → ${res.status}`);
      }
    }
  });

  it('chưa đăng nhập → 401 ở mọi route trừ /login', async () => {
    for (const [pt, url] of [...ROUTE_QUAN_TRI, ['put', '/api/auth/profile'], ['put', '/api/auth/doi-mat-khau']]) {
      const res = await api()[pt](url).send({});
      assert.equal(res.status, 401, `${pt.toUpperCase()} ${url} → ${res.status}`);
    }
  });
});
