// MOD-4 · Lưu nháp, sửa, xoá phiếu kiểm định — US-QC-05 (SRS Bước 3), chức năng F4.4 (PUT / DELETE /api/qaqc/:id).
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { api, auth } from './helpers/api.js';
import { tk, dangNhapTatCa, taoHang, lenhDaLam, xemLenh, qcDauRa, soCuaDong } from './helpers/sanXuat.js';

after(() => sequelize.close());
before(dangNhapTatCa);

const chon = (sql, replacements) => sequelize.query(sql, { type: QueryTypes.SELECT, replacements });
const suaQC = (id, than, token = tk.QA_QC) => api().put(`/api/qaqc/${id}`).set(auth(token)).send(than);
const xoaQC = (id, token = tk.QA_QC) => api().delete(`/api/qaqc/${id}`).set(auth(token));
const dauRa = (lenhSanXuatId, hangHoaId, ketQua, dong) => ({
  loaiKiemDinh: 'DAU_RA', hinhThucKiem: 'TOAN_BO', lenhSanXuatId, ketQua,
  danhSachKiemTra: [{ hangHoaId, soLuongKiemTra: 10, ...dong }],
});

describe('US-QC-05 · Lưu nháp, sửa và xoá phiếu kiểm định', () => {
  let tp;
  before(async () => { tp = await taoHang('TP-QC05', 'THANH_PHAM'); });

  it('US-QC-05 AC1 · lưu nháp gắn lệnh → lệnh không đổi; sửa nháp thành kết luận đạt 10 → lúc đó mới cộng, lệnh tự Hoàn thành', async () => {
    const lenh = await lenhDaLam(tp, 10, 10);
    const nhap = await qcDauRa(lenh.id, tp, { kiem: 10, ketQua: 'CHO_KIEM_TRA' });
    assert.equal(nhap.status, 201, nhap.body.message);
    let l = (await xemLenh(lenh.id)).body;
    assert.deepEqual([l.trangThai, soCuaDong(l)[0].dat], ['CHO_QC', 0], 'phiếu nháp chưa được cộng vào lệnh');

    const sua = await suaQC(nhap.body.id, dauRa(lenh.id, tp, 'DAT', { soLuongDat: 10 }));
    assert.equal(sua.status, 200, sua.body.message);
    assert.equal(sua.body.ketQua, 'DAT');
    l = (await xemLenh(lenh.id)).body;
    assert.deepEqual([l.trangThai, soCuaDong(l)[0].dat], ['HOAN_THANH', 10]);
  });

  it('US-QC-05 AC2 · xoá phiếu nháp → phiếu và dòng chi tiết mất hẳn, lệnh không đổi', async () => {
    const lenh = await lenhDaLam(tp, 10, 10);
    const nhap = await qcDauRa(lenh.id, tp, { kiem: 10, dat: 10, ketQua: 'CHO_KIEM_TRA' });
    assert.equal(nhap.status, 201, nhap.body.message);
    const truoc = soCuaDong((await xemLenh(lenh.id)).body);

    const res = await xoaQC(nhap.body.id);
    assert.equal(res.status, 200, res.body.message);
    assert.equal(res.body.message, `Đã xoá phiếu nháp ${nhap.body.maKiemTra}`);
    const [con] = await chon(`SELECT (SELECT COUNT(*) FROM dbo.KiemTraChatLuong WHERE Id = :id) AS phieu,
      (SELECT COUNT(*) FROM dbo.QC_ChiTiet WHERE kiemTraId = :id) AS dong`, { id: nhap.body.id });
    assert.deepEqual([con.phieu, con.dong], [0, 0]);
    const sau = (await xemLenh(lenh.id)).body;
    assert.deepEqual([sau.trangThai, soCuaDong(sau)], ['CHO_QC', truoc]);
  });

  it('US-QC-05 AC3 · xoá phiếu đã kết luận → đúng câu, phiếu vẫn còn, số của lệnh giữ nguyên', async () => {
    const lenh = await lenhDaLam(tp, 10, 10);
    const ketLuan = await qcDauRa(lenh.id, tp, { kiem: 4, dat: 4 });
    assert.equal(ketLuan.status, 201, ketLuan.body.message);

    const res = await xoaQC(ketLuan.body.id);
    assert.equal(res.status, 400);
    assert.equal(res.body.message, `Phiếu ${ketLuan.body.maKiemTra} đã kết luận — chỉ xoá được phiếu nháp (Chờ kiểm tra)`);
    assert.equal((await chon('SELECT COUNT(*) AS n FROM dbo.KiemTraChatLuong WHERE Id = :id', { id: ketLuan.body.id }))[0].n, 1);
    assert.equal(soCuaDong((await xemLenh(lenh.id)).body)[0].dat, 4);
  });

  it('US-QC-05 AC4 · sửa phiếu của lệnh đã Hoàn thành → đúng câu, phiếu không đổi', async () => {
    const lenh = await lenhDaLam(tp, 10, 10);
    const ketLuan = await qcDauRa(lenh.id, tp, { kiem: 10, dat: 10 });
    assert.equal(ketLuan.status, 201, ketLuan.body.message);
    assert.equal((await xemLenh(lenh.id)).body.trangThai, 'HOAN_THANH');

    const res = await suaQC(ketLuan.body.id, dauRa(lenh.id, tp, 'DUYET_MOT_PHAN', { soLuongDat: 8, soLuongHuy: 2 }));
    assert.equal(res.status, 400);
    assert.equal(res.body.message, `Lệnh ${lenh.maLenh} đã hoàn thành — không thêm / sửa kết quả QC được nữa`);
    const [dong] = await chon('SELECT soLuongDat, soLuongHuy FROM dbo.QC_ChiTiet WHERE kiemTraId = :id', { id: ketLuan.body.id });
    assert.deepEqual([Number(dong.soLuongDat), Number(dong.soLuongHuy)], [10, 0]);
  });

  it('xoá phiếu không tồn tại → 404', async () => {
    const res = await xoaQC(999999);
    assert.equal(res.status, 404);
    assert.equal(res.body.message, 'Không tìm thấy phiếu kiểm tra chất lượng');
  });

  it('Quản trị cũng xoá được phiếu nháp; xoá không động kho (nháp chưa bao giờ ghi kho)', async () => {
    const [truoc] = await chon('SELECT COUNT(*) AS n FROM dbo.TheKho');
    const vt = await taoHang('VT-QC05-NHAP');
    const nhap = await api().post('/api/qaqc').set(auth(tk.QA_QC)).send({
      loaiKiemDinh: 'DAU_VAO', ketQua: 'CHO_KIEM_TRA', danhSachKiemTra: [{ hangHoaId: vt, soLuongKiemTra: 5 }],
    });
    assert.equal(nhap.status, 201, nhap.body.message);
    assert.equal((await xoaQC(nhap.body.id, tk.ADMIN)).status, 200, 'Quản trị cũng xoá được phiếu nháp');
    assert.equal((await chon('SELECT COUNT(*) AS n FROM dbo.TheKho'))[0].n, truoc.n);
  });
});
