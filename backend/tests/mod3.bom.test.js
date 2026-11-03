// MOD-3 · Định mức BOM — US-QD-01 (SRS Bước 3), chức năng F3.1.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { api, auth, dangNhap, TK, VAN_PHONG } from './helpers/api.js';

after(() => sequelize.close());

const chon = (sql, replacements) => sequelize.query(sql, { type: QueryTypes.SELECT, replacements });
const tk = {};
const soBOM = async (thanhPhamId) => (await chon(
  'SELECT COUNT(*) AS n FROM dbo.DinhMucBOM WHERE thanhPhamId = :tp', { tp: thanhPhamId }))[0].n;

async function taoHang(ma, loaiHangHoa = 'VAT_TU', donViTinh = 'Cái') {
  const res = await api().post('/api/hanghoa').set(auth(tk.ADMIN))
    .send({ maHangHoa: ma, tenHangHoa: `Hàng thử ${ma}`, loaiHangHoa, donViTinh });
  assert.equal(res.status, 201, res.body.message);
  return res.body.id;
}
const luuBOM = (thanhPhamId, danhSachVatTu, token = tk.QUAN_DOC) =>
  api().post('/api/bom').set(auth(token)).send({ thanhPhamId, danhSachVatTu });
const tomTat = (bom) => bom.danhSachVatTu.map((d) => [d.vatTu.maHangHoa, d.soLuong, d.haoHut_PhanTram]);

before(async () => {
  for (const [vaiTro, email] of Object.entries(TK)) tk[vaiTro] = await dangNhap(email);
});

describe('US-QD-01 · Khai báo định mức vật tư (BOM) đa cấp', () => {
  let lungGhe, vai, vit, bomId;
  before(async () => {
    lungGhe = await taoHang('TP-QD01-A', 'THANH_PHAM');
    vai = await taoHang('VT-QD01-VAI', 'VAT_TU', 'Met');
    vit = await taoHang('VT-QD01-VIT');
  });

  it('US-QD-01 AC1 · sản phẩm chưa có BOM, lưu 2 dòng → tạo BOM Đang sử dụng (201)', async () => {
    const res = await luuBOM(lungGhe, [{ vatTuId: vai, soLuong: 1.17, haoHut_PhanTram: 3 }, { vatTuId: vit, soLuong: 7 }]);
    assert.equal(res.status, 201, res.body.message);
    assert.equal(res.body.trangThai, 'DANG_SU_DUNG');
    assert.equal(res.body.thanhPham.maHangHoa, 'TP-QD01-A');
    assert.deepEqual(tomTat(res.body), [['VT-QD01-VAI', 1.17, 3], ['VT-QD01-VIT', 7, 0]]);
    bomId = res.body.id;

    const xem = await api().get(`/api/bom/${bomId}`).set(auth(tk.QA_QC));
    assert.equal(xem.status, 200);
    assert.deepEqual(tomTat(xem.body), tomTat(res.body));
  });

  it('US-QD-01 AC2 · lưu lại → THAY THẾ BOM cũ (200, cùng id), không sinh BOM thứ hai', async () => {
    const res = await luuBOM(lungGhe, [{ vatTuId: vit, soLuong: 8 }]);
    assert.equal(res.status, 200, res.body.message);
    assert.equal(res.body.id, bomId);
    assert.deepEqual(tomTat(res.body), [['VT-QD01-VIT', 8, 0]]);
    assert.equal(await soBOM(lungGhe), 1);
    const [{ n }] = await chon('SELECT COUNT(*) AS n FROM dbo.DinhMucBOM_ChiTiet WHERE bomId = :b', { b: bomId });
    assert.equal(n, 1, 'dòng cũ phải bị xoá, không để lại dòng mồ côi');
  });

  it('một vật tư nhập 2 dòng: cùng hao hụt → cộng dồn; khác hao hụt → 400 yêu cầu tự gộp', async () => {
    const gop = await luuBOM(lungGhe, [{ vatTuId: vit, soLuong: 3 }, { vatTuId: vai, soLuong: 1 }, { vatTuId: vit, soLuong: 4 }]);
    assert.equal(gop.status, 200, gop.body.message);
    assert.deepEqual(tomTat(gop.body), [['VT-QD01-VIT', 7, 0], ['VT-QD01-VAI', 1, 0]]);

    const lech = await luuBOM(lungGhe, [{ vatTuId: vai, soLuong: 1, haoHut_PhanTram: 2 }, { vatTuId: vai, soLuong: 1, haoHut_PhanTram: 5 }]);
    assert.equal(lech.status, 400);
    assert.match(lech.body.message, /\[VT-QD01-VAI\].*2 dòng với hao hụt khác nhau \(2% và 5%\)/);
  });

  it('US-QD-01 AC3 · chọn Vật tư (hoặc mã không tồn tại) làm sản phẩm → 400 đúng câu, không lưu', async () => {
    for (const sanPham of [vai, 999999]) {
      const res = await luuBOM(sanPham, [{ vatTuId: vit, soLuong: 1 }]);
      assert.equal(res.status, 400);
      assert.equal(res.body.message, 'Sản phẩm không hợp lệ (phải là Thành phẩm hoặc Bán thành phẩm)');
    }
    assert.equal(await soBOM(vai), 0);
  });

  it('US-QD-01 AC4 · số lượng ≤ 0, hao hụt < 0 / > 100, không có dòng → 400 lỗi dữ liệu', async () => {
    const tp = await taoHang('TP-QD01-AC4', 'THANH_PHAM');
    const ca = [
      [[{ vatTuId: vit, soLuong: 0 }], /Số lượng định mức phải lớn hơn 0/],
      [[{ vatTuId: vit, soLuong: -2 }], /Số lượng định mức phải lớn hơn 0/],
      [[{ vatTuId: vit, soLuong: 1, haoHut_PhanTram: -1 }], /Hao hụt phải từ 0 đến 100%/],
      [[{ vatTuId: vit, soLuong: 1, haoHut_PhanTram: 101 }], /Hao hụt phải từ 0 đến 100%/],
      [[], /Định mức phải có ít nhất một dòng vật tư/],
    ];
    for (const [dong, cau] of ca) {
      const res = await luuBOM(tp, dong);
      assert.equal(res.status, 400, JSON.stringify(dong));
      assert.match(res.body.message, /^Dữ liệu không hợp lệ/);
      assert.match(res.body.message, cau);
    }
    assert.equal(await soBOM(tp), 0);
  });

  it('US-QD-01 AC5 🔧 · A chứa B, khai BOM của B chứa A (hoặc chứa chính B) → từ chối, chỉ rõ đường vòng', async () => {
    const a = await taoHang('TP-QD01-VA', 'THANH_PHAM');
    const b = await taoHang('BTP-QD01-VB', 'BAN_THANH_PHAM');
    const c = await taoHang('BTP-QD01-VC', 'BAN_THANH_PHAM');
    assert.equal((await luuBOM(a, [{ vatTuId: b, soLuong: 1 }, { vatTuId: vai, soLuong: 0.5 }])).status, 201);

    const vongHaiCap = await luuBOM(b, [{ vatTuId: vit, soLuong: 2 }, { vatTuId: a, soLuong: 1 }]);
    assert.equal(vongHaiCap.status, 400);
    assert.equal(vongHaiCap.body.message, 'Định mức tạo vòng lặp: BTP-QD01-VB → TP-QD01-VA → BTP-QD01-VB');

    const tuChua = await luuBOM(b, [{ vatTuId: b, soLuong: 1 }]);
    assert.equal(tuChua.status, 400);
    assert.equal(tuChua.body.message, 'Định mức tạo vòng lặp: BTP-QD01-VB → BTP-QD01-VB');
    assert.equal(await soBOM(b), 0, 'bị từ chối thì không lưu gì');

    // Vòng ba cấp: A → B, B → C, rồi C → A
    assert.equal((await luuBOM(b, [{ vatTuId: c, soLuong: 1 }])).status, 201);
    const vongBaCap = await luuBOM(c, [{ vatTuId: a, soLuong: 1 }]);
    assert.equal(vongBaCap.status, 400);
    assert.equal(vongBaCap.body.message, 'Định mức tạo vòng lặp: BTP-QD01-VC → TP-QD01-VA → BTP-QD01-VB → BTP-QD01-VC');

    // Dùng chung vật tư ở nhiều nhánh KHÔNG phải vòng lặp
    assert.equal((await luuBOM(c, [{ vatTuId: vai, soLuong: 1 }, { vatTuId: vit, soLuong: 1 }])).status, 201);
  });
});

describe('F3.1 · Phân quyền và xoá BOM', () => {
  let tp, vt, bomId;
  before(async () => {
    tp = await taoHang('TP-QD01-PQ', 'THANH_PHAM');
    vt = await taoHang('VT-QD01-PQ');
    const res = await luuBOM(tp, [{ vatTuId: vt, soLuong: 2 }], tk.ADMIN);
    assert.equal(res.status, 201, res.body.message);
    bomId = res.body.id;
  });

  it('QA/QC, Thủ kho không lưu được BOM (403); 4 vai trò văn phòng xem được, tổ trưởng không (403)', async () => {
    for (const vaiTro of ['QA_QC', 'THU_KHO']) {
      assert.equal((await luuBOM(tp, [{ vatTuId: vt, soLuong: 9 }], tk[vaiTro])).status, 403, vaiTro);
    }
    assert.equal((await api().get('/api/bom').set(auth(tk.TO_TRUONG))).status, 403);
    for (const vaiTro of VAN_PHONG) {
      const res = await api().get('/api/bom').set(auth(tk[vaiTro]));
      assert.equal(res.status, 200, vaiTro);
      assert.ok(res.body.some((b) => b.id === bomId));
    }
    assert.equal((await api().get('/api/bom')).status, 401);
  });

  it('chỉ Quản trị xoá được; xoá xong dòng chi tiết đi theo, xem lại → 404', async () => {
    assert.equal((await api().delete(`/api/bom/${bomId}`).set(auth(tk.QUAN_DOC))).status, 403);
    const res = await api().delete(`/api/bom/${bomId}`).set(auth(tk.ADMIN));
    assert.equal(res.status, 200);
    assert.equal(res.body.message, 'Đã xoá Định mức BOM');
    const [{ n }] = await chon('SELECT COUNT(*) AS n FROM dbo.DinhMucBOM_ChiTiet WHERE bomId = :b', { b: bomId });
    assert.equal(n, 0);
    const xem = await api().get(`/api/bom/${bomId}`).set(auth(tk.ADMIN));
    assert.equal(xem.status, 404);
    assert.equal(xem.body.message, 'Không tìm thấy Định mức BOM');
  });
});
