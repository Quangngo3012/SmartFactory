// MOD-4 · Sửa lệnh sản xuất chưa thực hiện — US-QD-04 AC5–AC7 (SRS Bước 3), chức năng F4.1 (PUT /api/lenhsx/:id).
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import sequelize from '../config/db.js';
import { api, auth } from './helpers/api.js';
import {
  tk, dm, dangNhapTatCa, taoHang, taoThanhPhamCoBOM, keHoachDaDuyet, phatLenh, capNhatTienDo, qcDauRa, soCuaDong,
} from './helpers/sanXuat.js';

after(() => sequelize.close());
before(dangNhapTatCa);

const suaLenh = (id, than, token = tk.QUAN_DOC) => api().put(`/api/lenhsx/${id}`).set(auth(token)).send(than);
const lenhDocLap = async (sanPhamId, soLuongYeuCau) => {
  const res = await phatLenh({ toSanXuatId: dm.toMay, danhSachSanPham: [{ sanPhamId, soLuongYeuCau }] });
  assert.equal(res.status, 201, res.body.message);
  return res.body;
};

describe('US-QD-04 · Sửa lệnh sản xuất chưa thực hiện', () => {
  let tp;
  let tp2;
  before(async () => {
    tp = await taoHang('TP-SUALENH', 'THANH_PHAM');
    tp2 = await taoHang('TP-SUALENH-2', 'THANH_PHAM');
  });

  it('US-QD-04 AC5 · lệnh từ kế hoạch: sửa ngày yêu cầu, ghi chú, tổ → lưu; sản phẩm và số lượng giữ đúng kế hoạch', async () => {
    const { tp: tpKH } = await taoThanhPhamCoBOM('SUALENH-KH');
    const kh = await keHoachDaDuyet(tpKH, 40);
    const lenh = await phatLenh({ keHoachId: kh.id, ngayYeuCau: '2026-12-01' });
    assert.equal(lenh.status, 201, lenh.body.message);

    const res = await suaLenh(lenh.body.id, { ngayYeuCau: '2026-12-15', ghiChu: 'Lùi hạn theo đại lý', toSanXuatId: dm.toComp });
    assert.equal(res.status, 200, res.body.message);
    assert.equal(new Date(res.body.ngayYeuCau).toLocaleDateString('en-CA'), '2026-12-15'); // JSON là giờ UTC → so theo ngày địa phương
    assert.deepEqual([res.body.ghiChu, res.body.toSanXuat.maTo, res.body.trangThai], ['Lùi hạn theo đại lý', 'TO-COMP', 'CHUA_THUC_HIEN']);
    assert.deepEqual(res.body.danhSachSanPham.map((d) => [d.sanPhamId, d.soLuongYeuCau]), [[tpKH, 40]]);
  });

  it('US-QD-04 AC6 · lệnh độc lập: đổi sản phẩm và số lượng → thay toàn bộ dòng, số đã làm = 0', async () => {
    const lenh = await lenhDocLap(tp, 10);
    const res = await suaLenh(lenh.id, { danhSachSanPham: [{ sanPhamId: tp, soLuongYeuCau: 25 }, { sanPhamId: tp2, soLuongYeuCau: 5 }] });
    assert.equal(res.status, 200, res.body.message);
    assert.deepEqual(res.body.danhSachSanPham.map((d) => [d.sanPhamId, d.soLuongYeuCau, d.soLuongDaLam]).sort((a, b) => a[0] - b[0]),
      [[tp, 25, 0], [tp2, 5, 0]].sort((a, b) => a[0] - b[0]));
  });

  it('US-QD-04 AC7 · lệnh đã báo tiến độ (Đang thực hiện) → đúng câu, lệnh không đổi', async () => {
    const lenh = await lenhDocLap(tp, 10);
    assert.equal((await capNhatTienDo(lenh.id, [{ sanPhamId: tp, soLuongDaLam: 3 }])).status, 200);
    const res = await suaLenh(lenh.id, { ghiChu: 'đổi', danhSachSanPham: [{ sanPhamId: tp, soLuongYeuCau: 99 }] });
    assert.equal(res.status, 400);
    assert.equal(res.body.message, `Lệnh ${lenh.maLenh} đã bắt đầu thực hiện — chỉ sửa được lệnh chưa thực hiện`);
    const sau = (await api().get(`/api/lenhsx/${lenh.id}`).set(auth(tk.QUAN_DOC))).body;
    assert.deepEqual([sau.ghiChu, soCuaDong(sau)[0].yeuCau], [lenh.ghiChu, 10]);
  });

  it('lệnh từ kế hoạch: gửi danh sách sản phẩm → đúng câu (sản phẩm theo kế hoạch)', async () => {
    const { tp: tpKH } = await taoThanhPhamCoBOM('SUALENH-KH2');
    const kh = await keHoachDaDuyet(tpKH, 12);
    const lenh = (await phatLenh({ keHoachId: kh.id })).body;
    const res = await suaLenh(lenh.id, { danhSachSanPham: [{ sanPhamId: tpKH, soLuongYeuCau: 50 }] });
    assert.equal(res.status, 400);
    assert.equal(res.body.message, `Lệnh ${lenh.maLenh} phát từ kế hoạch ${kh.maKeHoach} — sản phẩm và số lượng theo kế hoạch, không sửa ở lệnh`);
  });

  it('lệnh đã có phiếu QC (kể cả nháp) → không đổi sản phẩm được', async () => {
    const lenh = await lenhDocLap(tp, 10);
    assert.equal((await qcDauRa(lenh.id, tp, { kiem: 1, ketQua: 'CHO_KIEM_TRA' })).status, 201);
    const res = await suaLenh(lenh.id, { danhSachSanPham: [{ sanPhamId: tp2, soLuongYeuCau: 10 }] });
    assert.equal(res.status, 400);
    assert.equal(res.body.message, `Lệnh ${lenh.maLenh} đã có phiếu kiểm tra chất lượng — không đổi sản phẩm được`);
  });

  it('không đổi được kế hoạch của lệnh; sản phẩm là vật tư → đúng câu như khi phát lệnh', async () => {
    const lenh = await lenhDocLap(tp, 10);
    const { tp: tpKH } = await taoThanhPhamCoBOM('SUALENH-KH3');
    const kh = await keHoachDaDuyet(tpKH, 5);
    const doiKH = await suaLenh(lenh.id, { keHoachId: kh.id });
    assert.equal(doiKH.status, 400);
    assert.equal(doiKH.body.message, 'Không đổi được kế hoạch của lệnh — hãy xoá lệnh này và phát lệnh mới');

    const vt = await taoHang('VT-SUALENH');
    const res = await suaLenh(lenh.id, { danhSachSanPham: [{ sanPhamId: vt, soLuongYeuCau: 1 }] });
    assert.equal(res.status, 400);
    assert.equal(res.body.message, '[VT-SUALENH] Hàng thử VT-SUALENH là vật tư — lệnh sản xuất chỉ cho Thành phẩm / Bán thành phẩm');
  });

  it('Thủ kho sửa lệnh → 403; lệnh không tồn tại → 404', async () => {
    const lenh = await lenhDocLap(tp, 10);
    assert.equal((await suaLenh(lenh.id, { ghiChu: 'x' }, tk.THU_KHO)).status, 403);
    const res = await suaLenh(999999, { ghiChu: 'x' });
    assert.equal(res.status, 404);
    assert.equal(res.body.message, 'Không tìm thấy lệnh sản xuất');
  });
});
