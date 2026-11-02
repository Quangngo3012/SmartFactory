// MOD-4 · Lệnh sản xuất — US-QD-04, US-QD-05 (SRS Bước 3), chức năng F4.1–F4.3.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { api, auth } from './helpers/api.js';
import {
  tk, dm, dangNhapTatCa, taoHang, taoThanhPhamCoBOM, lapKeHoach, keHoachDaDuyet, phatLenh, capNhatTienDo,
  doiTrangThaiLenh, xemLenh, lenhDaLam, qcDauRa, daCamKet, soCuaDong,
} from './helpers/sanXuat.js';

after(() => sequelize.close());
before(dangNhapTatCa);

const chon = (sql, replacements) => sequelize.query(sql, { type: QueryTypes.SELECT, replacements });
const trangThaiKH = async (id) => (await chon('SELECT trangThai FROM dbo.KeHoachSanXuat WHERE Id = :id', { id }))[0].trangThai;

describe('US-QD-04 · Phát lệnh sản xuất', () => {
  let sp, kh;
  before(async () => {
    sp = await taoThanhPhamCoBOM('QD04');
    kh = await keHoachDaDuyet(sp.tp, 30);
  });

  it('US-QD-04 AC1 · từ kế hoạch đã duyệt → LS-xxxx Chưa thực hiện, sản phẩm + số lượng LẤY THEO KẾ HOẠCH, ghi người phát lệnh', async () => {
    const res = await phatLenh({
      keHoachId: kh.id, ngayYeuCau: '2026-12-15',
      danhSachSanPham: [{ sanPhamId: sp.tp, soLuongYeuCau: 999 }], // số giả — phải bị bỏ qua
    });
    assert.equal(res.status, 201, res.body.message);
    assert.match(res.body.maLenh, /^LS-\d{4,}$/);
    assert.equal(res.body.trangThai, 'CHUA_THUC_HIEN');
    assert.equal(res.body.keHoach.maKeHoach, kh.maKeHoach);
    assert.equal(res.body.toSanXuat.tenTo, 'Tổ May bọc', 'không gửi tổ → lấy tổ của kế hoạch');
    assert.equal(res.body.nguoiPhatLenh.hoTen, 'Quản đốc xưởng');
    assert.deepEqual(res.body.danhSachSanPham.map((d) => [d.sanPham.maHangHoa, d.soLuongYeuCau]), [['TP-QD04', 30]]);
    assert.equal(new Date(res.body.ngayYeuCau).toLocaleDateString('en-CA'), '2026-12-15');
    // Q1 — phát lệnh KHÔNG giải phóng giữ chỗ: kế hoạch vẫn Đã duyệt, vật tư vẫn bị giữ 30 × 0,5 = 15
    assert.equal(await trangThaiKH(kh.id), 'DA_DUYET');
    assert.equal(await daCamKet(sp.tp, sp.maVatTu), 15);

    const lan2 = await phatLenh({ keHoachId: kh.id });
    assert.equal(lan2.status, 400);
    assert.equal(lan2.body.message, `Kế hoạch đã được phát lệnh (${res.body.maLenh})`);
  });

  it('US-QD-04 AC2 · đơn gấp không qua kế hoạch → tạo được, không gắn kế hoạch; một sản phẩm nhập 2 dòng thì cộng dồn', async () => {
    const res = await phatLenh({
      toSanXuatId: dm.toComp,
      danhSachSanPham: [{ sanPhamId: sp.tp, soLuongYeuCau: 5 }, { sanPhamId: sp.tp, soLuongYeuCau: 3 }],
    });
    assert.equal(res.status, 201, res.body.message);
    assert.equal(res.body.keHoach, null);
    assert.deepEqual([res.body.toSanXuatId, res.body.toSanXuat.tenTo], [dm.toComp, 'Tổ Composite']);
    assert.deepEqual(res.body.danhSachSanPham.map((d) => d.soLuongYeuCau), [8]);

    const khongTo = await phatLenh({ danhSachSanPham: [{ sanPhamId: sp.tp, soLuongYeuCau: 1 }] });
    assert.equal(khongTo.body.message, 'Vui lòng chọn tổ sản xuất');
    const vatTu = await phatLenh({ toSanXuatId: dm.toMay, danhSachSanPham: [{ sanPhamId: sp.vt, soLuongYeuCau: 1 }] });
    assert.equal(vatTu.status, 400);
    assert.match(vatTu.body.message, /\[VT-QD04\] .* là vật tư/);
  });

  it('US-QD-04 AC3 · chưa có sản phẩm nào → đúng câu; số lượng yêu cầu không nguyên dương → 400', async () => {
    for (const danhSachSanPham of [[], undefined]) {
      const res = await phatLenh({ toSanXuatId: dm.toMay, danhSachSanPham });
      assert.equal(res.status, 400);
      assert.equal(res.body.message, 'Cần có ít nhất một sản phẩm');
    }
    const am = await phatLenh({ toSanXuatId: dm.toMay, danhSachSanPham: [{ sanPhamId: sp.tp, soLuongYeuCau: 0 }] });
    assert.match(am.body.message, /^Dữ liệu không hợp lệ.*Số lượng yêu cầu phải là số nguyên dương/);
  });

  it('US-QD-04 AC4 🔧 · kế hoạch còn Đang lập / Chờ duyệt → "Chỉ phát lệnh từ kế hoạch đã duyệt"; kế hoạch không có → 404', async () => {
    for (const trangThai of ['DANG_LAP', 'CHO_DUYET']) {
      const kh2 = await lapKeHoach(sp.tp, 2, trangThai);
      const res = await phatLenh({ keHoachId: kh2.id });
      assert.equal(res.status, 400, trangThai);
      assert.equal(res.body.message, 'Chỉ phát lệnh từ kế hoạch đã duyệt');
    }
    const khongCo = await phatLenh({ keHoachId: 999999 });
    assert.equal(khongCo.status, 404);
  });

  it('S4 · tổ của kế hoạch đã duyệt bị ngừng sử dụng → vẫn phát lệnh theo kế hoạch được; đơn gấp chọn tổ đó thì bị chặn', async () => {
    const sp2 = await taoThanhPhamCoBOM('QD04-S4', { tonVatTu: 0 }); // hàng riêng: kế hoạch này giữ chỗ vật tư
    const to = (await api().post('/api/tosanxuat').set(auth(tk.ADMIN)).send({ maTo: 'TO-QD04', tenTo: 'Tổ thử QD04' })).body;
    const kh3 = await api().post('/api/khsx').set(auth(tk.QUAN_DOC))
      .send({ toSanXuatId: to.id, trangThai: 'CHO_DUYET', danhSachThanhPham: [{ thanhPhamId: sp2.tp, soLuong: 1 }] });
    assert.equal(kh3.status, 201, kh3.body.message);
    assert.equal((await api().patch(`/api/khsx/${kh3.body.id}/status`).set(auth(tk.ADMIN)).send({ trangThai: 'DA_DUYET' })).status, 200);
    assert.equal((await api().put(`/api/tosanxuat/${to.id}`).set(auth(tk.ADMIN)).send({ trangThai: false })).status, 200);

    const res = await phatLenh({ keHoachId: kh3.body.id });
    assert.equal(res.status, 201, res.body.message);
    assert.equal(res.body.toSanXuat.tenTo, 'Tổ thử QD04');
    const gap = await phatLenh({ toSanXuatId: to.id, danhSachSanPham: [{ sanPhamId: sp2.tp, soLuongYeuCau: 1 }] });
    assert.deepEqual([gap.status, gap.body.message], [400, 'Tổ "Tổ thử QD04" đã ngừng sử dụng']);
    const loc = (await api().get(`/api/lenhsx?toSanXuatId=${to.id}`).set(auth(tk.QA_QC))).body;
    assert.deepEqual(loc.map((l) => l.maLenh), [res.body.maLenh], 'lọc lệnh theo tổ');
  });

  it('phân quyền: QA/QC, Thủ kho không phát lệnh (403) · mọi vai trò xem danh sách · chi tiết chỉ Quản trị, Quản đốc, Thủ kho', async () => {
    const than = { toSanXuatId: dm.toMay, danhSachSanPham: [{ sanPhamId: sp.tp, soLuongYeuCau: 1 }] };
    for (const vaiTro of ['QA_QC', 'THU_KHO']) assert.equal((await phatLenh(than, tk[vaiTro])).status, 403, vaiTro);
    for (const vaiTro of ['ADMIN', 'QUAN_DOC', 'THU_KHO', 'QA_QC']) {
      assert.equal((await api().get('/api/lenhsx').set(auth(tk[vaiTro]))).status, 200, vaiTro);
    }
    const lenh = (await api().get(`/api/lenhsx?keHoachId=${kh.id}`).set(auth(tk.QA_QC))).body;
    assert.equal(lenh.length, 1);
    assert.equal((await xemLenh(lenh[0].id, tk.THU_KHO)).status, 200);
    assert.equal((await xemLenh(lenh[0].id, tk.QA_QC)).status, 403);
    assert.equal((await xemLenh(999999)).status, 404);
    assert.equal((await api().get('/api/lenhsx')).status, 401);
  });
});

describe('US-QD-05 · Cập nhật tiến độ sản xuất', () => {
  let tp, lenh;
  before(async () => {
    tp = await taoHang('TP-QD05', 'THANH_PHAM');
    lenh = await lenhDaLam(tp, 30, 0);
  });

  it('US-QD-05 AC1 · lệnh 30, Chưa thực hiện, nhập đã làm 12 → Đang thực hiện', async () => {
    const res = await capNhatTienDo(lenh.id, [{ sanPhamId: tp, soLuongDaLam: 12 }]);
    assert.equal(res.status, 200, res.body.message);
    assert.equal(res.body.trangThai, 'DANG_THUC_HIEN');
    assert.equal(res.body.danhSachSanPham[0].soLuongDaLam, 12);
  });

  it('US-QD-05 AC2 · nhập đủ 30 → Chờ QC, KHÔNG tự hoàn thành', async () => {
    const res = await capNhatTienDo(lenh.id, [{ sanPhamId: tp, soLuongDaLam: 30 }]);
    assert.equal(res.status, 200);
    assert.equal(res.body.trangThai, 'CHO_QC');
  });

  it('US-QD-05 AC3 · QC mới kết luận 20/30, Quản đốc bấm Hoàn thành → từ chối đúng câu', async () => {
    assert.equal((await qcDauRa(lenh.id, tp, { kiem: 20, dat: 18, huy: 2 })).status, 201);
    const res = await doiTrangThaiLenh(lenh.id, 'HOAN_THANH');
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Chưa thể hoàn thành: còn hàng chưa có kết luận QC. Hãy nhập phiếu kiểm định đầu ra cho lệnh này.');
    const sau = (await xemLenh(lenh.id)).body;
    assert.equal(sau.trangThai, 'CHO_QC');
    assert.deepEqual(soCuaDong(sau), [{ yeuCau: 30, daLam: 30, dat: 18, huy: 2, suaLai: 0 }]);
  });

  it('US-QD-05 AC4 · lệnh Hoàn thành / Đã huỷ → cập nhật tiến độ bị từ chối', async () => {
    assert.equal((await qcDauRa(lenh.id, tp, { kiem: 10, dat: 10 })).status, 201); // đủ 30 kết luận → tự hoàn thành
    assert.equal((await xemLenh(lenh.id)).body.trangThai, 'HOAN_THANH');
    const huy = await lenhDaLam(tp, 10, 0);
    assert.equal((await doiTrangThaiLenh(huy.id, 'DA_HUY')).status, 200);
    for (const id of [lenh.id, huy.id]) {
      const res = await capNhatTienDo(id, [{ sanPhamId: tp, soLuongDaLam: 1 }]);
      assert.equal(res.status, 400);
      assert.equal(res.body.message, 'Không thể cập nhật lệnh đã hoàn thành hoặc bị hủy');
    }
  });

  it('US-QD-05 AC5 🔧 · đã làm âm hoặc > yêu cầu → báo đúng câu, KHÔNG lưu (bản gốc âm thầm cắt về 30)', async () => {
    const l = await lenhDaLam(tp, 30, 7);
    for (const soLuongDaLam of [-1, 31]) {
      const res = await capNhatTienDo(l.id, [{ sanPhamId: tp, soLuongDaLam }]);
      assert.equal(res.status, 400, String(soLuongDaLam));
      assert.equal(res.body.message, 'Số lượng đã làm phải từ 0 đến số lượng yêu cầu');
    }
    assert.equal((await xemLenh(l.id)).body.danhSachSanPham[0].soLuongDaLam, 7);
    const le = await capNhatTienDo(l.id, [{ sanPhamId: tp, soLuongDaLam: 1.5 }]);
    assert.match(le.body.message, /Số lượng đã làm phải là số nguyên/);
    const khac = await capNhatTienDo(l.id, [{ sanPhamId: 999999, soLuongDaLam: 1 }]);
    assert.match(khac.body.message, /Sản phẩm ID 999999 không thuộc lệnh LS-/);
    assert.equal((await capNhatTienDo(l.id, [])).body.message, 'Dữ liệu không hợp lệ: Chưa có dòng tiến độ nào để cập nhật');
    assert.equal((await capNhatTienDo(l.id, [{ sanPhamId: tp, soLuongDaLam: 8 }], tk.QA_QC)).status, 403);
  });
});

describe('F4.3 · Đổi trạng thái lệnh bằng tay, huỷ, xoá — và kế hoạch đi theo lệnh (Q1)', () => {
  let tp;
  before(async () => { tp = await taoHang('TP-F43', 'THANH_PHAM'); });

  it('chỉ đặt tay được Hoàn thành / Đã huỷ; hai trạng thái đó là trạng thái cuối', async () => {
    const l = await lenhDaLam(tp, 10, 4);
    for (const trangThai of ['CHUA_THUC_HIEN', 'DANG_THUC_HIEN', 'CHO_QC']) {
      const res = await doiTrangThaiLenh(l.id, trangThai);
      assert.equal(res.status, 400, trangThai);
      assert.match(res.body.message, /do hệ thống tự tính theo tiến độ và kết quả QC/);
    }
    assert.match((await doiTrangThaiLenh(l.id, 'LUNG_TUNG')).body.message, /Trạng thái không hợp lệ/);
    assert.equal((await doiTrangThaiLenh(l.id, 'DA_HUY')).status, 200);
    const lai = await doiTrangThaiLenh(l.id, 'HOAN_THANH');
    assert.equal(lai.status, 400);
    assert.equal(lai.body.message, 'Lệnh đã hoàn thành hoặc đã huỷ — không đổi trạng thái được nữa');
    assert.equal((await doiTrangThaiLenh(l.id, 'DA_HUY', tk.THU_KHO)).status, 403);
  });

  it('chưa làm sản phẩm nào → không hoàn thành được (phải huỷ)', async () => {
    const l = await lenhDaLam(tp, 10, 0);
    const res = await doiTrangThaiLenh(l.id, 'HOAN_THANH');
    assert.equal(res.status, 400);
    assert.match(res.body.message, /chưa có sản phẩm nào được làm/);
  });

  it('làm thiếu số nhưng QC đã kết luận hết → đóng tay được; kế hoạch Hoàn thành, vật tư thôi giữ chỗ (Q1)', async () => {
    const sp = await taoThanhPhamCoBOM('F43B');
    const kh = await keHoachDaDuyet(sp.tp, 30);
    const l = (await phatLenh({ keHoachId: kh.id })).body;
    assert.equal((await capNhatTienDo(l.id, [{ sanPhamId: sp.tp, soLuongDaLam: 20 }])).body.trangThai, 'DANG_THUC_HIEN');
    assert.equal((await qcDauRa(l.id, sp.tp, { kiem: 20, dat: 19, huy: 1 })).status, 201);
    assert.equal((await xemLenh(l.id)).body.trangThai, 'DANG_THUC_HIEN', 'chưa làm đủ 30 → hệ thống không tự đóng');
    assert.equal(await daCamKet(sp.tp, sp.maVatTu), 15);

    const res = await doiTrangThaiLenh(l.id, 'HOAN_THANH');
    assert.equal(res.status, 200, res.body.message);
    assert.equal(res.body.trangThai, 'HOAN_THANH');
    assert.equal(await trangThaiKH(kh.id), 'HOAN_THANH');
    assert.equal(await daCamKet(sp.tp, sp.maVatTu), 0);
  });

  it('huỷ lệnh → kế hoạch vẫn Đã duyệt (vẫn giữ chỗ), phát lại được · đang có lệnh chạy thì không huỷ được kế hoạch', async () => {
    const sp = await taoThanhPhamCoBOM('F43C');
    const kh = await keHoachDaDuyet(sp.tp, 10);
    const l1 = (await phatLenh({ keHoachId: kh.id })).body;
    const huyKH = await api().patch(`/api/khsx/${kh.id}/status`).set(auth(tk.ADMIN)).send({ trangThai: 'DA_HUY' });
    assert.equal(huyKH.status, 400);
    assert.equal(huyKH.body.message, `Kế hoạch đang có lệnh sản xuất ${l1.maLenh} — huỷ lệnh trước rồi mới huỷ kế hoạch`);

    assert.equal((await doiTrangThaiLenh(l1.id, 'DA_HUY')).status, 200);
    assert.equal(await trangThaiKH(kh.id), 'DA_DUYET');
    assert.equal(await daCamKet(sp.tp, sp.maVatTu), 5);
    const l2 = await phatLenh({ keHoachId: kh.id });
    assert.equal(l2.status, 201, l2.body.message);
    assert.notEqual(l2.body.maLenh, l1.maLenh);
  });

  it('xoá: chỉ Quản trị, chỉ lệnh Chưa thực hiện / Đã huỷ; lệnh đã có phiếu QC thì giữ lại', async () => {
    const chua = await lenhDaLam(tp, 5, 0);
    assert.equal((await api().delete(`/api/lenhsx/${chua.id}`).set(auth(tk.QUAN_DOC))).status, 403);
    const ok = await api().delete(`/api/lenhsx/${chua.id}`).set(auth(tk.ADMIN));
    assert.equal(ok.status, 200);
    assert.equal(ok.body.message, 'Đã xóa lệnh sản xuất');
    assert.equal((await xemLenh(chua.id)).status, 404);

    const dang = await lenhDaLam(tp, 5, 2);
    const xoaDang = await api().delete(`/api/lenhsx/${dang.id}`).set(auth(tk.ADMIN));
    assert.equal(xoaDang.body.message, 'Chỉ xóa được lệnh chưa thực hiện hoặc đã hủy');

    assert.equal((await qcDauRa(dang.id, tp, { kiem: 2, dat: 2 })).status, 201);
    assert.equal((await doiTrangThaiLenh(dang.id, 'DA_HUY')).status, 200);
    const coQC = await api().delete(`/api/lenhsx/${dang.id}`).set(auth(tk.ADMIN));
    assert.equal(coQC.status, 400);
    assert.match(coQC.body.message, /đã có phiếu kiểm tra chất lượng/);
  });
});
