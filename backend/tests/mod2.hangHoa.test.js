// MOD-2 phần A · Hàng hoá + import giá vốn — mỗi ca mang mã AC của US-AD-04 (SRS Bước 3), chức năng F2.1, F2.2.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { docGiaVon } from '../controllers/hangHoaController.js';
import { docCSV, docBangGiaVon } from '../../frontend/src/utils/docCSV.js'; // bộ đọc CSV của giao diện (hàm thuần)
import { api, auth, dangNhap, TK } from './helpers/api.js';

after(() => sequelize.close());

const chon = (sql, replacements) => sequelize.query(sql, { type: QueryTypes.SELECT, replacements });
let tokenAdmin;

const HANG_MOI = { tenHangHoa: 'Vải simili thử', loaiHangHoa: 'VAT_TU', donViTinh: 'Met' };
async function taoHang(ma, them = {}) {
  const res = await api().post('/api/hanghoa').set(auth(tokenAdmin)).send({ maHangHoa: ma, ...HANG_MOI, ...them });
  assert.equal(res.status, 201, res.body.message);
  return res.body;
}

before(async () => { tokenAdmin = await dangNhap(TK.ADMIN); });

describe('US-AD-04 · Quản lý hàng hoá', () => {
  it('US-AD-04 AC1 · tạo hàng hoá mới → 201, đủ trường, mặc định không quy đổi', async () => {
    const hh = await taoHang('VT-999', { quyCach: 'Khổ 1,4 m', tonToiThieu: 50, giaVon: 30612.2449 });
    assert.equal(hh.maHangHoa, 'VT-999');
    assert.equal(hh.loaiHangHoa, 'VAT_TU');
    assert.equal(hh.tonToiThieu, 50);
    assert.equal(hh.giaVon, 30612.2449); // DECIMAL(18,4) giữ đủ 4 số lẻ, trả về kiểu số
    assert.equal(hh.kieuQuyDoi, 'KHONG');
    assert.ok(Number.isInteger(hh.id));
    // Đọc lại TỪ CSDL (không tin đối tượng trong bộ nhớ): mỗi giá trị nằm đúng cột của nó
    const [dong] = await chon('SELECT tonToiThieu, giaVon, heSoQuyDoi, quyCach FROM dbo.HangHoa WHERE Id = :id', { id: hh.id });
    assert.deepEqual([Number(dong.tonToiThieu), Number(dong.giaVon), Number(dong.heSoQuyDoi), dong.quyCach], [50, 30612.2449, 0, 'Khổ 1,4 m']);
  });

  it('US-AD-04 AC1 · quy đổi cố định: đủ đơn vị mua + hệ số thì lưu; thiếu hệ số → 400', async () => {
    const ok = await taoHang('VT-QD1', { kieuQuyDoi: 'CO_DINH', donViMua: 'Cuộn', heSoQuyDoi: 50 });
    assert.deepEqual([ok.kieuQuyDoi, ok.donViMua, ok.heSoQuyDoi], ['CO_DINH', 'Cuộn', 50]);
    const thieu = await api().post('/api/hanghoa').set(auth(tokenAdmin))
      .send({ maHangHoa: 'VT-QD2', ...HANG_MOI, kieuQuyDoi: 'CO_DINH', donViMua: 'Cuộn' });
    assert.equal(thieu.status, 400);
    assert.match(thieu.body.message, /hệ số lớn hơn 0/);
  });

  it('US-AD-04 AC3 · trùng mã (kể cả khác chữ hoa) → 400 "Mã hàng hoá đã tồn tại"', async () => {
    for (const ma of ['GT01-10004', 'gt01-10004']) {
      const res = await api().post('/api/hanghoa').set(auth(tokenAdmin)).send({ maHangHoa: ma, ...HANG_MOI });
      assert.equal(res.status, 400);
      assert.equal(res.body.message, 'Mã hàng hoá đã tồn tại');
    }
  });

  it('US-AD-04 AC3 · thiếu tên / loại lạ / số âm → 400 kèm lý do từng ô', async () => {
    const sai = [
      [{ maHangHoa: 'X1', tenHangHoa: '  ', loaiHangHoa: 'VAT_TU', donViTinh: 'Cái' }, /Tên hàng hoá không được để trống/],
      [{ maHangHoa: 'X2', tenHangHoa: 'A', loaiHangHoa: 'MAY_MOC', donViTinh: 'Cái' }, /Loại hàng hoá phải là/],
      [{ maHangHoa: 'X3', tenHangHoa: 'A', loaiHangHoa: 'VAT_TU', donViTinh: 'Cái', giaVon: -1 }, /Giá vốn phải là số không âm/],
    ];
    for (const [than, mau] of sai) {
      const res = await api().post('/api/hanghoa').set(auth(tokenAdmin)).send(than);
      assert.equal(res.status, 400);
      assert.match(res.body.message, mau);
    }
  });

  it('sửa hàng hoá: đổi tên, loại, tồn tối thiểu; KHÔNG đổi được mã; bỏ quy đổi thì xoá đơn vị mua', async () => {
    const hh = await taoHang('VT-SUA', { kieuQuyDoi: 'BIEN_THIEN', donViMua: 'Cuộn' });
    const res = await api().put(`/api/hanghoa/${hh.id}`).set(auth(tokenAdmin))
      .send({ maHangHoa: 'VT-SUA', tenHangHoa: 'Đã đổi tên', tonToiThieu: 12.5, kieuQuyDoi: 'KHONG' });
    assert.equal(res.status, 200);
    assert.equal(res.body.tenHangHoa, 'Đã đổi tên');
    assert.equal(res.body.tonToiThieu, 12.5);
    assert.deepEqual([res.body.kieuQuyDoi, res.body.donViMua], ['KHONG', '']);

    const doiMa = await api().put(`/api/hanghoa/${hh.id}`).set(auth(tokenAdmin)).send({ maHangHoa: 'VT-KHAC' });
    assert.equal(doiMa.status, 400);
    assert.match(doiMa.body.message, /Không đổi được mã hàng hoá/);
    const khongCo = await api().put('/api/hanghoa/999999').set(auth(tokenAdmin)).send({ tenHangHoa: 'X' });
    assert.equal(khongCo.status, 404);
  });

  it('US-AD-04 AC4 · đang nằm trong BOM → không xoá được', async () => {
    const [hh] = await chon("SELECT Id AS id FROM dbo.HangHoa WHERE maHangHoa = 'GT01-10004'"); // thành phẩm có BOM
    const res = await api().delete(`/api/hanghoa/${hh.id}`).set(auth(tokenAdmin));
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Không thể xóa: hàng hoá đang được dùng trong BOM');
  });

  it('US-AD-04 AC4 · còn tồn kho → không xoá được; tồn về 0 (chưa có chứng từ) → xoá được', async () => {
    const hh = await taoHang('VT-TON');
    await chon('INSERT dbo.TonKho (hangHoaId, soLuong) VALUES (:id, 5); SELECT 1 AS ok', { id: hh.id });
    const conTon = await api().delete(`/api/hanghoa/${hh.id}`).set(auth(tokenAdmin));
    assert.equal(conTon.status, 400);
    assert.equal(conTon.body.message, 'Không thể xóa: hàng hoá đang có tồn kho. Hãy xuất hết tồn kho trước.');

    await chon('UPDATE dbo.TonKho SET soLuong = 0 WHERE hangHoaId = :id; SELECT 1 AS ok', { id: hh.id });
    const xoa = await api().delete(`/api/hanghoa/${hh.id}`).set(auth(tokenAdmin));
    assert.equal(xoa.status, 200);
    const [{ con }] = await chon('SELECT COUNT(*) AS con FROM dbo.HangHoa WHERE Id = :id', { id: hh.id });
    assert.equal(con, 0);
  });

  it('US-AD-04 AC4 · đã có chứng từ (dòng phiếu kho) → CSDL chặn, báo không xoá được 🔧', async () => {
    const hh = await taoHang('VT-CT');
    await chon(`INSERT dbo.PhieuNhapXuat_ChiTiet (phieuId, hangHoaId, soLuong, donGia)
                VALUES ((SELECT MIN(Id) FROM dbo.PhieuNhapXuat), :id, 1, 1000); SELECT 1 AS ok`, { id: hh.id });
    const res = await api().delete(`/api/hanghoa/${hh.id}`).set(auth(tokenAdmin));
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Mặt hàng đã có chứng từ, không xoá được');
  });
});

describe('F2.1 · Danh sách, tìm kiếm, phân trang', () => {
  it('có ?page → { data, total, page, pages }; không có → mảng (cho ô chọn)', async () => {
    const token = await dangNhap(TK.QA_QC); // mọi vai trò đều xem được
    const trang = await api().get('/api/hanghoa?page=1&limit=5').set(auth(token));
    assert.equal(trang.status, 200);
    assert.equal(trang.body.data.length, 5);
    assert.equal(trang.body.page, 1);
    assert.equal(trang.body.pages, Math.ceil(trang.body.total / 5));
    const mang = await api().get('/api/hanghoa').set(auth(token));
    assert.ok(Array.isArray(mang.body));
    assert.equal(mang.body.length, trang.body.total);
  });

  it('tìm theo tên có dấu, không phân biệt hoa thường; lọc theo loại', async () => {
    const res = await api().get('/api/hanghoa').query({ keyword: 'LƯNG GHẾ', loaiHangHoa: 'THANH_PHAM' }).set(auth(tokenAdmin));
    assert.ok(res.body.length >= 2);
    assert.ok(res.body.every((h) => /lưng ghế/i.test(h.tenHangHoa) && h.loaiHangHoa === 'THANH_PHAM'));
  });

  it('từ khoá có ký tự đặc biệt của LIKE (%, _, [) được hiểu là chữ thường, không khớp bừa', async () => {
    for (const tuKhoa of ['%', '_', '[']) {
      const res = await api().get('/api/hanghoa').query({ keyword: tuKhoa }).set(auth(tokenAdmin));
      assert.equal(res.status, 200);
      assert.equal(res.body.length, 0, `"${tuKhoa}" khớp ${res.body.length} mặt hàng`);
    }
  });
});

describe('US-AD-04 · Import giá vốn định mức từ CSV (F2.2)', () => {
  it('US-AD-04 AC2 · file có mã không tồn tại → cập nhật các mã có, liệt kê mã không tìm thấy', async () => {
    const csv = 'maHangHoa,giaVon,ghiChu\nGT05-50001,72000,Keo\nGT01-10004,0,Thành phẩm\n'
      + 'KHONG-CO-1,1000,\nKHONG-CO-2,1000,\nKHONG-CO-3,1000,\n';
    const { items, loiDong } = docBangGiaVon(csv);
    assert.equal(loiDong.length, 0);
    const res = await api().post('/api/hanghoa/import-gia').set(auth(tokenAdmin)).send({ items });
    assert.equal(res.status, 200);
    assert.equal(res.body.message, 'Đã cập nhật 2 mã hàng.');
    assert.deepEqual(res.body.notFound, ['KHONG-CO-1', 'KHONG-CO-2', 'KHONG-CO-3']);
    const [hh] = await chon("SELECT giaVon FROM dbo.HangHoa WHERE maHangHoa = 'GT05-50001'");
    assert.equal(Number(hh.giaVon), 72000);
  });

  it('US-AD-04 AC5 · dòng giá âm / chữ / "15.000" / thiếu mã / mã lặp → liệt kê lỗi kèm số dòng, dòng đúng vẫn ghi', async () => {
    const csv = [
      'maHangHoa,giaVon,ghiChu',
      'GT05-50001,-5,Giá âm',            // dòng 2
      'GT05-50001,abc,Chữ',              // dòng 3
      'GT01-10004,15.000,Dấu chấm nghìn', // dòng 4
      ',1000,Thiếu mã',                  // dòng 5
      'GT01-10014,45000,"Lưng ghế, size lớn"', // dòng 6 — đúng, ghi chú có dấu phẩy trong ngoặc kép
      'GT01-10014,46000,Lặp mã',          // dòng 7
    ].join('\r\n');
    const { items } = docBangGiaVon(csv);
    const res = await api().post('/api/hanghoa/import-gia').set(auth(tokenAdmin)).send({ items });
    assert.equal(res.status, 200);
    assert.equal(res.body.updated, 1);
    assert.deepEqual(res.body.dongLoi.map((l) => l.dong), [2, 3, 4, 5, 7]);
    assert.match(res.body.dongLoi[0].lyDo, /không được âm/);
    assert.match(res.body.dongLoi[1].lyDo, /không phải số/);
    assert.match(res.body.dongLoi[2].lyDo, /phân cách hàng nghìn/);
    assert.match(res.body.dongLoi[3].lyDo, /Thiếu mã/);
    assert.match(res.body.dongLoi[4].lyDo, /lặp lại \(đã có ở dòng 6\)/);
    const [hh] = await chon("SELECT giaVon FROM dbo.HangHoa WHERE maHangHoa = 'GT01-10014'");
    assert.equal(Number(hh.giaVon), 45000);
  });

  it('US-AD-04 AC5 · gọi thẳng API (bỏ qua giao diện) với dữ liệu sai → máy chủ vẫn tự kiểm', async () => {
    const res = await api().post('/api/hanghoa/import-gia').set(auth(tokenAdmin))
      .send({ items: [{ maHangHoa: 'GT05-50001', giaVon: -100 }, { maHangHoa: 'GT05-50001', giaVon: 'NaN' }] });
    assert.equal(res.body.updated, 0);
    assert.equal(res.body.dongLoi.length, 2);
    const rong = await api().post('/api/hanghoa/import-gia').set(auth(tokenAdmin)).send({ items: [] });
    assert.equal(rong.status, 400);
  });

  it('docGiaVon · số thường, số lẻ 4 chữ số, số kiểu JSON', () => {
    assert.deepEqual(docGiaVon('15000'), { gia: 15000 });
    assert.deepEqual(docGiaVon('30612.2449'), { gia: 30612.2449 });
    assert.deepEqual(docGiaVon(1250.5), { gia: 1250.5 });
    assert.ok(docGiaVon('1.250.000').loi);
    assert.ok(docGiaVon('').loi);
  });
});

describe('US-AD-04 AC5 · Bộ đọc CSV chuẩn RFC 4180 (frontend/src/utils/docCSV.js)', () => {
  it('ô có dấu phẩy / ngoặc kép kép / xuống dòng trong ngoặc kép → đúng cột, đúng số dòng', () => {
    const banGhi = docCSV('ma,gia,ghiChu\r\nA,1,"có, dấu phẩy"\r\nB,2,"nói ""xin chào"""\r\nC,3,"hai\ndòng"\r\nD,4,x\r\n');
    assert.deepEqual(banGhi.map((b) => b.cot), [
      ['ma', 'gia', 'ghiChu'], ['A', '1', 'có, dấu phẩy'], ['B', '2', 'nói "xin chào"'], ['C', '3', 'hai\ndòng'], ['D', '4', 'x'],
    ]);
    assert.deepEqual(banGhi.map((b) => b.dong), [1, 2, 3, 4, 6]); // bản ghi C chiếm dòng 4–5 → D ở dòng 6
  });

  it('bỏ BOM đầu file, bỏ dòng trống, tự nhận dấu phân cách ";" của Excel tiếng Việt', () => {
    const { items, loiFile } = docBangGiaVon('﻿maHangHoa;giaVon\n\nVT001;15000\n');
    assert.equal(loiFile, null);
    assert.deepEqual(items, [{ dong: 3, maHangHoa: 'VT001', giaVon: '15000' }]);
  });

  it('thiếu cột bắt buộc → báo lỗi cả file', () => {
    assert.match(docBangGiaVon('ma,gia\nVT001,1\n').loiFile, /thiếu cột maHangHoa hoặc giaVon/);
  });
});

describe('Phân quyền MOD-2 hàng hoá — gọi thẳng API bằng vai trò sai (K7)', () => {
  it('3 vai trò không phải Quản trị: XEM được, nhưng thêm / sửa / xoá / import → 403', async () => {
    for (const email of [TK.THU_KHO, TK.QUAN_DOC, TK.QA_QC]) {
      const token = await dangNhap(email);
      assert.equal((await api().get('/api/hanghoa').set(auth(token))).status, 200);
      for (const [pt, url] of [['post', '/api/hanghoa'], ['put', '/api/hanghoa/1'], ['delete', '/api/hanghoa/1'], ['post', '/api/hanghoa/import-gia']]) {
        const res = await api()[pt](url).set(auth(token)).send({ maHangHoa: 'X', ...HANG_MOI, items: [{ maHangHoa: 'GT05-50001', giaVon: 1 }] });
        assert.equal(res.status, 403, `${email} ${pt.toUpperCase()} ${url} → ${res.status}`);
      }
    }
  });

  it('chưa đăng nhập → 401', async () => {
    assert.equal((await api().get('/api/hanghoa')).status, 401);
  });
});
