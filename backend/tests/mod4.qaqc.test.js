// MOD-4 · Phiếu kiểm tra chất lượng + đồng bộ vào lệnh — US-QC-01, QC-02, QC-03 (SRS Bước 3), chức năng F4.4, F4.5.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { KiemTraChatLuong, QCChiTiet } from '../models/SanXuatQC.js';
import { khoaLenh, dongBoKetQuaQC } from '../services/dongBoQC.js';
import { api, auth } from './helpers/api.js';
import {
  tk, dangNhapTatCa, taoHang, nhapTon, taoThanhPhamCoBOM, keHoachDaDuyet, phatLenh, capNhatTienDo,
  xemLenh, lenhDaLam, qcDauRa, daCamKet, soCuaDong,
} from './helpers/sanXuat.js';

after(() => sequelize.close());
before(dangNhapTatCa);

const chon = (sql, replacements) => sequelize.query(sql, { type: QueryTypes.SELECT, replacements });
const lapQC = (than, token = tk.QA_QC) => api().post('/api/qaqc').set(auth(token)).send(than);
const suaQC = (id, than, token = tk.QA_QC) => api().put(`/api/qaqc/${id}`).set(auth(token)).send(than);
const dauVao = (hangHoaId, dong, them = {}) => ({
  loaiKiemDinh: 'DAU_VAO', hinhThucKiem: 'XAC_SUAT', ketQua: 'DAT', ...them,
  danhSachKiemTra: [{ hangHoaId, soLuongLo: 50, soLuongKiemTra: 50, soLuongDat: 50, ...dong }],
});
const anhChupKho = async (hangHoaId) => ({
  ton: (await chon('SELECT soLuong, giaTriTon FROM dbo.TonKho WHERE hangHoaId = :id', { id: hangHoaId }))[0],
  soDongTheKho: (await chon('SELECT COUNT(*) AS n FROM dbo.TheKho WHERE hangHoaId = :id', { id: hangHoaId }))[0].n,
});
const taoPhieuDeNghi = async (maPhieu, loaiPhieu, trangThai) => (await chon(`
  INSERT dbo.PhieuDeNghi (maPhieu, loaiPhieu, trangThai, nguoiTao, toSanXuatId, khoXuatId) OUTPUT INSERTED.Id AS id
  VALUES (:maPhieu, :loaiPhieu, :trangThai, 3, (SELECT Id FROM dbo.ToSanXuat WHERE maTo = 'TO-MAY'),
          (SELECT Id FROM dbo.Kho WHERE maKho = 'KHO-DA'))`, { maPhieu, loaiPhieu, trangThai }))[0].id;

describe('US-QC-01 · Kiểm tra chất lượng đầu vào', () => {
  let nep;
  before(async () => {
    nep = await taoHang('VT-QC01-NEP');
    await nhapTon(nep, 500);
  });

  it('US-QC-01 AC1 · kiểm xác suất lô 500, mẫu 50: đạt 48, huỷ 2, duyệt một phần → lưu, số lỗi máy chủ tự tính = 2, kho không đổi', async () => {
    const truoc = await anhChupKho(nep);
    const res = await lapQC(dauVao(nep, { soLuongLo: 500, soLuongDat: 48, soLuongHuy: 2, soLuongLoi: 99 }, { ketQua: 'DUYET_MOT_PHAN' }));
    assert.equal(res.status, 201, res.body.message);
    assert.match(res.body.maKiemTra, /^QC-\d{3,}$/);
    assert.equal(res.body.nguoiKiem.hoTen, 'Nhân viên QC');
    assert.equal(res.body.hinhThucKiem, 'XAC_SUAT');
    const d = res.body.danhSachKiemTra[0];
    assert.deepEqual([d.hangHoa.maHangHoa, d.soLuongLo, d.soLuongKiemTra, d.soLuongDat, d.soLuongHuy, d.soLuongLoi],
      ['VT-QC01-NEP', 500, 50, 48, 2, 2]);
    assert.deepEqual(await anhChupKho(nep), truoc, 'phiếu đầu vào không động kho');
  });

  it('kiểm toàn bộ: cỡ lô do máy chủ đặt = số kiểm (bỏ số trình duyệt gửi)', async () => {
    const res = await lapQC(dauVao(nep, { soLuongLo: 7, soLuongKiemTra: 20, soLuongDat: 20 }, { hinhThucKiem: 'TOAN_BO' }));
    assert.equal(res.status, 201, res.body.message);
    assert.equal(res.body.danhSachKiemTra[0].soLuongLo, 20);
  });

  it('US-QC-01 AC2 · phiếu nháp Chờ kiểm tra được để trống số đạt / lỗi', async () => {
    const res = await lapQC({
      loaiKiemDinh: 'DAU_VAO', ketQua: 'CHO_KIEM_TRA',
      danhSachKiemTra: [{ hangHoaId: nep, soLuongKiemTra: 50 }],
    });
    assert.equal(res.status, 201, res.body.message);
    assert.equal(res.body.ketQua, 'CHO_KIEM_TRA');
    assert.deepEqual([res.body.danhSachKiemTra[0].soLuongDat, res.body.danhSachKiemTra[0].soLuongLoi], [0, 0]);
  });

  it('US-QC-01 AC3 · kết luận Đạt mà 45 + 0 + 2 ≠ 50 → đúng câu, không lưu', async () => {
    const truoc = (await chon('SELECT COUNT(*) AS n FROM dbo.KiemTraChatLuong'))[0].n;
    const res = await lapQC(dauVao(nep, { soLuongDat: 45, soLuongHuy: 2 }));
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Dòng 1: đạt (45) + sửa lại (0) + huỷ (2) phải bằng số kiểm tra (50)');
    assert.equal((await chon('SELECT COUNT(*) AS n FROM dbo.KiemTraChatLuong'))[0].n, truoc);
  });

  it('US-QC-01 AC4 · kiểm xác suất, cỡ lô 30 < mẫu 50 → đúng câu', async () => {
    const res = await lapQC(dauVao(nep, { soLuongLo: 30 }));
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Dòng 1: cỡ lô (30) phải lớn hơn hoặc bằng số mẫu kiểm (50)');
  });

  it('US-QC-01 AC5 · phiếu đầu vào gắn lệnh sản xuất → đúng câu', async () => {
    const tp = await taoHang('TP-QC01', 'THANH_PHAM');
    const lenh = await lenhDaLam(tp, 5, 5);
    const res = await lapQC(dauVao(nep, {}, { lenhSanXuatId: lenh.id }));
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Chỉ phiếu kiểm ĐẦU RA mới gắn được với lệnh sản xuất');
  });

  it('dữ liệu sai: danh sách rỗng, loại lạ, trả NCC, nhà cung cấp ở phiếu đầu vào → 400', async () => {
    assert.match((await lapQC({ loaiKiemDinh: 'DAU_VAO', danhSachKiemTra: [] })).body.message, /Danh sách kiểm tra không được để trống/);
    assert.match((await lapQC(dauVao(nep, {}, { loaiKiemDinh: 'LUNG_TUNG' }))).body.message, /Loại kiểm định không hợp lệ/);
    assert.equal((await lapQC(dauVao(nep, { soLuongDat: 45, soLuongTraNCC: 5 }))).body.message,
      'Dòng 1: chỉ phiếu xử lý hàng trả lại mới ghi được trả nhà cung cấp');
    assert.equal((await lapQC(dauVao(nep, {}, { nhaCungCapId: 1 }))).body.message, 'Chỉ phiếu xử lý hàng trả lại mới chọn nhà cung cấp');
    assert.match((await lapQC(dauVao(nep, { soLuongDat: 49.5 }))).body.message, /Số lượng đạt phải là số nguyên/);
  });

  it('phân quyền + danh sách: chỉ Quản trị, QA/QC · lọc loại / kết quả · phân trang · khoảng ngày ngược → 400', async () => {
    for (const vaiTro of ['QUAN_DOC', 'THU_KHO']) {
      assert.equal((await lapQC(dauVao(nep, {}), tk[vaiTro])).status, 403, vaiTro);
      assert.equal((await api().get('/api/qaqc').set(auth(tk[vaiTro]))).status, 403, vaiTro);
    }
    const nhap = await api().get('/api/qaqc?loaiKiemDinh=DAU_VAO&ketQua=CHO_KIEM_TRA').set(auth(tk.ADMIN));
    assert.equal(nhap.status, 200);
    assert.ok(nhap.body.length >= 1 && nhap.body.every((p) => p.loaiKiemDinh === 'DAU_VAO' && p.ketQua === 'CHO_KIEM_TRA'));
    const trang = await api().get('/api/qaqc?page=1&limit=2').set(auth(tk.QA_QC));
    assert.deepEqual([trang.body.data.length, trang.body.page, trang.body.pages], [2, 1, Math.ceil(trang.body.total / 2)]);
    assert.equal((await api().get('/api/qaqc?fromDate=2026-10-10&toDate=2026-10-01').set(auth(tk.QA_QC))).status, 400);
  });
});

describe('US-QC-02 · Kiểm hàng xuất kho cho sản xuất', () => {
  let vai, pdnx, choDuyet, pdnn;
  before(async () => {
    vai = await taoHang('VT-QC02-VAI', 'VAT_TU', 'Met');
    await nhapTon(vai, 200);
    // Phiếu đề nghị làm ở MOD-5 — ở đây chèn thẳng CSDL kiểm thử
    pdnx = await taoPhieuDeNghi('PDNX-T901', 'XUAT_NVL', 'DA_DUYET');
    choDuyet = await taoPhieuDeNghi('PDNX-T902', 'XUAT_NVL', 'CHO_DUYET');
    pdnn = await taoPhieuDeNghi('PDNN-T903', 'NHAP_NVL', 'DA_DUYET');
  });
  const xuatKho = (phieuDeNghiId) => ({
    loaiKiemDinh: 'XUAT_KHO', hinhThucKiem: 'XAC_SUAT', ketQua: 'DAT', phieuDeNghiId,
    danhSachKiemTra: [{ hangHoaId: vai, soLuongLo: 45, soLuongKiemTra: 10, soLuongDat: 10 }],
  });

  it('US-QC-02 AC1 · PDNX đã duyệt, kiểm mẫu 10/45 m, Đạt → lưu, gắn đúng phiếu, tồn kho không đổi', async () => {
    const truoc = await anhChupKho(vai);
    const res = await lapQC(xuatKho(pdnx));
    assert.equal(res.status, 201, res.body.message);
    assert.equal(res.body.phieuDeNghi.maPhieu, 'PDNX-T901');
    assert.deepEqual(await anhChupKho(vai), truoc);
  });

  it('US-QC-02 AC2 · không chọn phiếu đề nghị → đúng câu', async () => {
    const res = await lapQC(xuatKho(undefined));
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Phiếu kiểm hàng xuất kho phải chọn phiếu Xuất NVL');
  });

  it('US-QC-02 AC3 · phiếu không phải Xuất NVL / còn Chờ duyệt → đúng câu', async () => {
    for (const id of [pdnn, 999999]) assert.equal((await lapQC(xuatKho(id))).body.message, 'Phiếu được kiểm phải là phiếu Xuất NVL');
    assert.equal((await lapQC(xuatKho(choDuyet))).body.message, 'Phiếu PDNX-T902 chưa được duyệt xuất');
    // Phiếu đầu vào không được gắn phiếu đề nghị
    assert.equal((await lapQC(dauVao(vai, {}, { phieuDeNghiId: pdnx }))).body.message,
      'Chỉ phiếu kiểm hàng xuất kho hoặc xử lý hàng trả lại mới gắn được phiếu đề nghị');
  });
});

describe('US-QC-03 · Nghiệm thu lệnh sản xuất (QC đầu ra)', () => {
  let sp, kh, lenh, phieu1;
  before(async () => {
    sp = await taoThanhPhamCoBOM('QC03');
    kh = await keHoachDaDuyet(sp.tp, 30);
    lenh = (await phatLenh({ keHoachId: kh.id })).body;
    assert.equal((await capNhatTienDo(lenh.id, [{ sanPhamId: sp.tp, soLuongDaLam: 30 }])).body.trangThai, 'CHO_QC');
  });

  it('US-QC-03 AC1 · lệnh làm 30: đạt 25, sửa lại 3, huỷ 2 → lệnh ghi 25 / 2 / 3, VẪN Chờ QC', async () => {
    const res = await qcDauRa(lenh.id, sp.tp, { kiem: 30, dat: 25, sua: 3, huy: 2 });
    assert.equal(res.status, 201, res.body.message);
    phieu1 = res.body;
    assert.equal(res.body.lenhSanXuat.maLenh, lenh.maLenh);
    const l = (await xemLenh(lenh.id)).body;
    assert.equal(l.trangThai, 'CHO_QC');
    assert.deepEqual(soCuaDong(l), [{ yeuCau: 30, daLam: 30, dat: 25, huy: 2, suaLai: 3 }]);
    assert.equal(await daCamKet(sp.tp, sp.maVatTu), 15, 'chưa hoàn thành → vật tư vẫn giữ chỗ');
  });

  it('US-QC-03 AC2 · kiểm lại 3 cái đã sửa: đạt 3 → 28 + 2 = 30 → TỰ Hoàn thành; kế hoạch Hoàn thành, thôi giữ chỗ', async () => {
    const res = await qcDauRa(lenh.id, sp.tp, { kiem: 3, dat: 3 });
    assert.equal(res.status, 201, res.body.message);
    const l = (await xemLenh(lenh.id)).body;
    assert.equal(l.trangThai, 'HOAN_THANH');
    // Hàng sửa lại kiểm 2 lần nhưng chỉ tính MỘT lần vào đạt; không còn "đang sửa"
    assert.deepEqual(soCuaDong(l), [{ yeuCau: 30, daLam: 30, dat: 28, huy: 2, suaLai: 0 }]);
    assert.equal(l.keHoach.trangThai, 'HOAN_THANH');
    assert.equal(await daCamKet(sp.tp, sp.maVatTu), 0);
  });

  it('lệnh đã Hoàn thành → khoá: không thêm phiếu mới, không sửa phiếu cũ gắn lệnh đó', async () => {
    const moi = await qcDauRa(lenh.id, sp.tp, { kiem: 1, dat: 1 });
    assert.equal(moi.status, 400);
    assert.equal(moi.body.message, `Lệnh ${lenh.maLenh} đã hoàn thành — không thêm / sửa kết quả QC được nữa`);
    const sua = await suaQC(phieu1.id, {
      loaiKiemDinh: 'DAU_RA', ketQua: 'DAT', lenhSanXuatId: lenh.id,
      danhSachKiemTra: [{ hangHoaId: sp.tp, soLuongKiemTra: 30, soLuongDat: 30 }],
    });
    assert.equal(sua.status, 400);
  });

  it('US-QC-03 AC3 · đã kết luận mà đạt + sửa + huỷ ≠ số kiểm → đúng câu', async () => {
    const l = await lenhDaLam(sp.tp, 10, 10);
    const res = await qcDauRa(l.id, sp.tp, { kiem: 10, dat: 6, sua: 1, huy: 1 });
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Dòng 1: đạt (6) + sửa lại (1) + huỷ (1) phải bằng số kiểm tra (10)');
  });

  it('US-QC-03 AC4 · lệnh không tồn tại → đúng câu', async () => {
    const res = await qcDauRa(999999, sp.tp, { kiem: 1, dat: 1 });
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Không tìm thấy lệnh sản xuất được tham chiếu');
  });

  it('US-QC-03 AC5 🔧 · phiếu NHÁP đã gõ sẵn đạt 30 → lệnh KHÔNG đổi; kết luận phiếu đó (sửa) → lệnh mới Hoàn thành', async () => {
    const l = await lenhDaLam(sp.tp, 30, 30);
    const nhap = await qcDauRa(l.id, sp.tp, { kiem: 30, dat: 30, ketQua: 'CHO_KIEM_TRA' });
    assert.equal(nhap.status, 201, nhap.body.message);
    const truoc = (await xemLenh(l.id)).body;
    assert.equal(truoc.trangThai, 'CHO_QC');
    assert.equal(truoc.danhSachSanPham[0].soLuongDat, 0);

    const ketLuan = await suaQC(nhap.body.id, {
      loaiKiemDinh: 'DAU_RA', ketQua: 'DAT', lenhSanXuatId: l.id,
      danhSachKiemTra: [{ hangHoaId: sp.tp, soLuongKiemTra: 30, soLuongDat: 30 }],
    });
    assert.equal(ketLuan.status, 200, ketLuan.body.message);
    assert.equal(ketLuan.body.maKiemTra, nhap.body.maKiemTra);
    assert.equal(ketLuan.body.nguoiKiem.hoTen, 'Nhân viên QC');
    assert.equal((await xemLenh(l.id)).body.trangThai, 'HOAN_THANH');
  });

  it('mặt hàng không thuộc lệnh → 400 (bản gốc âm thầm bỏ qua dòng đó)', async () => {
    const l = await lenhDaLam(sp.tp, 5, 5);
    const res = await qcDauRa(l.id, sp.vt, { kiem: 5, dat: 5 });
    assert.equal(res.status, 400);
    assert.equal(res.body.message, `Dòng 1: [VT-QC03] Hàng thử VT-QC03 không thuộc lệnh ${l.maLenh}`);
  });

  it('QC không vượt số tổ đã làm: làm 10, QC đạt 15 → lệnh ghi đạt 10, vẫn Đang thực hiện (chưa làm đủ 30)', async () => {
    const l = await lenhDaLam(sp.tp, 30, 10);
    assert.equal((await qcDauRa(l.id, sp.tp, { kiem: 15, dat: 15 })).status, 201);
    const sau = (await xemLenh(l.id)).body;
    assert.equal(sau.trangThai, 'DANG_THUC_HIEN');
    assert.deepEqual(soCuaDong(sau), [{ yeuCau: 30, daLam: 10, dat: 10, huy: 0, suaLai: 0 }]);
  });

  it('sửa phiếu chuyển sang lệnh khác → cả lệnh cũ lẫn lệnh mới được tính lại', async () => {
    const a = await lenhDaLam(sp.tp, 8, 8);
    const b = await lenhDaLam(sp.tp, 8, 8);
    const p = (await qcDauRa(a.id, sp.tp, { kiem: 8, dat: 5, sua: 3 })).body;
    assert.equal((await xemLenh(a.id)).body.danhSachSanPham[0].soLuongDat, 5);
    const res = await suaQC(p.id, {
      loaiKiemDinh: 'DAU_RA', ketQua: 'DUYET_MOT_PHAN', lenhSanXuatId: b.id,
      danhSachKiemTra: [{ hangHoaId: sp.tp, soLuongKiemTra: 8, soLuongDat: 5, soLuongSuaLai: 3 }],
    });
    assert.equal(res.status, 200, res.body.message);
    assert.deepEqual(soCuaDong((await xemLenh(a.id)).body), [{ yeuCau: 8, daLam: 8, dat: 0, huy: 0, suaLai: 0 }]);
    assert.deepEqual(soCuaDong((await xemLenh(b.id)).body), [{ yeuCau: 8, daLam: 8, dat: 5, huy: 0, suaLai: 3 }]);
  });
});

describe('F4.5 · Hai phiếu QC cùng lúc cho một lệnh', () => {
  it('A đang ghi phiếu đạt 15 (giữ khoá lệnh) thì B gửi phiếu đạt 15 → B chờ A xong rồi mới cộng: lệnh 30/30 Hoàn thành', async () => {
    const tp = await taoHang('TP-QC-DONGTHOI', 'THANH_PHAM');
    const l = await lenhDaLam(tp, 30, 30);
    const t0 = await sequelize.transaction();
    let batDau;
    try {
      await khoaLenh(l.id, t0);                                   // người A
      const phieuA = await KiemTraChatLuong.create({
        maKiemTra: 'QC-T-DONGTHOI', loaiKiemDinh: 'DAU_RA', ketQua: 'DAT', nguoiKiemId: 4, lenhSanXuatId: l.id,
      }, { transaction: t0 });
      await QCChiTiet.create({ kiemTraId: phieuA.id, hangHoaId: tp, soLuongKiemTra: 15, soLuongDat: 15 }, { transaction: t0 });
      batDau = Date.now();
      const phanHoiB = qcDauRa(l.id, tp, { kiem: 15, dat: 15 }).then((r) => r); // người B (qua API)
      await new Promise((r) => setTimeout(r, 500));
      await dongBoKetQuaQC(l.id, t0);
      await t0.commit();
      const resB = await phanHoiB;
      assert.equal(resB.status, 201, resB.body.message);
      assert.ok(Date.now() - batDau >= 450, 'B phải chờ A nhả khoá');
    } catch (err) {
      if (!t0.finished) await t0.rollback();
      throw err;
    }
    const sau = (await xemLenh(l.id)).body;
    assert.equal(sau.trangThai, 'HOAN_THANH');
    assert.equal(sau.danhSachSanPham[0].soLuongDat, 30);
  });
});
