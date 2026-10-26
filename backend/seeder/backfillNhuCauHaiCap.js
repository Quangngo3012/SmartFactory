// Bổ sung nhuCauCap1 + nhuCauNVLGoc cho kế hoạch lưu TRƯỚC 2026-10-05 (trước khi có hai bảng này).
// Không có chúng, tinhDaCamKet() phải dùng tạm bangVatTuCanThiet → cộng lẫn cấp 1 với NVL gốc
// giữa các kế hoạch (lỗi "báo đủ trong khi đã bị giữ chỗ", xem CLAUDE.md mục 8).
//
// ⚠️ Bóc tách theo BOM HIỆN TẠI, không phải BOM lúc lập kế hoạch (Mongo không lưu lịch sử BOM).
// Chỉ đụng kế hoạch còn ảnh hưởng tới tồn khả dụng: DANG_LAP, CHO_DUYET, DA_DUYET.
//
// Chạy thử (không ghi gì):  node seeder/backfillNhuCauHaiCap.js
// Ghi thật:                 node seeder/backfillNhuCauHaiCap.js --apply

import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']); // Atlas cần DNS ngoài khi chạy script rời

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import KeHoachSanXuat from '../models/KeHoachSanXuat.js';
import { tinhNhuCauHaiCap } from '../controllers/khsxController.js';

dotenv.config();

const APPLY = process.argv.includes('--apply');

const run = async () => {
  if (!process.env.MONGODB_URI) throw new Error('Thiếu MONGODB_URI trong backend/.env');
  await mongoose.connect(process.env.MONGODB_URI);

  const keHoachs = await KeHoachSanXuat.find({
    trangThai: { $in: ['DANG_LAP', 'CHO_DUYET', 'DA_DUYET'] },
    $or: [
      { nhuCauCap1: { $exists: false } }, { nhuCauCap1: { $size: 0 } },
      { nhuCauNVLGoc: { $exists: false } }, { nhuCauNVLGoc: { $size: 0 } },
    ],
  }).select('maKeHoach trangThai danhSachThanhPham bangVatTuCanThiet').lean();

  console.log(`Kế hoạch cần bổ sung: ${keHoachs.length}`);
  for (const kh of keHoachs) {
    const nhuCau = await tinhNhuCauHaiCap(kh.danhSachThanhPham || []);
    console.log(`  ${kh.maKeHoach} (${kh.trangThai}): bảng cũ ${kh.bangVatTuCanThiet?.length || 0} dòng`
      + ` → cấp 1 ${nhuCau.nhuCauCap1.length} dòng, NVL gốc ${nhuCau.nhuCauNVLGoc.length} dòng`);
    if (APPLY) await KeHoachSanXuat.updateOne({ _id: kh._id }, { $set: nhuCau });
  }

  console.log(APPLY ? '\nĐã ghi.' : '\nChạy thử — chưa ghi gì. Thêm --apply để ghi.');
};

run()
  .catch((e) => { console.error('LỖI:', e.message); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
