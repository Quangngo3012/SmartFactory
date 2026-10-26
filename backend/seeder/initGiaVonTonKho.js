// Khởi tạo giá vốn cho tồn kho CŨ (dữ liệu có trước khi bật tính năng giá thành).
//
// Nguồn đơn giá, ưu tiên theo thứ tự:
//   1. `HangHoa.giaVon` — giá vốn định mức, nhập qua UI Hàng Hoá → Import Giá Vốn
//   2. Đơn giá của lần NHẬP gần nhất có đơn giá > 0 của mặt hàng đó
// Rồi tính giaTriTon = soLuong × donGiaBinhQuan.
//
// Chỉ đụng tới bản ghi CHƯA có giá vốn (donGiaBinhQuan = 0) — không ghi đè số liệu
// đã được controller tính đúng.
//
// Chạy thử (không ghi gì):  node seeder/initGiaVonTonKho.js
// Ghi thật:                 node seeder/initGiaVonTonKho.js --apply

import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']); // Atlas cần DNS ngoài khi chạy script rời

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import TonKho from '../models/TonKho.js';
import HangHoa from '../models/HangHoa.js';
import PhieuNhapXuat from '../models/PhieuNhapXuat.js';

dotenv.config();

const APPLY = process.argv.includes('--apply');
const r2 = (n) => Math.round(n * 100) / 100;
const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');

const run = async () => {
  if (!process.env.MONGODB_URI) throw new Error('Thiếu MONGODB_URI trong backend/.env');
  await mongoose.connect(process.env.MONGODB_URI);
  console.log(APPLY ? '>> CHẾ ĐỘ GHI THẬT (--apply)\n' : '>> CHẠY THỬ — không ghi gì vào DB\n');

  // Đơn giá của lần nhập gần nhất, gom một lượt cho mọi mặt hàng
  const rows = await PhieuNhapXuat.aggregate([
    { $match: { loaiPhieu: { $regex: '^NHAP' }, trangThai: 'HOAN_THANH' } },
    { $unwind: '$danhSachHang' },
    { $match: { 'danhSachHang.donGia': { $gt: 0 } } },
    { $sort: { ngayThucHien: -1, createdAt: -1 } },
    {
      $group: {
        _id: '$danhSachHang.hangHoa',
        donGia: { $first: '$danhSachHang.donGia' },
        maPhieu: { $first: '$maPhieu' },
        ngay: { $first: '$ngayThucHien' },
      },
    },
  ]);
  const giaTheoHang = new Map(rows.map((r) => [String(r._id), r]));

  const tonKhos = await TonKho.find({}).populate('hangHoa', 'maHangHoa tenHangHoa donViTinh giaVon');

  const seCapNhat = [];
  const khongCoGia = [];
  const boQua = [];

  for (const tk of tonKhos) {
    if (!tk.hangHoa) continue; // bản ghi mồ côi, bỏ qua
    if ((Number(tk.donGiaBinhQuan) || 0) > 0) { boQua.push(tk); continue; }
    if (Number(tk.soLuong) <= 0) { boQua.push(tk); continue; }

    // Ưu tiên giá vốn định mức trên HangHoa, sau đó mới tới giá nhập gần nhất
    const giaDinhMuc = Number(tk.hangHoa.giaVon) || 0;
    const phieuNhap = giaTheoHang.get(String(tk.hangHoa._id));

    let donGia, nguon;
    if (giaDinhMuc > 0) {
      donGia = giaDinhMuc;
      nguon = 'HangHoa.giaVon';
    } else if (phieuNhap) {
      donGia = phieuNhap.donGia;
      nguon = phieuNhap.maPhieu;
    } else {
      khongCoGia.push(tk);
      continue;
    }

    seCapNhat.push({ tk, donGia, giaTri: r2(tk.soLuong * donGia), nguon });
  }

  // Báo cáo
  console.log(`Tổng bản ghi tồn kho: ${tonKhos.length}`);
  console.log(`  - Sẽ khởi tạo giá vốn : ${seCapNhat.length}`);
  console.log(`  - Không tìm được giá  : ${khongCoGia.length}`);
  console.log(`  - Bỏ qua (đã có giá / tồn 0): ${boQua.length}\n`);

  if (seCapNhat.length) {
    console.log('--- SẼ KHỞI TẠO ---');
    console.log(
      'MÃ HÀNG'.padEnd(16) + 'TÊN HÀNG'.padEnd(34) +
      'TỒN'.padStart(10) + 'ĐƠN GIÁ'.padStart(14) + 'GIÁ TRỊ'.padStart(16) + '  NGUỒN'
    );
    for (const r of seCapNhat) {
      console.log(
        String(r.tk.hangHoa.maHangHoa || '').slice(0, 15).padEnd(16) +
        String(r.tk.hangHoa.tenHangHoa || '').slice(0, 33).padEnd(34) +
        fmt(r.tk.soLuong).padStart(10) +
        fmt(r.donGia).padStart(14) +
        fmt(r.giaTri).padStart(16) +
        `  ${r.nguon}`
      );
    }
    const tongGiaTri = seCapNhat.reduce((s, r) => s + r.giaTri, 0);
    console.log(`\nTổng giá trị tồn kho sẽ ghi nhận: ${fmt(r2(tongGiaTri))}\n`);
  }

  if (khongCoGia.length) {
    console.log('--- KHÔNG TÌM ĐƯỢC ĐƠN GIÁ (giữ nguyên = 0, cần nhập tay) ---');
    for (const tk of khongCoGia) {
      console.log(
        `  [${tk.hangHoa.maHangHoa}] ${tk.hangHoa.tenHangHoa} — tồn ${fmt(tk.soLuong)} ${tk.hangHoa.donViTinh || ''}`
      );
    }
    console.log('');
  }

  if (!APPLY) {
    console.log('>> Chưa ghi gì. Chạy lại với --apply để ghi vào DB.');
    return;
  }

  for (const r of seCapNhat) {
    r.tk.donGiaBinhQuan = r.donGia;
    r.tk.giaTriTon = r.giaTri;
    await r.tk.save();
  }
  console.log(`>> ĐÃ GHI ${seCapNhat.length} bản ghi tồn kho.`);
};

run()
  .catch((err) => {
    console.error('LỖI:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
