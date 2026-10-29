// MOD-5 · Công thức giá vốn bình quân gia quyền liên hoàn (services/giaVon.js) — hàm thuần, không cần CSDL.
// Đúng các con số trong AC của US-TK-01, TK-02 (chỉ số K3: sai lệch 0 đ so với tính tay).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { tinhGiaVon } from '../services/giaVon.js';

const sau = (kq) => ({ ton: kq.tonSau, giaTri: kq.giaTriSau, binhQuan: kq.donGiaBinhQuan });

describe('MOD-5 · tinhGiaVon()', () => {
  it('US-TK-01 AC1 · tồn 100 × 10.000 + nhập 50 × 13.000 → 150 / 1.650.000 / bình quân 11.000', () => {
    const kq = tinhGiaVon({ laNhap: true, soLuong: 50, tonTruoc: 100, giaTriTruoc: 1000000, donGiaBinhQuanTruoc: 10000, donGiaNhap: 13000 });
    assert.deepEqual(sau(kq), { ton: 150, giaTri: 1650000, binhQuan: 11000 });
    assert.deepEqual([kq.donGiaVon, kq.thanhTienVon], [13000, 650000]);
  });

  it('US-TK-02 AC1 · xuất 30 theo bình quân 11.000 → 120 / 1.320.000, bình quân KHÔNG đổi', () => {
    const kq = tinhGiaVon({ laNhap: false, soLuong: 30, tonTruoc: 150, giaTriTruoc: 1650000, donGiaBinhQuanTruoc: 11000 });
    assert.deepEqual(sau(kq), { ton: 120, giaTri: 1320000, binhQuan: 11000 });
    assert.deepEqual([kq.donGiaVon, kq.thanhTienVon], [11000, 330000]);
  });

  it('US-TK-02 AC2 · xuất hết → giá trị tồn đúng 0 đ, không đọng số lẻ', () => {
    // Bình quân lẻ (1.000 / 3) — nhân lại không ra đúng giá trị tồn, nhưng xuất hết vẫn phải về 0
    const kq = tinhGiaVon({ laNhap: false, soLuong: 3, tonTruoc: 3, giaTriTruoc: 1000, donGiaBinhQuanTruoc: 333.3333 });
    assert.deepEqual(sau(kq), { ton: 0, giaTri: 0, binhQuan: 333.3333 });
  });

  it('nhập không kèm đơn giá (nhập khác, nhập từ sản xuất) → kế thừa bình quân, không pha loãng về 0', () => {
    const kq = tinhGiaVon({ laNhap: true, soLuong: 10, tonTruoc: 120, giaTriTruoc: 1320000, donGiaBinhQuanTruoc: 11000, donGiaNhap: 0 });
    assert.deepEqual(sau(kq), { ton: 130, giaTri: 1430000, binhQuan: 11000 });
  });

  it('số lẻ: đơn giá 4 chữ số thập phân, tiền 2 chữ số; tồn sau làm tròn đúng kiểu DECIMAL(18,4)', () => {
    const kq = tinhGiaVon({ laNhap: true, soLuong: 0.2, tonTruoc: 0.1, giaTriTruoc: 3061.22, donGiaBinhQuanTruoc: 30612.2449, donGiaNhap: 30612.2449 });
    assert.equal(kq.tonSau, 0.3);              // 0.1 + 0.2 = 0.30000000000000004 nếu không làm tròn
    assert.equal(kq.thanhTienVon, 6122.45);
    assert.equal(kq.donGiaBinhQuan, 30612.2333); // (3061,22 + 6122,45) / 0,3
  });
});
