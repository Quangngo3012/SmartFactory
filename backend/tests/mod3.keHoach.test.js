// MOD-3 · Bóc tách nhu cầu vật tư + kế hoạch sản xuất — US-QD-02, QD-03, AD-03 (SRS Bước 3), chức năng F3.2–F3.5.
// Mỗi nhóm tự tạo hàng hoá riêng: kế hoạch Chờ duyệt / Đã duyệt giữ chỗ vật tư, dùng chung mã sẽ làm lệch số của nhóm khác.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { api, auth, dangNhap, TK } from './helpers/api.js';

after(() => sequelize.close());

const chon = (sql, replacements) => sequelize.query(sql, { type: QueryTypes.SELECT, replacements });
const tk = {};
const dm = {}; // id tổ mẫu — tổ là khoá ngoại (S4)
const SO = ['tongCanThiet', 'tonKhoHienTai', 'daCamKet', 'tonKhaDung', 'canMuaThem'];
const dong = (bang, ma) => bang.find((d) => d.vatTu.maHangHoa === ma);
const soCuaDong = (bang, ma) => Object.fromEntries(SO.map((k) => [k, dong(bang, ma)?.[k]]));
const dem = async (bang) => (await chon(`SELECT COUNT(*) AS n FROM dbo.${bang}`))[0].n;
const nhuCau = (keHoachId) => chon(`
  SELECT nc.cap, hh.maHangHoa, nc.tongCanThiet FROM dbo.KHSX_NhuCau nc JOIN dbo.HangHoa hh ON hh.Id = nc.vatTuId
  WHERE nc.keHoachId = :kh ORDER BY nc.cap, hh.maHangHoa`, { kh: keHoachId });

async function taoHang(ma, loaiHangHoa = 'VAT_TU', donViTinh = 'Cái') {
  const res = await api().post('/api/hanghoa').set(auth(tk.ADMIN))
    .send({ maHangHoa: ma, tenHangHoa: `Hàng thử ${ma}`, loaiHangHoa, donViTinh });
  assert.equal(res.status, 201, res.body.message);
  return res.body.id;
}
async function taoBOM(thanhPhamId, danhSachVatTu) {
  const res = await api().post('/api/bom').set(auth(tk.QUAN_DOC)).send({ thanhPhamId, danhSachVatTu });
  assert.ok([200, 201].includes(res.status), res.body.message);
}
async function nhapTon(hangHoaId, soLuong) {
  const res = await api().post('/api/phieunhapxuat').set(auth(tk.THU_KHO))
    .send({ loaiPhieu: 'NHAP_MUA', danhSachHang: [{ hangHoaId, soLuong, donGia: 1000 }] });
  assert.equal(res.status, 201, res.body.message);
}
const bocTach = (danhSachThanhPham, them = {}, token = tk.QUAN_DOC) =>
  api().post('/api/khsx/boc-tach').set(auth(token)).send({ danhSachThanhPham, ...them });
const lapKH = (danhSachThanhPham, them = {}, token = tk.QUAN_DOC) =>
  api().post('/api/khsx').set(auth(token)).send({ toSanXuatId: dm.toMay, danhSachThanhPham, ...them });
const suaKH = (id, them, token = tk.QUAN_DOC) => api().put(`/api/khsx/${id}`).set(auth(token)).send(them);
const doiTrangThai = (id, trangThai, token = tk.ADMIN) =>
  api().patch(`/api/khsx/${id}/status`).set(auth(token)).send({ trangThai });
const datTrangThaiSQL = (id, trangThai) =>
  sequelize.query('UPDATE dbo.KeHoachSanXuat SET trangThai = :tt WHERE Id = :id', { replacements: { tt: trangThai, id } });

before(async () => {
  for (const [vaiTro, email] of Object.entries(TK)) tk[vaiTro] = await dangNhap(email);
  Object.assign(dm, (await chon(`SELECT (SELECT Id FROM dbo.ToSanXuat WHERE maTo = 'TO-MAY') AS toMay,
    (SELECT Id FROM dbo.ToSanXuat WHERE maTo = 'TO-COMP') AS toComp`))[0]);
});

describe('US-QD-02 · Bóc tách nhu cầu vật tư theo tồn khả dụng', () => {
  it('US-QD-02 AC1 · tồn 100, kế hoạch khác giữ 60, cần 70 → cần 70 · tồn 100 · cam kết 60 · khả dụng 40 · mua 30', async () => {
    const vai = await taoHang('VT-QD02-VAI', 'VAT_TU', 'Met');
    const [tpKhac, tp] = [await taoHang('TP-QD02-KHAC', 'THANH_PHAM'), await taoHang('TP-QD02-A', 'THANH_PHAM')];
    await taoBOM(tpKhac, [{ vatTuId: vai, soLuong: 0.6 }]);
    await taoBOM(tp, [{ vatTuId: vai, soLuong: 0.7 }]);
    await nhapTon(vai, 100);
    const khac = await lapKH([{ thanhPhamId: tpKhac, soLuong: 100 }], { trangThai: 'CHO_DUYET' });
    assert.equal(khac.status, 201, khac.body.message);

    const res = await bocTach([{ thanhPhamId: tp, soLuong: 100 }]);
    assert.equal(res.status, 200, res.body.message);
    assert.deepEqual(soCuaDong(res.body.bangVatTuCanThiet, 'VT-QD02-VAI'),
      { tongCanThiet: 70, tonKhoHienTai: 100, daCamKet: 60, tonKhaDung: 40, canMuaThem: 30 });
    assert.deepEqual(res.body.canhBao, []);
    assert.equal(dong(res.body.bangVatTuCanThiet, 'VT-QD02-VAI').vatTu.donViTinh, 'Met');
  });

  it('US-QD-02 AC2 · chỉ cấp 1 dừng ở bán thành phẩm; nổ hết đi tới NVL gốc, vật tư dùng chung cộng dồn một dòng', async () => {
    // Dữ liệu mẫu: Lưng ghế 90 (GT01-10004) → Phôi Ghế 90 (GT03-50001) → Keo (GT05-50001, 4 kg, hao hụt 2%)
    //              Lưng ghế 135 (GT01-10014) → Phôi Ghế 135 (GT03-DEMO2) → Keo (3 kg)
    const ds = [{ thanhPhamId: 1, soLuong: 1 }, { thanhPhamId: 2, soLuong: 1 }];
    const capMot = (await bocTach(ds, { chiCapMot: true })).body.bangVatTuCanThiet;
    assert.ok(dong(capMot, 'GT03-50001') && dong(capMot, 'GT03-DEMO2'), 'cấp 1 phải có phôi');
    assert.equal(dong(capMot, 'GT05-50001'), undefined, 'cấp 1 không được nổ xuống keo');

    const noHet = (await bocTach(ds, { chiCapMot: false })).body.bangVatTuCanThiet;
    assert.equal(dong(noHet, 'GT03-50001'), undefined, 'nổ hết thì phôi không còn là một dòng');
    assert.equal(noHet.filter((d) => d.vatTu.maHangHoa === 'GT05-50001').length, 1);
    assert.equal(dong(noHet, 'GT05-50001').tongCanThiet, 7.08); // 4 × 1,02 + 3
    assert.equal(dong(noHet, 'GT05-60010').tongCanThiet, 14);   // vít 7 + 7 — dùng ở cả hai thành phẩm
  });

  it('US-QD-02 AC3 · 3 thành phẩm × (0,4 m vải + 0,4 cái nẹp) → vải 1,2 m, nẹp 2 cái (làm tròn một lần ở cuối)', async () => {
    const vai = await taoHang('VT-QD02-VAI3', 'VAT_TU', 'Met');
    const nep = await taoHang('VT-QD02-NEP', 'VAT_TU', 'Cái');
    const ds = [];
    for (const ma of ['TP-QD02-L1', 'TP-QD02-L2', 'TP-QD02-L3']) {
      const tp = await taoHang(ma, 'THANH_PHAM');
      await taoBOM(tp, [{ vatTuId: vai, soLuong: 0.4 }, { vatTuId: nep, soLuong: 0.4 }]);
      ds.push({ thanhPhamId: tp, soLuong: 1 });
    }
    const bang = (await bocTach(ds)).body.bangVatTuCanThiet;
    assert.equal(dong(bang, 'VT-QD02-VAI3').tongCanThiet, 1.2);
    assert.equal(dong(bang, 'VT-QD02-NEP').tongCanThiet, 2, 'ceil(1,2) = 2, không phải ceil(0,4) × 3 = 3');
  });

  it('US-QD-02 AC4 · có cả dòng đủ và dòng thiếu → thiếu nhiều nhất xếp đầu', async () => {
    const bang = (await bocTach([{ thanhPhamId: 2, soLuong: 50 }], { chiCapMot: false })).body.bangVatTuCanThiet;
    assert.ok(bang.some((d) => d.canMuaThem > 0) && bang.some((d) => d.canMuaThem === 0), 'cần dữ liệu có cả đủ lẫn thiếu');
    for (let i = 1; i < bang.length; i += 1) {
      assert.ok(bang[i - 1].canMuaThem >= bang[i].canMuaThem, `dòng ${i} xếp sai: ${bang[i - 1].canMuaThem} < ${bang[i].canMuaThem}`);
    }
  });

  it('US-QD-02 AC5 · chưa chọn thành phẩm → đúng câu; số lượng không nguyên dương / chọn vật tư → 400', async () => {
    for (const ds of [[], undefined]) {
      const res = await bocTach(ds);
      assert.equal(res.status, 400);
      assert.equal(res.body.message, 'Vui lòng chọn ít nhất một thành phẩm để sản xuất');
    }
    for (const soLuong of [0, -3, 1.5]) {
      const res = await bocTach([{ thanhPhamId: 1, soLuong }]);
      assert.equal(res.status, 400, `soLuong ${soLuong}`);
      assert.match(res.body.message, /^Dữ liệu không hợp lệ.*Số lượng sản xuất phải là số nguyên dương/);
    }
    const vatTu = await bocTach([{ thanhPhamId: 5, soLuong: 1 }]);
    assert.equal(vatTu.status, 400);
    assert.match(vatTu.body.message, /\[GT05-50001\] Keo Polyester là vật tư/);
  });

  it('US-QD-02 AC6 · BOM cũ lỡ có vòng lặp → dừng nhánh lặp, vẫn trả các nhánh khác, kèm cảnh báo', async () => {
    const c = await taoHang('BTP-QD02-C', 'BAN_THANH_PHAM');
    const d = await taoHang('BTP-QD02-D', 'BAN_THANH_PHAM');
    const vai = await taoHang('VT-QD02-VAIC', 'VAT_TU', 'Met');
    const nhua = await taoHang('VT-QD02-NHUA', 'VAT_TU', 'kg');
    await taoBOM(d, [{ vatTuId: nhua, soLuong: 3 }]);
    await taoBOM(c, [{ vatTuId: d, soLuong: 1 }, { vatTuId: vai, soLuong: 2 }]);
    // Giả lập dữ liệu chuyển từ hệ cũ: ghi thẳng CSDL dòng D → C (API đã chặn từ lúc lưu — US-QD-01 AC5)
    await sequelize.query(`INSERT dbo.DinhMucBOM_ChiTiet (bomId, vatTuId, soLuong, haoHut_PhanTram)
      SELECT Id, :c, 1, 0 FROM dbo.DinhMucBOM WHERE thanhPhamId = :d`, { replacements: { c, d } });

    const res = await bocTach([{ thanhPhamId: c, soLuong: 10 }], { chiCapMot: false });
    assert.equal(res.status, 200, res.body.message);
    assert.equal(dong(res.body.bangVatTuCanThiet, 'VT-QD02-VAIC').tongCanThiet, 20);
    assert.equal(dong(res.body.bangVatTuCanThiet, 'VT-QD02-NHUA').tongCanThiet, 30);
    assert.equal(res.body.canhBao.length, 1);
    assert.match(res.body.canhBao[0], /^Định mức có vòng lặp: BTP-QD02-C → BTP-QD02-D → BTP-QD02-C/);
  });

  it('phân quyền: Thủ kho, QA/QC không bóc tách được (403)', async () => {
    for (const vaiTro of ['THU_KHO', 'QA_QC']) {
      assert.equal((await bocTach([{ thanhPhamId: 1, soLuong: 1 }], {}, tk[vaiTro])).status, 403, vaiTro);
    }
  });
});

describe('US-QD-03 · Lưu và gửi duyệt kế hoạch sản xuất', () => {
  let tp, btp, kh;
  before(async () => {
    // TP-QD03 → 2 × BTP-QD03 + 0,5 m vải; BTP-QD03 → 1,5 kg nhựa
    tp = await taoHang('TP-QD03', 'THANH_PHAM');
    btp = await taoHang('BTP-QD03', 'BAN_THANH_PHAM');
    const vai = await taoHang('VT-QD03-VAI', 'VAT_TU', 'Met');
    const nhua = await taoHang('VT-QD03-NHUA', 'VAT_TU', 'kg');
    await taoBOM(btp, [{ vatTuId: nhua, soLuong: 1.5 }]);
    await taoBOM(tp, [{ vatTuId: btp, soLuong: 2 }, { vatTuId: vai, soLuong: 0.5 }]);
  });

  it('US-QD-03 AC1 · gửi duyệt → mã KHSX-xxx, Chờ duyệt, máy chủ tự bóc tách CẢ HAI cấp (bỏ bảng trình duyệt gửi)', async () => {
    const res = await lapKH([{ thanhPhamId: tp, soLuong: 10 }], {
      trangThai: 'CHO_DUYET',
      bangVatTuCanThiet: [{ vatTuId: btp, tongCanThiet: 1, canMuaThem: 0 }], // số giả — phải bị bỏ qua
    });
    assert.equal(res.status, 201, res.body.message);
    kh = res.body;
    assert.match(kh.maKeHoach, /^KHSX-\d{3,}$/);
    assert.equal(kh.trangThai, 'CHO_DUYET');
    assert.deepEqual([kh.toSanXuatId, kh.toSanXuat.tenTo], [dm.toMay, 'Tổ May bọc']);
    assert.equal(kh.nguoiLap.hoTen, 'Quản đốc xưởng');
    assert.equal(kh.danhSachThanhPham[0].thanhPham.maHangHoa, 'TP-QD03');
    assert.equal(kh.danhSachThanhPham[0].soLuongSanXuat, 10);
    // Bảng hiển thị: mặc định chỉ cấp 1
    assert.equal(dong(kh.bangVatTuCanThiet, 'BTP-QD03').tongCanThiet, 20);
    assert.equal(dong(kh.bangVatTuCanThiet, 'VT-QD03-VAI').tongCanThiet, 5);
    assert.deepEqual(await nhuCau(kh.id), [
      { cap: 'CAP_1', maHangHoa: 'BTP-QD03', tongCanThiet: 20 },
      { cap: 'CAP_1', maHangHoa: 'VT-QD03-VAI', tongCanThiet: 5 },
      { cap: 'NVL_GOC', maHangHoa: 'VT-QD03-NHUA', tongCanThiet: 30 },
      { cap: 'NVL_GOC', maHangHoa: 'VT-QD03-VAI', tongCanThiet: 5 },
    ]);
  });

  it('US-QD-03 AC2 · sửa số lượng khi Đang lập / Chờ duyệt → nhu cầu tính lại theo số mới', async () => {
    const res = await suaKH(kh.id, { danhSachThanhPham: [{ thanhPhamId: tp, soLuong: 20 }], chiCapMot: false });
    assert.equal(res.status, 200, res.body.message);
    assert.equal(res.body.maKeHoach, kh.maKeHoach);
    assert.equal(res.body.danhSachThanhPham[0].soLuongSanXuat, 20);
    assert.equal(dong(res.body.bangVatTuCanThiet, 'VT-QD03-NHUA').tongCanThiet, 60, 'chọn nổ hết → bảng hiển thị NVL gốc');
    assert.equal(dong(res.body.bangVatTuCanThiet, 'BTP-QD03'), undefined);
    const nc = await nhuCau(kh.id);
    assert.equal(nc.find((d) => d.cap === 'CAP_1' && d.maHangHoa === 'BTP-QD03').tongCanThiet, 40);
    assert.equal(nc.find((d) => d.cap === 'NVL_GOC' && d.maHangHoa === 'VT-QD03-NHUA').tongCanThiet, 60);

    const chiDoiTo = await suaKH(kh.id, { toSanXuatId: dm.toComp });
    assert.equal(chiDoiTo.status, 200, chiDoiTo.body.message);
    assert.equal(chiDoiTo.body.toSanXuat.tenTo, 'Tổ Composite');
    assert.equal(chiDoiTo.body.danhSachThanhPham[0].soLuongSanXuat, 20, 'không gửi danh sách → giữ danh sách cũ');
  });

  it('US-QD-03 AC3 · chưa chọn tổ sản xuất → đúng câu, không lưu', async () => {
    const truoc = await dem('KeHoachSanXuat');
    for (const toSanXuatId of ['', null, 0]) {
      const res = await lapKH([{ thanhPhamId: tp, soLuong: 1 }], { toSanXuatId });
      assert.equal(res.status, 400, JSON.stringify(toSanXuatId));
      assert.equal(res.body.message, 'Vui lòng chọn tổ sản xuất');
    }
    // S4 — tổ là khoá ngoại: id không có trong danh mục / gửi tên thay vì id → chặn, không lưu
    assert.equal((await lapKH([{ thanhPhamId: tp, soLuong: 1 }], { toSanXuatId: 999999 })).body.message, 'Không tìm thấy tổ sản xuất');
    assert.equal((await lapKH([{ thanhPhamId: tp, soLuong: 1 }], { toSanXuatId: 'Tổ May bọc' })).status, 400);
    assert.equal(await dem('KeHoachSanXuat'), truoc);
    const sua = await suaKH(kh.id, { toSanXuatId: null });
    assert.equal(sua.body.message, 'Vui lòng chọn tổ sản xuất');
  });

  it('US-QD-03 AC4 · kế hoạch Đã duyệt / Hoàn thành → không sửa, không xoá được', async () => {
    const htId = (await lapKH([{ thanhPhamId: tp, soLuong: 1 }])).body.id;
    await datTrangThaiSQL(htId, 'HOAN_THANH');
    for (const id of [1, htId]) { // 1 = KH-DEMO-01 Đã duyệt (dữ liệu mẫu)
      const sua = await suaKH(id, { danhSachThanhPham: [{ thanhPhamId: tp, soLuong: 5 }] });
      assert.equal(sua.status, 400);
      assert.equal(sua.body.message, 'Không thể sửa kế hoạch đã duyệt hoặc hoàn thành');
      const xoa = await api().delete(`/api/khsx/${id}`).set(auth(tk.QUAN_DOC));
      assert.equal(xoa.status, 400);
      assert.equal(xoa.body.message, 'Không thể xóa kế hoạch đã duyệt hoặc hoàn thành');
    }
  });

  it('US-QD-03 AC5 🔧 · Quản đốc tự đặt Đã duyệt (lập mới hoặc sửa, gọi thẳng API) → 403', async () => {
    const truoc = await dem('KeHoachSanXuat');
    const moi = await lapKH([{ thanhPhamId: tp, soLuong: 1 }], { trangThai: 'DA_DUYET' });
    assert.equal(moi.status, 403);
    assert.match(moi.body.message, /Chỉ Quản trị mới được duyệt kế hoạch/);
    assert.equal(await dem('KeHoachSanXuat'), truoc);

    const sua = await suaKH(kh.id, { trangThai: 'DA_DUYET' });
    assert.equal(sua.status, 403);
    const [{ trangThai }] = await chon('SELECT trangThai FROM dbo.KeHoachSanXuat WHERE Id = :id', { id: kh.id });
    assert.equal(trangThai, 'CHO_DUYET');
  });

  it('US-QD-03 AC6 🔧 · xoá kế hoạch rồi lập mới → mã mới không trùng mã đã cấp', async () => {
    const cu = (await lapKH([{ thanhPhamId: tp, soLuong: 1 }])).body;
    const xoa = await api().delete(`/api/khsx/${cu.id}`).set(auth(tk.QUAN_DOC));
    assert.equal(xoa.status, 200);
    assert.equal(xoa.body.message, 'Đã xóa kế hoạch sản xuất thành công');
    assert.equal((await nhuCau(cu.id)).length, 0, 'bảng con xoá theo');

    const moi = await lapKH([{ thanhPhamId: tp, soLuong: 1 }]);
    assert.equal(moi.status, 201, moi.body.message);
    assert.notEqual(moi.body.maKeHoach, cu.maKeHoach);
    assert.ok(Number(moi.body.maKeHoach.slice(5)) > Number(cu.maKeHoach.slice(5)));
  });

  it('F3.3 · danh sách lọc theo trạng thái + phân trang; QA/QC và Thủ kho xem được nhưng không lập được', async () => {
    const daDuyet = await api().get('/api/khsx?trangThai=DA_DUYET').set(auth(tk.QA_QC));
    assert.equal(daDuyet.status, 200);
    assert.ok(daDuyet.body.length >= 1 && daDuyet.body.every((k) => k.trangThai === 'DA_DUYET'));

    const trang = await api().get('/api/khsx?page=1&limit=2').set(auth(tk.THU_KHO));
    assert.equal(trang.status, 200);
    assert.equal(trang.body.data.length, 2);
    assert.deepEqual([trang.body.page, trang.body.pages], [1, Math.ceil(trang.body.total / 2)]);

    assert.equal((await lapKH([{ thanhPhamId: tp, soLuong: 1 }], {}, tk.QA_QC)).status, 403);
    assert.equal((await api().delete(`/api/khsx/${kh.id}`).set(auth(tk.THU_KHO))).status, 403);
  });
});

describe('US-AD-03 · Duyệt / huỷ kế hoạch sản xuất', () => {
  let tp, vai;
  const camKetVai = async () => {
    const res = await bocTach([{ thanhPhamId: tp, soLuong: 1 }]);
    return dong(res.body.bangVatTuCanThiet, 'VT-AD03-VAI').daCamKet;
  };
  before(async () => {
    tp = await taoHang('TP-AD03', 'THANH_PHAM');
    vai = await taoHang('VT-AD03-VAI', 'VAT_TU', 'Met');
    await taoBOM(tp, [{ vatTuId: vai, soLuong: 0.5 }]);
    await nhapTon(vai, 100);
  });

  it('US-AD-03 AC1 · Quản trị duyệt kế hoạch Chờ duyệt → Đã duyệt, ghi người + ngày duyệt, vật tư vẫn bị giữ chỗ', async () => {
    const kh = (await lapKH([{ thanhPhamId: tp, soLuong: 100 }], { trangThai: 'CHO_DUYET' })).body;
    assert.equal(await camKetVai(), 50);
    const res = await doiTrangThai(kh.id, 'DA_DUYET');
    assert.equal(res.status, 200, res.body.message);
    assert.equal(res.body.trangThai, 'DA_DUYET');
    assert.equal(res.body.nguoiDuyet.hoTen, 'Quản trị hệ thống');
    assert.ok(Math.abs(new Date(res.body.ngayDuyet) - Date.now()) < 60_000, 'ngày duyệt = lúc bấm duyệt');
    assert.equal(await camKetVai(), 50);

    // Bóc tách lại cho CHÍNH kế hoạch này (màn hình sửa) → không tự tính phần của mình là đã cam kết
    const tuBocLai = await bocTach([{ thanhPhamId: tp, soLuong: 100 }], { boQuaKeHoachId: kh.id });
    assert.equal(dong(tuBocLai.body.bangVatTuCanThiet, 'VT-AD03-VAI').daCamKet, 0);
  });

  it('US-AD-03 AC2 · Quản trị huỷ kế hoạch Chờ duyệt → Đã huỷ, vật tư thôi bị giữ chỗ ngay', async () => {
    const kh = (await lapKH([{ thanhPhamId: tp, soLuong: 60 }], { trangThai: 'CHO_DUYET' })).body;
    assert.equal(await camKetVai(), 80);
    const res = await doiTrangThai(kh.id, 'DA_HUY');
    assert.equal(res.status, 200, res.body.message);
    assert.equal(res.body.trangThai, 'DA_HUY');
    assert.equal(await camKetVai(), 50);
  });

  it('US-AD-03 AC3 · Quản đốc / Thủ kho gọi chức năng duyệt (kể cả gọi thẳng API) → 403, trạng thái giữ nguyên', async () => {
    const kh = (await lapKH([{ thanhPhamId: tp, soLuong: 1 }], { trangThai: 'CHO_DUYET' })).body;
    for (const vaiTro of ['QUAN_DOC', 'THU_KHO', 'QA_QC']) {
      assert.equal((await doiTrangThai(kh.id, 'DA_DUYET', tk[vaiTro])).status, 403, vaiTro);
    }
    const [{ trangThai }] = await chon('SELECT trangThai FROM dbo.KeHoachSanXuat WHERE Id = :id', { id: kh.id });
    assert.equal(trangThai, 'CHO_DUYET');
  });

  it('US-AD-03 AC4 🔧 · Hoàn thành / Đã huỷ → Đã duyệt bị từ chối; không đặt Hoàn thành bằng tay', async () => {
    const ht = (await lapKH([{ thanhPhamId: tp, soLuong: 1 }])).body;
    await datTrangThaiSQL(ht.id, 'HOAN_THANH'); // MOD-4 sẽ đặt khi lệnh sản xuất hoàn thành
    const tuHT = await doiTrangThai(ht.id, 'DA_DUYET');
    assert.equal(tuHT.status, 400);
    assert.equal(tuHT.body.message, 'Không chuyển được từ trạng thái Hoàn thành sang Đã duyệt');

    const huy = (await lapKH([{ thanhPhamId: tp, soLuong: 1 }])).body;
    assert.equal((await doiTrangThai(huy.id, 'DA_HUY')).status, 200);
    const tuHuy = await doiTrangThai(huy.id, 'DA_DUYET');
    assert.equal(tuHuy.status, 400);
    assert.equal(tuHuy.body.message, 'Không chuyển được từ trạng thái Đã huỷ sang Đã duyệt');

    const dangLap = (await lapKH([{ thanhPhamId: tp, soLuong: 1 }])).body;
    const nhay = await doiTrangThai(dangLap.id, 'DA_DUYET');
    assert.equal(nhay.body.message, 'Không chuyển được từ trạng thái Đang lập sang Đã duyệt', 'phải qua Chờ duyệt');
    const datTay = await doiTrangThai(1, 'HOAN_THANH');
    assert.equal(datTay.status, 400);
    assert.match(datTay.body.message, /tự chuyển Hoàn thành khi lệnh sản xuất của nó hoàn thành/);
    assert.equal((await doiTrangThai(1, 'LUNG_TUNG')).status, 400);
  });

  it('F3.4 · kế hoạch cũ chưa có nhu cầu 2 cấp, gửi duyệt → máy chủ tự bổ sung để giữ chỗ', async () => {
    // Giả lập kế hoạch chuyển từ hệ cũ (như KH-DEMO-02): chỉ có danh sách thành phẩm, chưa có KHSX_NhuCau.
    // Không dùng thẳng KH-DEMO-02: test_schema.sql (npm run db:kiemthu) so số giữ chỗ với dữ liệu mẫu nguyên bản.
    const kh = (await lapKH([{ thanhPhamId: tp, soLuong: 4 }])).body;
    await sequelize.query('DELETE dbo.KHSX_NhuCau WHERE keHoachId = :kh', { replacements: { kh: kh.id } });
    assert.equal((await nhuCau(kh.id)).length, 0);
    assert.equal((await doiTrangThai(kh.id, 'CHO_DUYET')).status, 200);
    assert.deepEqual(await nhuCau(kh.id), [
      { cap: 'CAP_1', maHangHoa: 'VT-AD03-VAI', tongCanThiet: 2 },
      { cap: 'NVL_GOC', maHangHoa: 'VT-AD03-VAI', tongCanThiet: 2 },
    ]);
  });
});
