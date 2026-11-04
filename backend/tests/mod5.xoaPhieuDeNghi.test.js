// MOD-5 · Xoá phiếu đề nghị chờ duyệt — US-QD-06 AC7–AC9 (SRS Bước 3), chức năng F5.2 (DELETE /api/phieudenghi/:id).
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { api, auth } from './helpers/api.js';
import { tk, dm, dangNhapTatCa, taoHang, nhapTon } from './helpers/sanXuat.js';

after(() => sequelize.close());
before(dangNhapTatCa);

const chon = (sql, replacements) => sequelize.query(sql, { type: QueryTypes.SELECT, replacements });
const xuatNVL = (hangHoaId, slCan, token = tk.QUAN_DOC) => api().post('/api/phieudenghi').set(auth(token))
  .send({ loaiPhieu: 'XUAT_NVL', toSanXuatId: dm.toMay, khoXuatId: dm.kho, danhSachHang: [{ hangHoaId, slCan }] });
const xoa = (id, token = tk.QUAN_DOC) => api().delete(`/api/phieudenghi/${id}`).set(auth(token));
const conPhieu = async (id) => (await chon(`SELECT (SELECT COUNT(*) FROM dbo.PhieuDeNghi WHERE Id = :id) AS phieu,
  (SELECT COUNT(*) FROM dbo.PhieuDeNghi_ChiTiet WHERE phieuId = :id) AS dong`, { id }))[0];

describe('US-QD-06 · Xoá phiếu đề nghị chưa duyệt', () => {
  let vai;
  before(async () => {
    vai = await taoHang('VT-XOAPDN', 'VAT_TU', 'Met');
    await nhapTon(vai, 200);
  });

  it('US-QD-06 AC7 · người lập xoá phiếu Chờ duyệt → phiếu và dòng hàng mất hẳn, tồn kho không đổi, mã không cấp lại', async () => {
    const lap = await xuatNVL(vai, 30);
    assert.equal(lap.status, 201, lap.body.message);
    const [tonTruoc] = await chon('SELECT soLuong FROM dbo.TonKho WHERE hangHoaId = :id', { id: vai });

    const res = await xoa(lap.body.id);
    assert.equal(res.status, 200, res.body.message);
    assert.equal(res.body.message, `Đã xoá phiếu ${lap.body.maPhieu}`);
    assert.deepEqual(await conPhieu(lap.body.id), { phieu: 0, dong: 0 });
    assert.deepEqual((await chon('SELECT soLuong FROM dbo.TonKho WHERE hangHoaId = :id', { id: vai }))[0], tonTruoc);

    const moi = await xuatNVL(vai, 30);
    assert.equal(moi.status, 201, moi.body.message);
    assert.notEqual(moi.body.maPhieu, lap.body.maPhieu, 'mã phiếu đã xoá không cấp lại cho phiếu mới');
  });

  it('US-QD-06 AC8 · phiếu đã duyệt (hoặc đã từ chối) → đúng câu, phiếu vẫn còn', async () => {
    const lap = await xuatNVL(vai, 10);
    assert.equal((await api().put(`/api/phieudenghi/${lap.body.id}/duyet`).set(auth(tk.THU_KHO)).send({})).status, 200);
    const res = await xoa(lap.body.id);
    assert.equal(res.status, 400);
    assert.equal(res.body.message,
      `Phiếu ${lap.body.maPhieu} không còn chờ duyệt — phiếu đã duyệt / từ chối giữ lại làm chứng từ, không xoá được`);
    assert.equal((await conPhieu(lap.body.id)).phieu, 1);

    const tuChoi = await xuatNVL(vai, 10);
    assert.equal((await api().put(`/api/phieudenghi/${tuChoi.body.id}/tuchoi`).set(auth(tk.THU_KHO)).send({ lyDo: 'Sai mã' })).status, 200);
    assert.equal((await xoa(tuChoi.body.id)).status, 400, 'phiếu từ chối giữ lại kèm lý do');
  });

  it('US-QD-06 AC9 · Thủ kho xoá phiếu do Quản đốc lập → 403 đúng câu, phiếu vẫn còn', async () => {
    const lap = await xuatNVL(vai, 5);
    const res = await xoa(lap.body.id, tk.THU_KHO);
    assert.equal(res.status, 403);
    assert.equal(res.body.message, 'Chỉ người lập phiếu hoặc Quản trị được xoá phiếu đề nghị');
    assert.equal((await conPhieu(lap.body.id)).phieu, 1);
  });

  it('Quản trị xoá được phiếu người khác lập', async () => {
    const lap = await xuatNVL(vai, 5);
    assert.equal((await xoa(lap.body.id, tk.ADMIN)).status, 200);
    assert.equal((await conPhieu(lap.body.id)).phieu, 0);
  });

  it('tổ trưởng xoá được phiếu mình lập; phiếu tổ khác → 403', async () => {
    const cuaMinh = await xuatNVL(vai, 5, tk.TO_TRUONG);
    assert.equal(cuaMinh.status, 201, cuaMinh.body.message);
    assert.equal((await xoa(cuaMinh.body.id, tk.TO_TRUONG)).status, 200);

    const toKhac = await api().post('/api/phieudenghi').set(auth(tk.QUAN_DOC)).send({
      loaiPhieu: 'XUAT_NVL', toSanXuatId: dm.toComp, khoXuatId: dm.kho, danhSachHang: [{ hangHoaId: vai, slCan: 5 }],
    });
    assert.equal(toKhac.status, 201, toKhac.body.message);
    const res = await xoa(toKhac.body.id, tk.TO_TRUONG);
    assert.equal(res.status, 403);
    assert.equal((await conPhieu(toKhac.body.id)).phieu, 1);
  });

  it('phiếu không tồn tại → 404', async () => {
    const res = await xoa(999999);
    assert.equal(res.status, 404);
    assert.equal(res.body.message, 'Không tìm thấy phiếu đề nghị');
  });
});
