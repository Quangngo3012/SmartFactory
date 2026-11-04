// MOD-5 · Huỷ phiếu kho lập sai bằng phiếu đảo — US-AD-06 (SRS Bước 3), chức năng F5.7 (POST /api/phieunhapxuat/:id/huy).
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { api, auth } from './helpers/api.js';
import { tk, dm, dangNhapTatCa, taoHang } from './helpers/sanXuat.js';

after(() => sequelize.close());
before(dangNhapTatCa);

const chon = (sql, replacements) => sequelize.query(sql, { type: QueryTypes.SELECT, replacements });
const lapPhieu = async (loaiPhieu, hangHoaId, soLuong, donGia) => {
  const res = await api().post('/api/phieunhapxuat').set(auth(tk.THU_KHO))
    .send({ loaiPhieu, danhSachHang: [{ hangHoaId, soLuong, ...(donGia && { donGia }) }] });
  assert.equal(res.status, 201, res.body.message);
  return res.body;
};
const nhapMua = (hh, sl, donGia) => lapPhieu('NHAP_MUA', hh, sl, donGia);
const xuat = (hh, sl) => lapPhieu('XUAT_KHAC', hh, sl);
const huy = (id, lyDo = 'Nhập sai đơn giá', token = tk.ADMIN) =>
  api().post(`/api/phieunhapxuat/${id}/huy`).set(auth(token)).send({ lyDo });
const ton = async (id) => {
  const [t] = await chon('SELECT soLuong, giaTriTon, donGiaBinhQuan FROM dbo.TonKho WHERE hangHoaId = :id', { id });
  return [Number(t.soLuong), Number(t.giaTriTon), Number(t.donGiaBinhQuan)];
};
const soPhieuKho = async () => (await chon('SELECT COUNT(*) AS n FROM dbo.PhieuNhapXuat'))[0].n;
// K4 cho một mặt hàng: tồn = tồn sau dòng thẻ kho cuối, giá trị tồn = Σ giá trị nhập − Σ giá trị xuất
async function khopTheKho(hangHoaId) {
  const [k] = await chon(`SELECT
      (SELECT TOP 1 tonSau FROM dbo.TheKho WHERE hangHoaId = :id AND loaiTon = 'THUONG' ORDER BY Id DESC) AS tonSau,
      (SELECT SUM(CASE loaiGiaoDich WHEN 'NHAP' THEN thanhTienVon ELSE -thanhTienVon END)
         FROM dbo.TheKho WHERE hangHoaId = :id AND loaiTon = 'THUONG') AS giaTri`, { id: hangHoaId });
  const [sl, giaTri] = await ton(hangHoaId);
  assert.equal(Number(k.tonSau), sl, 'tồn kho = tồn sau của dòng thẻ kho cuối');
  assert.ok(Math.abs(Number(k.giaTri) - giaTri) < 0.01, `giá trị tồn ${giaTri} = Σ nhập − Σ xuất ${k.giaTri}`);
}

describe('US-AD-06 · Huỷ phiếu kho lập sai bằng phiếu đảo', () => {
  let daHuy; // phiếu nhập đã huỷ ở AC1 + phiếu đảo của nó — dùng lại ở AC3

  it('US-AD-06 AC1 · huỷ phiếu nhập mua sai giá → phiếu xuất đảo đúng 50 × 13.000; tồn, giá trị, giá bình quân về như trước khi nhập', async () => {
    const vt = await taoHang('VT-HUY1');
    await nhapMua(vt, 100, 10000);
    const sai = await nhapMua(vt, 50, 13000);
    assert.deepEqual(await ton(vt), [150, 1650000, 11000]);

    const res = await huy(sai.id);
    assert.equal(res.status, 201, res.body.message);
    assert.match(res.body.maPhieu, /^PX-\d+/);
    assert.deepEqual([res.body.loaiPhieu, res.body.phieuGoc.maPhieu, res.body.ghiChu],
      ['XUAT_DAO', sai.maPhieu, `Huỷ phiếu ${sai.maPhieu}: Nhập sai đơn giá`]);
    assert.deepEqual(res.body.danhSachHang.map((d) => [Number(d.soLuong), Number(d.donGia)]), [[50, 13000]]);
    assert.deepEqual(await ton(vt), [100, 1000000, 10000], 'kho y như chưa từng có phiếu nhập sai');

    const [dong] = await chon(`SELECT TOP 1 loaiGiaoDich, soLuongGiaoDich, tonTruoc, tonSau, donGiaVon, dienGiai
      FROM dbo.TheKho WHERE hangHoaId = :id ORDER BY Id DESC`, { id: vt });
    assert.deepEqual([dong.loaiGiaoDich, Number(dong.soLuongGiaoDich), Number(dong.tonTruoc), Number(dong.tonSau), Number(dong.donGiaVon)],
      ['XUAT', 50, 150, 100, 13000]);
    assert.equal(dong.dienGiai, `Huỷ ${sai.maPhieu}: Nhập sai đơn giá`);
    const goc = (await api().get(`/api/phieunhapxuat/${sai.id}`).set(auth(tk.THU_KHO))).body;
    assert.equal(goc.phieuDao.maPhieu, res.body.maPhieu, 'phiếu gốc biết mình đã bị huỷ bằng phiếu nào');
    await khopTheKho(vt);
    daHuy = { goc: sai, dao: res.body };
  });

  it('US-AD-06 AC2 · huỷ phiếu xuất → phiếu nhập đảo đúng đơn giá vốn lúc xuất; giá trị quay về đúng 30 × 10.000', async () => {
    const vt = await taoHang('VT-HUY2');
    await nhapMua(vt, 100, 10000);
    const xuatSai = await xuat(vt, 30);
    await nhapMua(vt, 30, 16000); // phiếu nhập SAU phiếu xuất: không cản việc huỷ phiếu xuất
    assert.deepEqual(await ton(vt), [100, 1180000, 11800]);

    const res = await huy(xuatSai.id, 'Xuất nhầm mã');
    assert.equal(res.status, 201, res.body.message);
    assert.match(res.body.maPhieu, /^PN-\d+/);
    assert.equal(res.body.loaiPhieu, 'NHAP_DAO');
    assert.deepEqual(res.body.danhSachHang.map((d) => [Number(d.soLuong), Number(d.donGia)]), [[30, 10000]]);
    assert.deepEqual(await ton(vt), [130, 1480000, 11384.6154]);
    await khopTheKho(vt);
  });

  it('US-AD-06 AC3 · huỷ lại phiếu đã huỷ → đúng câu, không sinh thêm phiếu', async () => {
    const truoc = await soPhieuKho();
    const res = await huy(daHuy.goc.id);
    assert.equal(res.status, 400);
    assert.equal(res.body.message, `Phiếu ${daHuy.goc.maPhieu} đã được huỷ bằng phiếu ${daHuy.dao.maPhieu}`);
    assert.equal(await soPhieuKho(), truoc);
  });

  it('US-AD-06 AC4 · phiếu nhập đã có phiếu xuất sau nó → đúng câu, kho không đổi', async () => {
    const vt = await taoHang('VT-HUY4');
    const pn = await nhapMua(vt, 100, 10000);
    const px = await xuat(vt, 10);
    const truoc = await ton(vt);

    const res = await huy(pn.id);
    assert.equal(res.status, 400);
    assert.equal(res.body.message, `[VT-HUY4] Hàng thử VT-HUY4: đã có phiếu xuất ${px.maPhieu} sau phiếu ${pn.maPhieu}`
      + ' — giá vốn của lần xuất đó đã tính cả phiếu này, huỷ sẽ làm sai giá vốn. Hãy lập phiếu điều chỉnh');
    assert.deepEqual(await ton(vt), truoc);
  });

  it('US-AD-06 AC5 · thiếu lý do → đúng câu', async () => {
    const vt = await taoHang('VT-HUY5');
    const pn = await nhapMua(vt, 5, 1000);
    for (const lyDo of ['', '   ']) {
      const res = await huy(pn.id, lyDo);
      assert.equal(res.status, 400);
      assert.equal(res.body.message, 'Dữ liệu không hợp lệ: Phải ghi lý do huỷ phiếu');
    }
  });

  it('US-AD-06 AC6 · phiếu kho sinh từ phiếu đề nghị → đúng câu (sửa ở phiếu đề nghị nguồn)', async () => {
    const vt = await taoHang('VT-HUY6');
    await nhapMua(vt, 50, 2000);
    const pdn = await api().post('/api/phieudenghi').set(auth(tk.QUAN_DOC))
      .send({ loaiPhieu: 'XUAT_NVL', toSanXuatId: dm.toMay, khoXuatId: dm.kho, danhSachHang: [{ hangHoaId: vt, slCan: 5 }] });
    assert.equal((await api().put(`/api/phieudenghi/${pdn.body.id}/duyet`).set(auth(tk.THU_KHO)).send({})).status, 200);
    const xong = await api().put(`/api/phieudenghi/${pdn.body.id}/hoantat`).set(auth(tk.THU_KHO));
    assert.equal(xong.status, 200, xong.body.message);

    const res = await huy(xong.body.phieuKho.id);
    assert.equal(res.status, 400);
    assert.equal(res.body.message,
      `Phiếu ${xong.body.phieuKho.maPhieu} sinh từ phiếu đề nghị ${pdn.body.maPhieu} — không huỷ ở đây; hãy lập phiếu đề nghị trả lại / nhập lại`);
  });

  it('không huỷ được phiếu đảo; Thủ kho huỷ → 403; phiếu không tồn tại → 404', async () => {
    const res = await huy(daHuy.dao.id);
    assert.equal(res.status, 400);
    assert.equal(res.body.message, `Phiếu ${daHuy.dao.maPhieu} là phiếu đảo — không huỷ phiếu đảo được`);
    assert.equal((await huy(daHuy.goc.id, 'x', tk.THU_KHO)).status, 403);
    const khong = await huy(999999);
    assert.equal(khong.status, 404);
    assert.equal(khong.body.message, 'Không tìm thấy phiếu');
  });

  it('danh sách lọc theo loại phiếu đảo; người dùng không tự lập phiếu đảo được', async () => {
    const ds = await api().get('/api/phieunhapxuat').query({ loaiPhieu: 'XUAT_DAO' }).set(auth(tk.THU_KHO));
    assert.equal(ds.status, 200);
    assert.ok(ds.body.some((p) => p.maPhieu === daHuy.dao.maPhieu));
    const vt = await taoHang('VT-HUY8');
    const tuLap = await api().post('/api/phieunhapxuat').set(auth(tk.ADMIN))
      .send({ loaiPhieu: 'XUAT_DAO', danhSachHang: [{ hangHoaId: vt, soLuong: 1 }] });
    assert.equal(tuLap.status, 400);
    assert.match(tuLap.body.message, /^Dữ liệu không hợp lệ: Loại phiếu không hợp lệ/);
  });
});
