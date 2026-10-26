import path from 'path';
import fs from 'fs';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import xlsx from 'xlsx';
import HangHoa from '../models/HangHoa.js';
import TonKho from '../models/TonKho.js';
import NguoiDung from '../models/NguoiDung.js';
import PhieuNhapXuat from '../models/PhieuNhapXuat.js';
import TheKho from '../models/TheKho.js';

dotenv.config();

const ROOT_DIR = path.resolve(process.cwd(), '..');
const findFileBy = (root, matcher) => {
  const files = fs.readdirSync(root);
  const found = files.find((name) => matcher(name.toLowerCase()));
  if (!found) throw new Error(`Khong tim thay file theo dieu kien trong ${root}`);
  return path.resolve(root, found);
};
const INVENTORY_FILE = findFileBy(ROOT_DIR, (name) => name.endsWith('.xlsx') && name.includes('2026'));

const normalizeText = (value) => String(value ?? '').trim();
const normalizeCode = (value) => normalizeText(value).replace(/\s+/g, '').toUpperCase();
const parseNumber = (value) => {
  const raw = normalizeText(value);
  if (!raw) return 0;
  const normalized = raw.replace(/\s/g, '').replace(',', '.').replace(/[^0-9.-]/g, '');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
};

const parseVnDate = (value) => {
  const text = normalizeText(value);
  const [day, month, year] = text.split('/');
  if (!day || !month || !year) return new Date();
  const normalizedYear = Number(year) < 100 ? Number(`20${year}`) : Number(year);
  const date = new Date(Date.UTC(normalizedYear, Number(month) - 1, Number(day), 12, 0, 0));
  return Number.isNaN(date.getTime()) ? new Date() : date;
};

const getSheetRows = (workbook, sheetName) => {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];
  return xlsx.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' });
};

const mergeItems = (items) => {
  const merged = new Map();
  for (const item of items) {
    const key = item.hangHoa.toString();
    const prev = merged.get(key);
    if (prev) {
      prev.soLuong += item.soLuong;
    } else {
      merged.set(key, { ...item });
    }
  }
  return Array.from(merged.values());
};

const runImportHistory = async () => {
  if (!process.env.MONGODB_URI) {
    throw new Error('Missing MONGODB_URI');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('MongoDB connected');

  const workbook = xlsx.readFile(INVENTORY_FILE);
  const importRows = getSheetRows(workbook, 'IMPORT');
  const exportRows = getSheetRows(workbook, 'EXPORT');
  const stockRows = getSheetRows(workbook, 'STOCK');

  const hangHoaList = await HangHoa.find({});
  const hangHoaByCode = new Map(hangHoaList.map((item) => [normalizeCode(item.maHangHoa), item]));

  const nguoiThucHien =
    (await NguoiDung.findOne({ vaiTro: 'THU_KHO', trangThai: 'HoatDong' })) ||
    (await NguoiDung.findOne({ vaiTro: 'ADMIN', trangThai: 'HoatDong' })) ||
    (await NguoiDung.findOne({}));

  if (!nguoiThucHien) {
    throw new Error('Khong tim thay NguoiDung de gan nguoiThucHien cho lich su phieu');
  }

  const openingByCode = new Map();
  let stockHeaderIndex = stockRows.findIndex((row) => normalizeText(row[0]).toUpperCase() === 'STT');
  if (stockHeaderIndex < 0) stockHeaderIndex = 3;
  for (let i = stockHeaderIndex + 1; i < stockRows.length; i += 1) {
    const row = stockRows[i];
    const maHang = normalizeCode(row[1]);
    if (!maHang) continue;
    openingByCode.set(maHang, parseNumber(row[6]));
  }

  const grouped = new Map();
  const addRow = (row, type) => {
    const maPhieu = normalizeText(row[1]);
    const ngay = parseVnDate(row[2]);
    const maHang = normalizeCode(row[7]);
    const soLuong = parseNumber(row[10]);
    if (!maPhieu || !maHang || soLuong <= 0) return;

    const hangHoa = hangHoaByCode.get(maHang);
    if (!hangHoa) return;

    const key = `${type}|${maPhieu}|${ngay.toISOString().slice(0, 10)}`;
    if (!grouped.has(key)) {
      grouped.set(key, {
        maPhieu,
        loaiPhieu: type === 'IMPORT' ? 'NHAP_MUA' : 'XUAT_SAN_XUAT',
        ngayThucHien: ngay,
        phieuThamChieu: normalizeText(row[15]),
        ghiChu: `${normalizeText(row[5])} -> ${normalizeText(row[6])}`.trim(),
        items: []
      });
    }
    grouped.get(key).items.push({
      hangHoa: hangHoa._id,
      maHangHoa: maHang,
      soLuong,
      donGia: 0
    });
  };

  for (let i = 1; i < importRows.length; i += 1) addRow(importRows[i], 'IMPORT');
  for (let i = 1; i < exportRows.length; i += 1) addRow(exportRows[i], 'EXPORT');

  const vouchers = Array.from(grouped.values())
    .map((voucher) => ({ ...voucher, items: mergeItems(voucher.items) }))
    .sort((a, b) => a.ngayThucHien - b.ngayThucHien);

  await PhieuNhapXuat.deleteMany({});
  await TheKho.deleteMany({});

  const runningByCode = new Map();
  for (const [code, qty] of openingByCode.entries()) {
    runningByCode.set(code, qty);
  }

  let createdPhieu = 0;
  let createdLedger = 0;
  const usedMaPhieu = new Set();

  for (const voucher of vouchers) {
    const dateTag = voucher.ngayThucHien.toISOString().slice(0, 10).replace(/-/g, '');
    const typeTag = voucher.loaiPhieu.startsWith('NHAP') ? 'N' : 'X';
    let finalMaPhieu = `${voucher.maPhieu}-${dateTag}-${typeTag}`;
    if (usedMaPhieu.has(finalMaPhieu)) {
      let attempt = 1;
      while (usedMaPhieu.has(`${finalMaPhieu}-${attempt}`)) {
        attempt += 1;
      }
      finalMaPhieu = `${finalMaPhieu}-${attempt}`;
    }
    usedMaPhieu.add(finalMaPhieu);

    const phieu = await PhieuNhapXuat.create({
      maPhieu: finalMaPhieu,
      loaiPhieu: voucher.loaiPhieu,
      nguoiThucHien: nguoiThucHien._id,
      ngayThucHien: voucher.ngayThucHien,
      phieuThamChieu: voucher.phieuThamChieu || '',
      danhSachHang: voucher.items.map((item) => ({
        hangHoa: item.hangHoa,
        soLuong: item.soLuong,
        donGia: 0
      })),
      trangThai: 'HOAN_THANH',
      ghiChu: voucher.ghiChu
    });
    createdPhieu += 1;

    const isNhap = voucher.loaiPhieu.startsWith('NHAP');
    const heSo = isNhap ? 1 : -1;

    const ledgerRows = voucher.items.map((item) => {
      const tonTruoc = runningByCode.get(item.maHangHoa) ?? 0;
      const tonSau = tonTruoc + item.soLuong * heSo;
      runningByCode.set(item.maHangHoa, tonSau);
      return {
        hangHoa: item.hangHoa,
        phieu: phieu._id,
        loaiGiaoDich: isNhap ? 'NHAP' : 'XUAT',
        soLuongGiaoDich: item.soLuong,
        tonTruoc,
        tonSau,
        phieuThamChieu: finalMaPhieu,
        dienGiai: voucher.ghiChu || '',
        nguoiThucHien: nguoiThucHien._id,
        ngayGiaoDich: voucher.ngayThucHien
      };
    });

    if (ledgerRows.length > 0) {
      await TheKho.insertMany(ledgerRows);
      createdLedger += ledgerRows.length;
    }
  }

  const tonKhoDocs = await TonKho.find({}).populate('hangHoa', 'maHangHoa');
  for (const tk of tonKhoDocs) {
    const code = tk.hangHoa?.maHangHoa;
    if (!code) continue;
    if (runningByCode.has(code)) {
      tk.soLuong = Math.max(0, runningByCode.get(code));
      await tk.save();
    }
  }

  console.log('HISTORY_IMPORT_DONE');
  console.log(`PhieuNhapXuat: ${createdPhieu}`);
  console.log(`TheKho: ${createdLedger}`);
  console.log(`Distinct balances: ${runningByCode.size}`);

  await mongoose.disconnect();
};

runImportHistory().catch(async (error) => {
  console.error('HISTORY_IMPORT_FAILED', error.message);
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  process.exit(1);
});
