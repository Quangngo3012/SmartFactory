// MOD-2 phần B · Kho, tổ sản xuất, đối tác, cấu hình công ty, thông tin hệ thống — US-AD-05 (SRS Bước 3), F2.3–F2.5.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { anhXaLoi } from '../middleware/errorMiddleware.js';
import { api, auth, dangNhap, TK } from './helpers/api.js';

after(() => sequelize.close());

const chon = (sql, replacements) => sequelize.query(sql, { type: QueryTypes.SELECT, replacements });
const tk = {};

before(async () => {
  for (const [vaiTro, email] of Object.entries(TK)) tk[vaiTro] = await dangNhap(email);
});

describe('US-AD-05 · Kho, tổ sản xuất, đối tác', () => {
  it('US-AD-05 AC1 · thêm kho → mã tự viết HOA, đang dùng, xuất hiện ngay trong danh sách cho ô chọn của phiếu', async () => {
    const res = await api().post('/api/kho').set(auth(tk.ADMIN)).send({ maKho: 'kho-tp', tenKho: 'Kho Thành Phẩm' });
    assert.equal(res.status, 201);
    assert.equal(res.body.maKho, 'KHO-TP');
    assert.equal(res.body.trangThai, true);
    const ds = await api().get('/api/kho').set(auth(tk.QUAN_DOC)); // người lập phiếu đề nghị đọc danh sách kho
    assert.ok(ds.body.some((k) => k.maKho === 'KHO-TP' && k.tenKho === 'Kho Thành Phẩm'));
  });

  it('US-AD-05 AC3 · trùng mã kho / mã tổ / mã đối tác → câu báo đúng loại', async () => {
    const ca = [
      ['/api/kho', { maKho: 'kho-da', tenKho: 'X' }, 'Mã kho đã tồn tại'],
      ['/api/tosanxuat', { maTo: 'to-may', tenTo: 'X' }, 'Mã tổ đã tồn tại'],
      ['/api/doitac', { maDoiTac: 'NCC-DEMO', tenDoiTac: 'X', loaiDoiTac: 'NCC' }, 'Mã đối tác đã tồn tại'],
    ];
    for (const [url, than, cau] of ca) {
      const res = await api().post(url).set(auth(tk.ADMIN)).send(than);
      assert.equal(res.status, 400, url);
      assert.equal(res.body.message, cau);
    }
  });

  it('US-AD-05 AC4 · kho đã có phiếu dùng tới → không xoá, gợi ý Ngừng sử dụng; ngừng rồi thì phiếu mới không chọn được (S4)', async () => {
    const [{ id, toMay, hang }] = await chon(`SELECT (SELECT Id FROM dbo.Kho WHERE maKho = 'KHO-DA') AS id,
      (SELECT Id FROM dbo.ToSanXuat WHERE maTo = 'TO-MAY') AS toMay, (SELECT Id FROM dbo.HangHoa WHERE maHangHoa = 'GT01-10004') AS hang`);
    await chon(`INSERT dbo.PhieuDeNghi (maPhieu, loaiPhieu, nguoiTao, khoXuatId, toSanXuatId) VALUES ('PDNX-T-KHO', 'XUAT_NVL', 1, :id, :toMay);
                SELECT 1 AS ok`, { id, toMay });
    const xoa = await api().delete(`/api/kho/${id}`).set(auth(tk.ADMIN));
    assert.equal(xoa.status, 400);
    assert.match(xoa.body.message, /^Kho "Kho Dĩ An Bình Dương" đang được sử dụng \(1 phiếu đề nghị\), hãy chuyển sang Ngừng sử dụng$/);

    const ngung = await api().put(`/api/kho/${id}`).set(auth(tk.ADMIN)).send({ trangThai: false });
    assert.equal(ngung.status, 200);
    assert.equal(ngung.body.trangThai, false);
    try {
      const moi = await api().post('/api/phieudenghi').set(auth(tk.QUAN_DOC)).send({
        loaiPhieu: 'XUAT_NVL', toSanXuatId: toMay, khoXuatId: id, danhSachHang: [{ hangHoaId: hang, slCan: 1 }],
      });
      assert.deepEqual([moi.status, moi.body.message], [400, 'Kho "Kho Dĩ An Bình Dương" đã ngừng sử dụng']);
    } finally { // các file kiểm thử sau còn lập phiếu vào kho mẫu này
      assert.equal((await api().put(`/api/kho/${id}`).set(auth(tk.ADMIN)).send({ trangThai: true })).status, 200);
    }
  });

  it('S4 · tổ ngừng sử dụng: không gắn MỚI được; mặt hàng đang gắn vẫn sửa được phần khác; tổ không có → 400', async () => {
    const to = (await api().post('/api/tosanxuat').set(auth(tk.ADMIN)).send({ maTo: 'TO-S4', tenTo: 'Tổ thử S4' })).body;
    const tao = (ma) => api().post('/api/hanghoa').set(auth(tk.ADMIN))
      .send({ maHangHoa: ma, tenHangHoa: `Hàng ${ma}`, loaiHangHoa: 'THANH_PHAM', donViTinh: 'Cái', toSanXuatId: to.id });
    const hh = await tao('HH-S4-1');
    assert.equal(hh.status, 201, hh.body.message);
    assert.deepEqual([hh.body.toSanXuatId, hh.body.toSanXuat.tenTo], [to.id, 'Tổ thử S4']);

    assert.equal((await api().put(`/api/tosanxuat/${to.id}`).set(auth(tk.ADMIN)).send({ trangThai: false })).status, 200);
    const moi = await tao('HH-S4-2');
    assert.deepEqual([moi.status, moi.body.message], [400, 'Tổ "Tổ thử S4" đã ngừng sử dụng']);
    const suaHang = await api().put(`/api/hanghoa/${hh.body.id}`).set(auth(tk.ADMIN))
      .send({ tenHangHoa: 'Hàng S4 đổi tên', toSanXuatId: to.id });
    assert.equal(suaHang.status, 200, suaHang.body.message);
    const khongCo = await api().put(`/api/hanghoa/${hh.body.id}`).set(auth(tk.ADMIN)).send({ toSanXuatId: 999999 });
    assert.deepEqual([khongCo.status, khongCo.body.message], [400, 'Không tìm thấy tổ sản xuất']);

    const xoa = await api().delete(`/api/tosanxuat/${to.id}`).set(auth(tk.ADMIN));
    assert.equal(xoa.body.message, 'Tổ sản xuất "Tổ thử S4" đang được sử dụng (1 mặt hàng), hãy chuyển sang Ngừng sử dụng');
    const boTo = await api().put(`/api/hanghoa/${hh.body.id}`).set(auth(tk.ADMIN)).send({ toSanXuatId: null });
    assert.deepEqual([boTo.status, boTo.body.toSanXuatId], [200, null]);
    assert.equal((await api().delete(`/api/tosanxuat/${to.id}`).set(auth(tk.ADMIN))).status, 200, 'hết chỗ dùng → xoá được');
  });

  it('US-AD-05 AC4 · tổ đang gắn với mặt hàng, đối tác đang có phiếu nhập → không xoá được, nêu rõ dùng ở đâu', async () => {
    const [to] = await chon("SELECT Id AS id FROM dbo.ToSanXuat WHERE maTo = 'TO-MAY'");
    const xoaTo = await api().delete(`/api/tosanxuat/${to.id}`).set(auth(tk.ADMIN));
    assert.equal(xoaTo.status, 400);
    assert.match(xoaTo.body.message, /^Tổ sản xuất "Tổ May bọc" đang được sử dụng \(.*\d+ kế hoạch sản xuất.*\d+ mặt hàng.*\), hãy chuyển sang Ngừng sử dụng$/);

    const [dt] = await chon("SELECT Id AS id FROM dbo.DoiTac WHERE maDoiTac = 'NCC-DEMO'");
    const xoaDt = await api().delete(`/api/doitac/${dt.id}`).set(auth(tk.ADMIN));
    assert.equal(xoaDt.status, 400);
    assert.match(xoaDt.body.message, /Đối tác ".+" đang được sử dụng \(1 phiếu nhập \/ xuất\)/);
  });

  it('US-AD-05 AC4 · chưa ai dùng → xoá được (kho, tổ, đối tác)', async () => {
    const ca = [
      ['/api/kho', { maKho: 'KHO-XOA', tenKho: 'Kho tạm' }, 'Đã xóa kho'],
      ['/api/tosanxuat', { maTo: 'TO-XOA', tenTo: 'Tổ tạm' }, 'Đã xóa tổ sản xuất'],
      ['/api/doitac', { maDoiTac: 'DT-XOA', tenDoiTac: 'Đối tác tạm', loaiDoiTac: 'KHACH_LE' }, 'Đã xóa đối tác'],
    ];
    for (const [url, than, cau] of ca) {
      const tao = await api().post(url).set(auth(tk.ADMIN)).send(than);
      assert.equal(tao.status, 201, tao.body.message);
      const xoa = await api().delete(`${url}/${tao.body.id}`).set(auth(tk.ADMIN));
      assert.deepEqual([xoa.status, xoa.body.message], [200, cau]);
    }
  });

  it('đổi tên tổ đang được dùng → mọi nơi trỏ khoá ngoại hiện tên mới ngay (S4); mã đổi sang mã đã có → 400', async () => {
    const [to] = await chon("SELECT Id AS id FROM dbo.ToSanXuat WHERE maTo = 'TO-COMP'");
    const res = await api().put(`/api/tosanxuat/${to.id}`).set(auth(tk.ADMIN)).send({ tenTo: 'Tổ Composite 1' });
    assert.equal(res.status, 200);
    assert.equal(res.body.tenTo, 'Tổ Composite 1');
    try {
      const hang = await api().get(`/api/hanghoa?toSanXuatId=${to.id}`).set(auth(tk.QUAN_DOC));
      assert.ok(hang.body.length >= 2, 'mẫu có 2 phôi thuộc Tổ Composite');
      assert.ok(hang.body.every((h) => h.toSanXuat.tenTo === 'Tổ Composite 1'));
      const trung = await api().put(`/api/tosanxuat/${to.id}`).set(auth(tk.ADMIN)).send({ maTo: 'TO-MAY' });
      assert.equal(trung.body.message, 'Mã tổ đã tồn tại');
    } finally { // trả lại tên mẫu cho các file kiểm thử sau
      await api().put(`/api/tosanxuat/${to.id}`).set(auth(tk.ADMIN)).send({ tenTo: 'Tổ Composite' });
    }
  });

  it('dữ liệu sai: tên trống / loại đối tác lạ / email sai / trạng thái không phải đúng-sai → 400; id không có → 404', async () => {
    const sai = [
      ['post', '/api/kho', { maKho: 'K1', tenKho: '  ' }, /Tên kho không được để trống/],
      ['post', '/api/doitac', { maDoiTac: 'D1', tenDoiTac: 'A', loaiDoiTac: 'BAN_BE' }, /Loại đối tác/],
      ['post', '/api/doitac', { maDoiTac: 'D2', tenDoiTac: 'A', loaiDoiTac: 'NCC', email: 'abc' }, /Email không đúng định dạng/],
      ['put', '/api/kho/1', { trangThai: 'abc' }, /Trạng thái phải là đúng \/ sai/],
    ];
    for (const [pt, url, than, mau] of sai) {
      const res = await api()[pt](url).set(auth(tk.ADMIN)).send(than);
      assert.equal(res.status, 400, url);
      assert.match(res.body.message, mau);
    }
    assert.equal((await api().put('/api/tosanxuat/999999').set(auth(tk.ADMIN)).send({ tenTo: 'X' })).status, 404);
  });
});

describe('US-AD-05 · Cấu hình công ty (F2.4)', () => {
  it('US-AD-05 AC2 · sửa địa chỉ → mọi vai trò đọc được ngay (đầu phiếu in), ghi người sửa', async () => {
    const res = await api().put('/api/cauhinh').set(auth(tk.ADMIN)).send({ diaChi: 'Số 9, KCN Tân Đông Hiệp, Dĩ An, Bình Dương' });
    assert.equal(res.status, 200);
    const doc = await api().get('/api/cauhinh').set(auth(tk.THU_KHO));
    assert.equal(doc.status, 200);
    assert.equal(doc.body.diaChi, 'Số 9, KCN Tân Đông Hiệp, Dĩ An, Bình Dương');
    const [dong] = await chon('SELECT nguoiCapNhat FROM dbo.CauHinhHeThong WHERE Id = 1');
    assert.equal(dong.nguoiCapNhat, 1); // admin@demo.local
  });

  it('chưa có dòng cấu hình (CSDL mới) → tự tạo với giá trị mặc định; CSDL chặn dòng thứ hai', async () => {
    await chon('DELETE dbo.CauHinhHeThong; SELECT 1 AS ok');
    const res = await api().get('/api/cauhinh').set(auth(tk.QA_QC));
    assert.equal(res.status, 200);
    assert.equal(res.body.id, 1);
    assert.equal(res.body.tenCongTy, 'CÔNG TY TNHH GIA THÁI');

    const t = await sequelize.transaction();
    try {
      await sequelize.query("INSERT dbo.CauHinhHeThong (Id, tenCongTy) VALUES (2, N'Công ty thứ hai')", { transaction: t });
      assert.fail('CSDL lẽ ra phải chặn dòng cấu hình thứ hai');
    } catch (err) {
      if (err instanceof assert.AssertionError) throw err;
      assert.equal(anhXaLoi(err).status, 400); // CK_CauHinh_singleton
    } finally {
      await t.rollback();
    }
  });

  it('logo: chỉ nhận http(s) hoặc ảnh base64; email sai → 400', async () => {
    const xau = await api().put('/api/cauhinh').set(auth(tk.ADMIN)).send({ logo: 'javascript:alert(1)' });
    assert.equal(xau.status, 400);
    assert.match(xau.body.message, /Logo phải là đường dẫn http\(s\) hoặc ảnh base64/);
    const tot = await api().put('/api/cauhinh').set(auth(tk.ADMIN)).send({ logo: 'data:image/png;base64,iVBORw0KGgo=' });
    assert.equal(tot.status, 200);
    assert.equal((await api().put('/api/cauhinh').set(auth(tk.ADMIN)).send({ email: 'khong-phai-email' })).status, 400);
  });
});

describe('F2.5 · Thông tin hệ thống', () => {
  it('Quản trị xem được phiên bản, CSDL, số liệu — KHÔNG lộ mật khẩu CSDL', async () => {
    const res = await api().get('/api/cauhinh/system-info').set(auth(tk.ADMIN));
    assert.equal(res.status, 200);
    assert.equal(res.body.csdl.ketNoi, true);
    assert.equal(res.body.csdl.ten, 'SmartFactory_Test');
    assert.match(res.body.csdl.phienBanSQLServer, /^15\./);
    assert.ok(res.body.soLieu.hangHoa > 0 && res.body.soLieu.nguoiDung >= 4);
    const json = JSON.stringify(res.body);
    assert.ok(!json.includes(process.env.DB_PASSWORD), 'thông tin hệ thống lộ mật khẩu CSDL');
    assert.ok(!json.includes(process.env.JWT_SECRET), 'thông tin hệ thống lộ JWT_SECRET');
  });
});

describe('Phân quyền MOD-2 danh mục — gọi thẳng API bằng vai trò sai (K7)', () => {
  it('mọi vai trò XEM được kho, tổ, đối tác, cấu hình', async () => {
    for (const vaiTro of ['THU_KHO', 'QUAN_DOC', 'QA_QC']) {
      for (const url of ['/api/kho', '/api/tosanxuat', '/api/doitac', '/api/cauhinh']) {
        assert.equal((await api().get(url).set(auth(tk[vaiTro]))).status, 200, `${vaiTro} GET ${url}`);
      }
    }
  });

  it('kho, tổ, cấu hình, thông tin hệ thống: chỉ Quản trị — 3 vai trò còn lại → 403', async () => {
    const ROUTE = [['post', '/api/kho'], ['put', '/api/kho/1'], ['delete', '/api/kho/1'],
      ['post', '/api/tosanxuat'], ['put', '/api/tosanxuat/1'], ['delete', '/api/tosanxuat/1'],
      ['put', '/api/cauhinh'], ['get', '/api/cauhinh/system-info']];
    for (const vaiTro of ['THU_KHO', 'QUAN_DOC', 'QA_QC']) {
      for (const [pt, url] of ROUTE) {
        const res = await api()[pt](url).set(auth(tk[vaiTro])).send({ maKho: 'X', tenKho: 'X', maTo: 'X', tenTo: 'X' });
        assert.equal(res.status, 403, `${vaiTro} ${pt.toUpperCase()} ${url} → ${res.status}`);
      }
    }
  });

  it('đối tác: Thủ kho thêm / sửa được nhưng không xoá; Quản đốc, QA/QC không ghi được', async () => {
    const tao = await api().post('/api/doitac').set(auth(tk.THU_KHO)).send({ maDoiTac: 'NCC-TK', tenDoiTac: 'NCC do thủ kho thêm', loaiDoiTac: 'NCC' });
    assert.equal(tao.status, 201);
    assert.equal((await api().put(`/api/doitac/${tao.body.id}`).set(auth(tk.THU_KHO)).send({ soDienThoai: '0909' })).status, 200);
    assert.equal((await api().delete(`/api/doitac/${tao.body.id}`).set(auth(tk.THU_KHO))).status, 403);
    for (const vaiTro of ['QUAN_DOC', 'QA_QC']) {
      for (const [pt, url] of [['post', '/api/doitac'], ['put', `/api/doitac/${tao.body.id}`], ['delete', `/api/doitac/${tao.body.id}`]]) {
        assert.equal((await api()[pt](url).set(auth(tk[vaiTro])).send({ tenDoiTac: 'X' })).status, 403, `${vaiTro} ${pt} ${url}`);
      }
    }
  });

  it('chưa đăng nhập → 401', async () => {
    for (const url of ['/api/kho', '/api/tosanxuat', '/api/doitac', '/api/cauhinh']) {
      assert.equal((await api().get(url)).status, 401, url);
    }
  });
});
