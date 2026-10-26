// DEMO: 2 kế hoạch dùng chung MỘT nguyên phụ liệu → minh hoạ cơ chế "tồn khả dụng".
//
// Vật tư dùng chung: [GT05-60041] Khóa 13 — tồn 800 Cái, mỗi sản phẩm dùng 1 cái.
//   KH DEMO-1: 500 × LC35LESB  → cần 500 khóa   (tồn 800 → ĐỦ)
//   KH DEMO-2: 500 × LC35LESG  → cần 500 khóa   (chỉ còn 300 khả dụng → THIẾU 200)
// 500 + 500 = 1.000 > 800. Cách tính cũ báo cả hai đều "đủ".
//
//   node seeder/demoTonKhaDung.js          # chạy thử, KHÔNG ghi
//   node seeder/demoTonKhaDung.js --apply  # tạo 2 kế hoạch DEMO
//   node seeder/demoTonKhaDung.js --xoa    # xoá sạch kế hoạch DEMO

import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import KeHoachSanXuat from '../models/KeHoachSanXuat.js';
import HangHoa from '../models/HangHoa.js';
import NguoiDung from '../models/NguoiDung.js';
import TonKho from '../models/TonKho.js';
import '../models/DinhMucBOM.js';
import { calculateBOM } from '../controllers/khsxController.js';

dotenv.config();

const APPLY = process.argv.includes('--apply');
const XOA = process.argv.includes('--xoa');
const fmt = (n) => Number(n || 0).toLocaleString('vi-VN', { maximumFractionDigits: 4 });

const MA_VAT_TU_CHUNG = 'GT05-60041'; // Khóa 13
const SL = 500;

// Gọi thẳng controller bằng req/res giả — số liệu y hệt khi bấm trên giao diện
const bocTach = async (thanhPhamId, soLuong, user) => {
  let payload = null;
  const res = {
    statusCode: 200,
    status(c) { this.statusCode = c; return this; },
    json(p) { payload = p; return this; },
  };
  await calculateBOM(
    { body: { danhSachThanhPham: [{ thanhPhamId, soLuong }], chiCapMot: true }, user },
    res
  );
  if (res.statusCode !== 200) throw new Error('Bóc tách lỗi: ' + JSON.stringify(payload));
  return payload.bangVatTuCanThiet;
};

const run = async () => {
  await mongoose.connect(process.env.MONGODB_URI);

  if (XOA) {
    const r = await KeHoachSanXuat.deleteMany({ maKeHoach: /^KHSX-DEMO/ });
    console.log(`Đã xoá ${r.deletedCount} kế hoạch DEMO.`);
    return;
  }
  await KeHoachSanXuat.deleteMany({ maKeHoach: /^KHSX-DEMO/ }); // chạy lại cho kết quả ổn định

  const user = await NguoiDung.findOne({ vaiTro: 'ADMIN' });
  const tpA = await HangHoa.findOne({ maHangHoa: 'LC35LESB' });
  const tpB = await HangHoa.findOne({ maHangHoa: 'LC35LESG' });
  const vtChung = await HangHoa.findOne({ maHangHoa: MA_VAT_TU_CHUNG });
  if (!user || !tpA || !tpB || !vtChung) throw new Error('Thiếu dữ liệu mẫu');
  const ton = await TonKho.findOne({ hangHoa: vtChung._id });

  console.log(APPLY ? '>> CHẾ ĐỘ GHI THẬT\n' : '>> CHẠY THỬ — không ghi gì\n');
  console.log(`NGUYÊN PHỤ LIỆU DÙNG CHUNG: [${vtChung.maHangHoa}] ${vtChung.tenHangHoa}`);
  console.log(`Tồn kho: ${fmt(ton.soLuong)} ${vtChung.donViTinh} — mỗi sản phẩm dùng 1 ${vtChung.donViTinh}\n`);

  const layDongChung = (bang) => bang.find((r) => String(r.vatTu._id) === String(vtChung._id));

  const luuKH = async (ma, tp, bang, trangThai) =>
    KeHoachSanXuat.create({
      maKeHoach: ma,
      toSanXuat: 'Tổ Lắp Ráp',
      nguoiLap: user._id,
      danhSachThanhPham: [{ thanhPham: tp._id, soLuongSanXuat: SL }],
      bangVatTuCanThiet: bang.map((i) => ({
        vatTu: i.vatTu._id,
        tongCanThiet: i.tongCanThiet,
        tonKhoHienTai: i.tonKhoHienTai,
        daCamKet: i.daCamKet,
        tonKhaDung: i.tonKhaDung,
        canMuaThem: i.canMuaThem,
      })),
      trangThai,
      ...(trangThai === 'DA_DUYET' ? { nguoiDuyet: user._id, ngayDuyet: new Date() } : {}),
    });

  // ── KẾ HOẠCH 1 ────────────────────────────────────────────────
  const bangA = await bocTach(tpA._id.toString(), SL, user);
  const a = layDongChung(bangA);
  console.log('┌─ KẾ HOẠCH 1 ─────────────────────────────────────────');
  console.log(`│  Sản xuất ${fmt(SL)} × [${tpA.maHangHoa}] ${tpA.tenHangHoa}`);
  console.log(`│  Cần khóa    : ${fmt(a.tongCanThiet)}`);
  console.log(`│  Tồn vật lý  : ${fmt(a.tonVatLy)}`);
  console.log(`│  Đã cam kết  : ${fmt(a.daCamKet)}`);
  console.log(`│  → Khả dụng  : ${fmt(a.tonKhaDung)}`);
  console.log(`│  → CẦN MUA   : ${fmt(a.canMuaThem)}  ${a.canMuaThem === 0 ? '✅ ĐỦ' : '⚠️ THIẾU'}`);
  console.log('└──────────────────────────────────────────────────────\n');

  if (!APPLY) {
    console.log('>> Chạy thử nên chưa tạo KH-1, vì vậy chưa thấy tác động lên KH-2.');
    console.log('>> Thêm --apply để tạo thật và xem đầy đủ.');
    return;
  }

  await luuKH('KHSX-DEMO-1', tpA, bangA, 'DA_DUYET');
  console.log('✔ Đã tạo KHSX-DEMO-1 (ĐÃ DUYỆT) → 500 khóa bị GIỮ CHỖ cho kế hoạch này\n');

  // ── KẾ HOẠCH 2 ────────────────────────────────────────────────
  const bangB = await bocTach(tpB._id.toString(), SL, user);
  const b = layDongChung(bangB);
  await luuKH('KHSX-DEMO-2', tpB, bangB, 'CHO_DUYET');

  console.log('┌─ KẾ HOẠCH 2 (lập sau) ───────────────────────────────');
  console.log(`│  Sản xuất ${fmt(SL)} × [${tpB.maHangHoa}] ${tpB.tenHangHoa}`);
  console.log(`│  Cần khóa    : ${fmt(b.tongCanThiet)}`);
  console.log(`│  Tồn vật lý  : ${fmt(b.tonVatLy)}      ← nhìn vào đây tưởng còn nhiều`);
  console.log(`│  Đã cam kết  : ${fmt(b.daCamKet)}      ← KH-1 đã giữ mất`);
  console.log(`│  → Khả dụng  : ${fmt(b.tonKhaDung)}`);
  console.log(`│  → CẦN MUA   : ${fmt(b.canMuaThem)}  ${b.canMuaThem === 0 ? '✅ ĐỦ' : '⚠️ THIẾU'}`);
  console.log('└──────────────────────────────────────────────────────\n');
  console.log('✔ Đã tạo KHSX-DEMO-2 (CHỜ DUYỆT)\n');

  const cu = Math.max(0, b.tongCanThiet - b.tonVatLy);
  console.log('═══ SO SÁNH ═══');
  console.log(`  Tổng nhu cầu 2 kế hoạch : ${fmt(SL * 2)} khóa`);
  console.log(`  Tồn kho thực có         : ${fmt(ton.soLuong)} khóa`);
  console.log(`  → Thực tế thiếu         : ${fmt(SL * 2 - ton.soLuong)} khóa\n`);
  console.log(`  Cách CŨ báo KH-2 cần mua: ${fmt(cu)}   ${cu === 0 ? '❌ BÁO "ĐỦ" — SAI' : ''}`);
  console.log(`  Cách MỚI báo            : ${fmt(b.canMuaThem)}   ✅ đúng`);
};

run()
  .catch((e) => { console.error('LỖI:', e.message); process.exitCode = 1; })
  .finally(async () => { await mongoose.disconnect(); });
