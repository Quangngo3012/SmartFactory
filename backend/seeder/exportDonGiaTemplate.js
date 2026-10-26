// Xuất file CSV danh sách mặt hàng ĐANG CÒN TỒN nhưng CHƯA CÓ giá vốn,
// để kế toán điền cột `giaVon` rồi import lại qua UI: Hàng Hoá → Import Giá Vốn.
//
// ⚠️ Định dạng phải khớp parser của HangHoaPage.jsx (parseCSV):
//    - Nhận diện cột theo TÊN: `maHangHoa` và `giaVon` (không phân biệt hoa thường)
//    - Tách dòng bằng split(',') THÔ — không hiểu dấu ngoặc kép
//    => Không được quote, phải bỏ hết dấu phẩy trong text, và đặt 2 cột
//       maHangHoa/giaVon LÊN ĐẦU để text tự do phía sau không làm lệch cột.
//
// Chạy: node seeder/exportDonGiaTemplate.js

import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import TonKho from '../models/TonKho.js';
import '../models/HangHoa.js'; // đăng ký schema cho populate

dotenv.config();

const OUT_FILE = path.resolve(
  process.cwd(),
  '..',
  `DON_GIA_TON_DAU_KY_${new Date().toISOString().slice(0, 10)}.csv`
);

// Bỏ dấu phẩy + xuống dòng để không phá parser thô phía frontend
const sach = (v) => String(v ?? '').replace(/[,\r\n]+/g, ' ').trim();

const run = async () => {
  if (!process.env.MONGODB_URI) throw new Error('Thiếu MONGODB_URI trong backend/.env');
  await mongoose.connect(process.env.MONGODB_URI);

  const tonKhos = await TonKho.find({ soLuong: { $gt: 0 } })
    .populate('hangHoa', 'maHangHoa tenHangHoa donViTinh loaiHangHoa giaVon');

  const rows = tonKhos
    .filter((tk) => tk.hangHoa && (Number(tk.hangHoa.giaVon) || 0) === 0)
    .map((tk) => ({
      ma: sach(tk.hangHoa.maHangHoa),
      ton: tk.soLuong,
      dvt: sach(tk.hangHoa.donViTinh),
      loai: sach(tk.hangHoa.loaiHangHoa),
      ten: sach(tk.hangHoa.tenHangHoa),
    }))
    .sort((a, b) => a.loai.localeCompare(b.loai) || a.ma.localeCompare(b.ma));

  // maHangHoa + giaVon lên đầu; cột text tự do (tenHangHoa) xuống cuối
  const header = ['maHangHoa', 'giaVon', 'tonHienTai', 'dvt', 'loaiHangHoa', 'tenHangHoa'];
  const csv =
    '﻿' + // BOM để Excel đọc đúng tiếng Việt
    [header.join(','), ...rows.map((r) => [r.ma, '', r.ton, r.dvt, r.loai, r.ten].join(','))]
      .join('\r\n');

  fs.writeFileSync(OUT_FILE, csv, 'utf8');
  console.log(`Đã xuất ${rows.length} mặt hàng cần điền giá vốn.`);
  console.log(`File: ${OUT_FILE}`);
  console.log('\nSau khi điền cột "giaVon": vào trang Hàng Hoá → Import Giá Vốn → chọn file này.');
};

run()
  .catch((err) => {
    console.error('LỖI:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
