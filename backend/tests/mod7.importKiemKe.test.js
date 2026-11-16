// Bổ sung 16/11 · Import Excel (hàng hoá, BOM) và kiểm kê / điều chỉnh tồn kho — US-AD-07, US-QD-07, US-TK-06 (chức năng F2.6, F3.6, F5.8).
// Chỉ dùng mã hàng TỰ TẠO (tiền tố IMP-) — không đụng tồn / BOM của dữ liệu mẫu mà các file kiểm thử khác đang so.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { QueryTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { docSoFile } from '../utils/docFile.js';
import { api, auth, dangNhap, TK } from './helpers/api.js';

after(() => sequelize.close());

const chon = (sql, replacements) => sequelize.query(sql, { type: QueryTypes.SELECT, replacements });
const tk = {};
const gui = (vaiTro, url, than) => api().post(url).set(auth(tk[vaiTro])).send(than);
const tonCua = async (ma) => Number((await chon(
  'SELECT t.soLuong FROM dbo.TonKho t JOIN dbo.HangHoa h ON h.Id = t.hangHoaId WHERE h.maHangHoa = :ma', { ma }))[0]?.soLuong ?? 0);

before(async () => { for (const vaiTro of ['ADMIN', 'THU_KHO', 'QUAN_DOC', 'QA_QC']) tk[vaiTro] = await dangNhap(TK[vaiTro]); });

describe('Đọc số từ file', () => {
  it('số Excel, chuỗi số, dấu phẩy thập phân kiểu Việt đều đọc được; làm tròn 4 số lẻ', () => {
    assert.deepEqual(docSoFile(1.23456, 'SL'), { so: 1.2346 });
    assert.deepEqual(docSoFile(' 12 ', 'SL'), { so: 12 });
    assert.deepEqual(docSoFile('0,5', 'SL'), { so: 0.5 });
    assert.deepEqual(docSoFile('', 'SL', { choTrong: true }), { so: 0 });
  });
  it('chặn "15.000" (dấu chấm hàng nghìn), chữ, số âm, 0 khi cần dương, ô trống khi bắt buộc', () => {
    assert.match(docSoFile('15.000', 'Giá vốn').loi, /phân cách hàng nghìn/);
    assert.match(docSoFile('1.500.000', 'Giá vốn').loi, /phân cách hàng nghìn/);
    assert.match(docSoFile('abc', 'SL').loi, /không phải số/);
    assert.match(docSoFile(-1, 'SL').loi, /không được âm/);
    assert.match(docSoFile(0, 'SL', { duong: true }).loi, /phải lớn hơn 0/);
    assert.match(docSoFile(null, 'SL').loi, /Thiếu SL/);
  });
});

describe('US-AD-07 · Import danh mục hàng hoá từ Excel', () => {
  const FILE = [
    { dong: 2, maHangHoa: 'IMP-TP1', tenHangHoa: 'Ghế thử import', loaiHangHoa: 'Thành phẩm', donViTinh: 'Cái', toSanXuat: 'TO-MAY' },
    { dong: 3, maHangHoa: 'IMP-BTP1', tenHangHoa: 'Phôi thử import', loaiHangHoa: 'BTP', donViTinh: 'Cái', toSanXuat: 'Tổ Composite' },
    { dong: 4, maHangHoa: 'IMP-VT1', tenHangHoa: 'Vải thử import', loaiHangHoa: 'VAT_TU', donViTinh: 'Met', tonToiThieu: 20, giaVon: '31000', quyCach: 'Khổ 1,4 m' },
    { dong: 5, maHangHoa: 'IMP-VT2', tenHangHoa: 'Keo thử import', loaiHangHoa: 'vật tư', donViTinh: 'kg' },
  ];

  it('US-AD-07 AC1 · file hợp lệ → thêm mã mới, nhận tên loại tiếng Việt và tổ theo mã hoặc tên', async () => {
    const res = await gui('ADMIN', '/api/hanghoa/import', { items: FILE });
    assert.equal(res.status, 200, res.body.message);
    assert.deepEqual([res.body.created, res.body.updated], [4, 0]);
    const dong = await chon(`SELECT h.maHangHoa, h.loaiHangHoa, h.tonToiThieu, h.giaVon, h.quyCach, t.maTo
      FROM dbo.HangHoa h LEFT JOIN dbo.ToSanXuat t ON t.Id = h.toSanXuatId WHERE h.maHangHoa LIKE 'IMP-%' ORDER BY h.maHangHoa`);
    assert.deepEqual(dong.map((d) => [d.maHangHoa, d.loaiHangHoa, d.maTo]),
      [['IMP-BTP1', 'BAN_THANH_PHAM', 'TO-COMP'], ['IMP-TP1', 'THANH_PHAM', 'TO-MAY'], ['IMP-VT1', 'VAT_TU', null], ['IMP-VT2', 'VAT_TU', null]]);
    const vt1 = dong.find((d) => d.maHangHoa === 'IMP-VT1');
    assert.deepEqual([Number(vt1.tonToiThieu), Number(vt1.giaVon), vt1.quyCach], [20, 31000, 'Khổ 1,4 m']);
  });

  it('US-AD-07 AC2 · mã đã có → cập nhật; ô để trống giữ giá trị cũ; mã không phân biệt hoa thường', async () => {
    const res = await gui('ADMIN', '/api/hanghoa/import', { items: [{ dong: 2, maHangHoa: 'imp-vt1', tenHangHoa: 'Vải thử import (đổi tên)', giaVon: 32500 }] });
    assert.equal(res.status, 200, res.body.message);
    assert.deepEqual([res.body.created, res.body.updated], [0, 1]);
    const [d] = await chon("SELECT maHangHoa, tenHangHoa, donViTinh, tonToiThieu, giaVon FROM dbo.HangHoa WHERE maHangHoa = 'IMP-VT1'");
    assert.deepEqual([d.maHangHoa, d.tenHangHoa, d.donViTinh, Number(d.tonToiThieu), Number(d.giaVon)],
      ['IMP-VT1', 'Vải thử import (đổi tên)', 'Met', 20, 32500]);
  });

  it('US-AD-07 AC3 · có dòng lỗi → 400, liệt kê từng dòng, KHÔNG ghi dòng nào (kể cả dòng đúng)', async () => {
    const res = await gui('ADMIN', '/api/hanghoa/import', {
      items: [
        { dong: 2, maHangHoa: 'IMP-OK9', tenHangHoa: 'Dòng đúng', loaiHangHoa: 'Vật tư', donViTinh: 'Cái' },
        { dong: 3, maHangHoa: 'IMP-L1', tenHangHoa: '', loaiHangHoa: 'Vật tư', donViTinh: 'Cái' },
        { dong: 4, maHangHoa: 'IMP-L2', tenHangHoa: 'Sai loại', loaiHangHoa: 'Hàng hoá', donViTinh: 'Cái' },
        { dong: 5, maHangHoa: 'IMP-OK9', tenHangHoa: 'Lặp mã', loaiHangHoa: 'Vật tư', donViTinh: 'Cái' },
        { dong: 6, maHangHoa: 'IMP-L3', tenHangHoa: 'Giá kiểu Việt', loaiHangHoa: 'Vật tư', donViTinh: 'Cái', giaVon: '15.000' },
        { dong: 7, maHangHoa: 'IMP-L4', tenHangHoa: 'Sai tổ', loaiHangHoa: 'Thành phẩm', donViTinh: 'Cái', toSanXuat: 'Tổ không có' },
      ],
    });
    assert.equal(res.status, 400);
    assert.match(res.body.message, /File có 5 dòng lỗi — chưa ghi dòng nào/);
    assert.deepEqual(res.body.dongLoi.map((d) => d.dong), [3, 4, 5, 6, 7]);
    assert.match(res.body.dongLoi[0].lyDo, /Thiếu tên hàng hoá/);
    assert.match(res.body.dongLoi[1].lyDo, /Loại hàng "Hàng hoá" không hợp lệ/);
    assert.match(res.body.dongLoi[2].lyDo, /Mã lặp lại \(đã có ở dòng 2\)/);
    assert.match(res.body.dongLoi[3].lyDo, /phân cách hàng nghìn/);
    assert.match(res.body.dongLoi[4].lyDo, /Không có tổ sản xuất "Tổ không có"/);
    assert.equal((await chon("SELECT COUNT(*) AS n FROM dbo.HangHoa WHERE maHangHoa IN ('IMP-OK9','IMP-L2','IMP-L3','IMP-L4')"))[0].n, 0);
  });

  it('US-AD-07 AC4 · file rỗng → 400; không phải Quản trị → 403', async () => {
    const rong = await gui('ADMIN', '/api/hanghoa/import', { items: [] });
    assert.equal(rong.status, 400);
    assert.match(rong.body.message, /File không có dòng dữ liệu nào/);
    assert.equal((await gui('THU_KHO', '/api/hanghoa/import', { items: FILE })).status, 403);
  });
});

describe('US-QD-07 · Import định mức BOM từ Excel', () => {
  it('US-QD-07 AC1 · mỗi dòng một vật tư, gộp theo sản phẩm → tạo BOM nhiều cấp, bóc tách đúng', async () => {
    const res = await gui('QUAN_DOC', '/api/bom/import', {
      items: [
        { dong: 2, maThanhPham: 'IMP-TP1', maVatTu: 'IMP-BTP1', soLuong: 1 },
        { dong: 3, maThanhPham: 'IMP-TP1', maVatTu: 'IMP-VT1', soLuong: '1,2', haoHut: 5 },
        { dong: 4, maThanhPham: 'imp-btp1', maVatTu: 'IMP-VT2', soLuong: 2.5 },
      ],
    });
    assert.equal(res.status, 200, res.body.message);
    assert.deepEqual([res.body.created, res.body.updated], [2, 0]);
    const [tp] = await chon("SELECT Id FROM dbo.HangHoa WHERE maHangHoa = 'IMP-TP1'");
    const bt = await gui('QUAN_DOC', '/api/khsx/boc-tach', { danhSachThanhPham: [{ thanhPhamId: tp.Id, soLuong: 10 }], chiCapMot: false });
    assert.equal(bt.status, 200, bt.body.message);
    const can = Object.fromEntries(bt.body.bangVatTuCanThiet.map((v) => [v.vatTu.maHangHoa, v.tongCanThiet]));
    assert.deepEqual(can, { 'IMP-VT1': 12.6, 'IMP-VT2': 25 });   // 10 × 1,2 × 1,05 · 10 × 1 × 2,5
  });

  it('US-QD-07 AC2 · sản phẩm đã có BOM → THAY THẾ toàn bộ dòng; hai dòng cùng vật tư cùng hao hụt → cộng dồn', async () => {
    const res = await gui('ADMIN', '/api/bom/import', {
      items: [
        { dong: 2, maThanhPham: 'IMP-BTP1', maVatTu: 'IMP-VT2', soLuong: 1 },
        { dong: 3, maThanhPham: 'IMP-BTP1', maVatTu: 'IMP-VT2', soLuong: 0.5 },
      ],
    });
    assert.equal(res.status, 200, res.body.message);
    assert.deepEqual([res.body.created, res.body.updated], [0, 1]);
    const dong = await chon(`SELECT ct.soLuong FROM dbo.DinhMucBOM_ChiTiet ct JOIN dbo.DinhMucBOM b ON b.Id = ct.bomId
      JOIN dbo.HangHoa h ON h.Id = b.thanhPhamId WHERE h.maHangHoa = 'IMP-BTP1'`);
    assert.deepEqual(dong.map((d) => Number(d.soLuong)), [1.5]);
  });

  it('US-QD-07 AC3 · dòng lỗi (mã không có, sản phẩm là vật tư, số lượng 0, tự chứa) → 400, không ghi định mức nào', async () => {
    const truoc = (await chon('SELECT COUNT(*) AS n FROM dbo.DinhMucBOM_ChiTiet'))[0].n;
    const res = await gui('QUAN_DOC', '/api/bom/import', {
      items: [
        { dong: 2, maThanhPham: 'IMP-TP1', maVatTu: 'IMP-VT1', soLuong: 9 },
        { dong: 3, maThanhPham: 'IMP-TP1', maVatTu: 'KHONG-CO', soLuong: 1 },
        { dong: 4, maThanhPham: 'IMP-VT1', maVatTu: 'IMP-VT2', soLuong: 1 },
        { dong: 5, maThanhPham: 'IMP-TP1', maVatTu: 'IMP-VT2', soLuong: 0 },
        { dong: 6, maThanhPham: 'IMP-TP1', maVatTu: 'IMP-TP1', soLuong: 1 },
      ],
    });
    assert.equal(res.status, 400);
    assert.match(res.body.message, /File có 4 dòng lỗi — chưa ghi định mức nào/);
    assert.deepEqual(res.body.dongLoi.map((d) => d.dong), [3, 4, 5, 6]);
    assert.match(res.body.dongLoi[0].lyDo, /Không có mã vật tư "KHONG-CO"/);
    assert.match(res.body.dongLoi[1].lyDo, /là Vật tư — sản phẩm phải là Thành phẩm hoặc Bán thành phẩm/);
    assert.match(res.body.dongLoi[2].lyDo, /Số lượng định mức phải lớn hơn 0/);
    assert.match(res.body.dongLoi[3].lyDo, /không thể là vật tư của chính nó/);
    assert.equal((await chon('SELECT COUNT(*) AS n FROM dbo.DinhMucBOM_ChiTiet'))[0].n, truoc);
  });

  it('US-QD-07 AC4 · file tạo vòng lặp (phôi chứa lại thành phẩm) → 400 "vòng lặp", định mức cũ còn nguyên', async () => {
    const res = await gui('QUAN_DOC', '/api/bom/import', { items: [{ dong: 2, maThanhPham: 'IMP-BTP1', maVatTu: 'IMP-TP1', soLuong: 1 }] });
    assert.equal(res.status, 400);
    assert.match(res.body.dongLoi[0].lyDo, /Định mức tạo vòng lặp/);
    const dong = await chon(`SELECT v.maHangHoa FROM dbo.DinhMucBOM_ChiTiet ct JOIN dbo.DinhMucBOM b ON b.Id = ct.bomId
      JOIN dbo.HangHoa h ON h.Id = b.thanhPhamId JOIN dbo.HangHoa v ON v.Id = ct.vatTuId WHERE h.maHangHoa = 'IMP-BTP1'`);
    assert.deepEqual(dong.map((d) => d.maHangHoa), ['IMP-VT2']);
  });

  it('US-QD-07 AC5 · Thủ kho / QC không import được BOM → 403', async () => {
    const than = { items: [{ dong: 2, maThanhPham: 'IMP-TP1', maVatTu: 'IMP-VT1', soLuong: 1 }] };
    assert.equal((await gui('THU_KHO', '/api/bom/import', than)).status, 403);
    assert.equal((await gui('QA_QC', '/api/bom/import', than)).status, 403);
  });
});

describe('US-TK-06 · Kiểm kê / điều chỉnh tồn kho', () => {
  const phieuCua = (ma) => chon(`SELECT p.maPhieu, p.loaiPhieu, p.ghiChu, ct.soLuong FROM dbo.PhieuNhapXuat p
    JOIN dbo.PhieuNhapXuat_ChiTiet ct ON ct.phieuId = p.Id JOIN dbo.HangHoa h ON h.Id = ct.hangHoaId WHERE h.maHangHoa = :ma ORDER BY p.Id`, { ma });

  it('US-TK-06 AC1 · mã chưa có tồn, nhập số thực tế → sinh phiếu NHẬP KHÁC, có thẻ kho 0 → 10', async () => {
    const res = await gui('THU_KHO', '/api/tonkho/kiem-ke', { ghiChu: 'Tồn đầu kỳ vải thử', items: [{ maHangHoa: 'IMP-VT1', soLuongThucTe: 10 }] });
    assert.equal(res.status, 200, res.body.message);
    assert.deepEqual([res.body.soTang, res.body.soGiam, res.body.khongDoi], [1, 0, 0]);
    assert.match(res.body.phieuNhap, /^PN-\d+$/);
    assert.equal(await tonCua('IMP-VT1'), 10);
    const [the] = await chon(`SELECT k.loaiGiaoDich, k.tonTruoc, k.tonSau, k.dienGiai FROM dbo.TheKho k JOIN dbo.HangHoa h ON h.Id = k.hangHoaId
      WHERE h.maHangHoa = 'IMP-VT1'`);
    assert.deepEqual([the.loaiGiaoDich, Number(the.tonTruoc), Number(the.tonSau), the.dienGiai], ['NHAP', 0, 10, 'Kiểm kê: Tồn đầu kỳ vải thử']);
  });

  it('US-TK-06 AC2 · một file: mã thừa, mã thiếu, mã trùng số → 1 phiếu nhập + 1 phiếu xuất, mã trùng số bỏ qua', async () => {
    await gui('ADMIN', '/api/tonkho/kiem-ke', { ghiChu: 'Chuẩn bị', items: [{ maHangHoa: 'IMP-VT2', soLuongThucTe: 8 }, { maHangHoa: 'IMP-BTP1', soLuongThucTe: 3 }] });
    const res = await gui('THU_KHO', '/api/tonkho/kiem-ke', {
      ghiChu: 'Kiểm kê cuối tháng',
      items: [
        { dong: 2, maHangHoa: 'IMP-VT1', soLuongThucTe: 12.5 },   // 10 → 12,5 thừa 2,5
        { dong: 3, maHangHoa: 'imp-vt2', soLuongThucTe: '6' },    // 8 → 6 thiếu 2
        { dong: 4, maHangHoa: 'IMP-BTP1', soLuongThucTe: 3 },     // không đổi
      ],
    });
    assert.equal(res.status, 200, res.body.message);
    assert.deepEqual([res.body.soTang, res.body.soGiam, res.body.khongDoi], [1, 1, 1]);
    assert.match(res.body.phieuXuat, /^PX-\d+$/);
    assert.deepEqual([await tonCua('IMP-VT1'), await tonCua('IMP-VT2'), await tonCua('IMP-BTP1')], [12.5, 6, 3]);
    const p = (await phieuCua('IMP-VT2')).at(-1);
    assert.deepEqual([p.loaiPhieu, Number(p.soLuong), p.ghiChu], ['XUAT_KHAC', 2, 'Kiểm kê: Kiểm kê cuối tháng']);
    assert.equal((await phieuCua('IMP-BTP1')).length, 1);   // lần này không sinh thêm phiếu cho mã không đổi
  });

  it('US-TK-06 AC3 · đưa tồn về 0 ("xoá tồn") → phiếu XUẤT KHÁC đúng số đang có; thẻ kho liên hoàn', async () => {
    const res = await gui('ADMIN', '/api/tonkho/kiem-ke', { ghiChu: 'Hàng hỏng, loại bỏ', items: [{ maHangHoa: 'IMP-VT2', soLuongThucTe: 0 }] });
    assert.equal(res.status, 200, res.body.message);
    assert.equal(await tonCua('IMP-VT2'), 0);
    const the = await chon(`SELECT k.tonTruoc, k.tonSau FROM dbo.TheKho k JOIN dbo.HangHoa h ON h.Id = k.hangHoaId WHERE h.maHangHoa = 'IMP-VT2' ORDER BY k.Id`);
    assert.deepEqual(the.map((k) => [Number(k.tonTruoc), Number(k.tonSau)]), [[0, 8], [8, 6], [6, 0]]);
  });

  it('US-TK-06 AC4 · số trùng tồn hệ thống → 200, không sinh phiếu nào', async () => {
    const truoc = (await chon('SELECT COUNT(*) AS n FROM dbo.PhieuNhapXuat'))[0].n;
    const res = await gui('THU_KHO', '/api/tonkho/kiem-ke', { ghiChu: 'Kiểm lại', items: [{ maHangHoa: 'IMP-VT1', soLuongThucTe: 12.5 }] });
    assert.equal(res.status, 200);
    assert.match(res.body.message, /không có gì để điều chỉnh/);
    assert.equal((await chon('SELECT COUNT(*) AS n FROM dbo.PhieuNhapXuat'))[0].n, truoc);
  });

  it('US-TK-06 AC5 · thiếu lý do / mã không có / số âm / mã lặp → 400, không điều chỉnh dòng nào', async () => {
    const thieuLyDo = await gui('THU_KHO', '/api/tonkho/kiem-ke', { items: [{ maHangHoa: 'IMP-VT1', soLuongThucTe: 1 }] });
    assert.equal(thieuLyDo.status, 400);
    assert.match(thieuLyDo.body.message, /Phải ghi lý do điều chỉnh tồn kho/);

    const res = await gui('THU_KHO', '/api/tonkho/kiem-ke', {
      ghiChu: 'File lỗi',
      items: [
        { dong: 2, maHangHoa: 'IMP-VT1', soLuongThucTe: 99 },
        { dong: 3, maHangHoa: 'KHONG-CO', soLuongThucTe: 1 },
        { dong: 4, maHangHoa: 'IMP-VT2', soLuongThucTe: -5 },
        { dong: 5, maHangHoa: 'IMP-VT1', soLuongThucTe: 1 },
      ],
    });
    assert.equal(res.status, 400);
    assert.match(res.body.message, /Có 3 dòng lỗi — chưa điều chỉnh dòng nào/);
    assert.deepEqual(res.body.dongLoi.map((d) => d.dong), [3, 4, 5]);
    assert.equal(await tonCua('IMP-VT1'), 12.5);
  });

  it('US-TK-06 AC6 · Quản đốc / QC không điều chỉnh tồn được → 403', async () => {
    const than = { ghiChu: 'Thử', items: [{ maHangHoa: 'IMP-VT1', soLuongThucTe: 1 }] };
    assert.equal((await gui('QUAN_DOC', '/api/tonkho/kiem-ke', than)).status, 403);
    assert.equal((await gui('QA_QC', '/api/tonkho/kiem-ke', than)).status, 403);
  });
});
