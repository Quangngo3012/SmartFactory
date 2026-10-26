// Sửa dữ liệu 1 lần (2026-10-05): BOM "Phôi đệm sơ sinh" bị nhập trùng —
// dòng 5–8 giống hệt dòng 1–4 (cùng vật tư, định mức, hao hụt) → bóc tách tính GẤP ĐÔI
// nhu cầu Isocyanate / Polyol / chất chống dính / chất tẩy rửa. User xác nhận là nhập trùng.
//
// CHỈ đụng đúng BOM này. Không viết chung cho mọi BOM: BOM "Túi simili Combo gối" cũng có
// dòng trùng số lượng (dây kéo, đầu kéo) nhưng là CỐ Ý (combo 2 món, mỗi món một phần).
//
// Chạy thử (không ghi gì):  node seeder/xoaDongTrungBOMPhoiDem.js
// Ghi thật:                 node seeder/xoaDongTrungBOMPhoiDem.js --apply
// Bản gốc được lưu vào seeder/backups/ trước khi ghi.

import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']); // Atlas cần DNS ngoài khi chạy script rời

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import DinhMucBOM from '../models/DinhMucBOM.js';
import HangHoa from '../models/HangHoa.js';
import KeHoachSanXuat from '../models/KeHoachSanXuat.js';

dotenv.config();

const APPLY = process.argv.includes('--apply');
const BOM_ID = '6a04572f052592f4fda7c488';
const MA_THANH_PHAM = 'Phôi đệm sơ sinh';
const VI_TRI_TRUNG_MONG_DOI = [4, 5, 6, 7]; // chỉ số 0-based của dòng 5–8

const khoaDong = (d) => `${d.vatTuId}|${d.soLuong}|${d.haoHut_PhanTram || 0}`;

const run = async () => {
  if (!process.env.MONGODB_URI) throw new Error('Thiếu MONGODB_URI trong backend/.env');
  await mongoose.connect(process.env.MONGODB_URI);

  const bom = await DinhMucBOM.findById(BOM_ID).lean();
  if (!bom) throw new Error(`Không tìm thấy BOM ${BOM_ID}`);
  const tp = await HangHoa.findById(bom.thanhPhamId).select('maHangHoa tenHangHoa').lean();
  if (tp?.maHangHoa !== MA_THANH_PHAM) {
    throw new Error(`BOM ${BOM_ID} thuộc "${tp?.maHangHoa}", không phải "${MA_THANH_PHAM}" — dừng.`);
  }

  const vatTu = await HangHoa.find({ _id: { $in: bom.danhSachVatTu.map((d) => d.vatTuId) } })
    .select('maHangHoa tenHangHoa donViTinh').lean();
  const tenVT = new Map(vatTu.map((v) => [String(v._id), `${v.maHangHoa} ${v.tenHangHoa} (${v.donViTinh})`]));

  console.log(`BOM ${BOM_ID} — ${tp.maHangHoa} — trạng thái ${bom.trangThai} — ${bom.danhSachVatTu.length} dòng:`);
  const daGap = new Set();
  const viTriTrung = [];
  bom.danhSachVatTu.forEach((d, i) => {
    const k = khoaDong(d);
    const trung = daGap.has(k);
    if (trung) viTriTrung.push(i);
    daGap.add(k);
    console.log(`  ${trung ? 'XOÁ' : '   '} dòng ${i + 1}: ${tenVT.get(String(d.vatTuId))} × ${d.soLuong}, hao hụt ${d.haoHut_PhanTram || 0}%`);
  });

  if (JSON.stringify(viTriTrung) !== JSON.stringify(VI_TRI_TRUNG_MONG_DOI)) {
    throw new Error(`Dòng trùng thực tế [${viTriTrung.map((i) => i + 1)}] khác mong đợi [5,6,7,8] — dữ liệu đã đổi, dừng.`);
  }

  // Kế hoạch đang mở có thể đang giữ chỗ theo số GẤP ĐÔI (snapshot lưu lúc lập)
  const bomCha = await DinhMucBOM.find({ 'danhSachVatTu.vatTuId': bom.thanhPhamId }).select('thanhPhamId').lean();
  const lienQuan = [bom.thanhPhamId, ...bomCha.map((b) => b.thanhPhamId)];
  const khMo = await KeHoachSanXuat.find({
    trangThai: { $in: ['CHO_DUYET', 'DA_DUYET'] },
    'danhSachThanhPham.thanhPham': { $in: lienQuan },
  }).select('maKeHoach trangThai').lean();
  console.log(`\nKế hoạch đang mở có dùng phôi này (snapshot cũ có thể đang tính gấp đôi): ${khMo.length}`);
  khMo.forEach((k) => console.log(`  - ${k.maKeHoach} (${k.trangThai})`));

  if (!APPLY) {
    console.log('\nChạy thử — chưa ghi gì. Thêm --apply để xoá 4 dòng trùng.');
    return;
  }

  const thuMuc = path.join(path.dirname(fileURLToPath(import.meta.url)), 'backups');
  fs.mkdirSync(thuMuc, { recursive: true });
  const fileBackup = path.join(thuMuc, `bom_${BOM_ID}_truoc_xoa_trung_${new Date().toISOString().slice(0, 10)}.json`);
  fs.writeFileSync(fileBackup, JSON.stringify(bom, null, 2));
  console.log(`\nĐã sao lưu bản gốc: ${fileBackup}`);

  const danhSachMoi = bom.danhSachVatTu.filter((_, i) => !viTriTrung.includes(i));
  // Điều kiện updatedAt: nếu ai đó vừa sửa BOM sau lúc đọc thì không ghi đè
  const kq = await DinhMucBOM.updateOne(
    { _id: BOM_ID, updatedAt: bom.updatedAt },
    { $set: { danhSachVatTu: danhSachMoi } },
  );
  if (kq.modifiedCount !== 1) throw new Error('Không ghi được — BOM vừa bị sửa ở nơi khác, chạy lại để kiểm tra.');
  console.log(`Đã xoá ${viTriTrung.length} dòng trùng. BOM còn ${danhSachMoi.length} dòng.`);
};

run()
  .catch((e) => { console.error('LỖI:', e.message); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
