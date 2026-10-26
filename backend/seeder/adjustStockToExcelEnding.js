import fs from 'fs';
import path from 'path';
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
const TAG = 'AUTO_STOCK_RECON_2026-05-13';

const normalizeText = (value) => String(value ?? '').trim();
const normalizeCode = (value) =>
  normalizeText(value)
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');

const parseNumber = (value) => {
  const raw = normalizeText(value);
  if (!raw) return 0;
  const normalized = raw.replace(/\s/g, '').replace(',', '.').replace(/[^0-9.-]/g, '');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
};

const buildExcelEndingMap = (stockRows) => {
  const map = new Map();
  let headerIndex = stockRows.findIndex((row) => normalizeText(row[0]).toUpperCase() === 'STT');
  if (headerIndex < 0) headerIndex = 3;
  for (let i = headerIndex + 1; i < stockRows.length; i += 1) {
    const row = stockRows[i];
    const code = normalizeCode(row[1]);
    const ending = parseNumber(row[10]);
    if (!code) continue;
    map.set(code, ending);
  }
  return map;
};

const run = async () => {
  if (!process.env.MONGODB_URI) throw new Error('Missing MONGODB_URI');
  await mongoose.connect(process.env.MONGODB_URI);

  const existed = await PhieuNhapXuat.countDocuments({ phieuThamChieu: TAG });
  if (existed > 0) {
    console.log(`ADJUST_SKIP: already adjusted with tag ${TAG}`);
    await mongoose.disconnect();
    return;
  }

  const wb = xlsx.readFile(INVENTORY_FILE);
  const stockRows = xlsx.utils.sheet_to_json(wb.Sheets.STOCK, { header: 1, raw: false, defval: '' });
  const excelEnding = buildExcelEndingMap(stockRows);

  const user =
    (await NguoiDung.findOne({ vaiTro: 'ADMIN', trangThai: 'HoatDong' })) ||
    (await NguoiDung.findOne({ vaiTro: 'THU_KHO', trangThai: 'HoatDong' })) ||
    (await NguoiDung.findOne({}));
  if (!user) throw new Error('Khong tim thay user de tao phieu dieu chinh');

  const hangHoaList = await HangHoa.find({}, { maHangHoa: 1 });
  const hhByCode = new Map(hangHoaList.map((doc) => [normalizeCode(doc.maHangHoa), doc]));
  const tonKhoList = await TonKho.find({});
  const tonByHhId = new Map(tonKhoList.map((doc) => [String(doc.hangHoa), doc]));

  const importItems = [];
  const exportItems = [];
  const ledgerImport = [];
  const ledgerExport = [];

  for (const [code, excelQty] of excelEnding.entries()) {
    const hh = hhByCode.get(code);
    if (!hh) continue;
    const tk = tonByHhId.get(String(hh._id));
    const dbQty = tk ? Number(tk.soLuong || 0) : 0;
    const delta = Math.round((excelQty - dbQty) * 1000) / 1000;
    if (Math.abs(delta) < 0.001) continue;

    const tonTruoc = dbQty;
    const tonSau = excelQty;
    if (delta > 0) {
      importItems.push({ hangHoa: hh._id, soLuong: delta, donGia: 0 });
      ledgerImport.push({ hangHoa: hh._id, soLuongGiaoDich: delta, tonTruoc, tonSau });
    } else {
      const qty = Math.abs(delta);
      exportItems.push({ hangHoa: hh._id, soLuong: qty, donGia: 0 });
      ledgerExport.push({ hangHoa: hh._id, soLuongGiaoDich: qty, tonTruoc, tonSau });
    }
  }

  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const now = new Date('2026-05-14T08:00:00.000Z');
    let created = 0;

    if (importItems.length > 0) {
      const [phieuNhap] = await PhieuNhapXuat.create([{
        maPhieu: `ADJ-N-${Date.now()}`,
        loaiPhieu: 'NHAP_MUA',
        nguoiThucHien: user._id,
        ngayThucHien: now,
        phieuThamChieu: TAG,
        danhSachHang: importItems,
        trangThai: 'HOAN_THANH',
        ghiChu: 'Dieu chinh ton kho theo doi soat Excel'
      }], { session });

      const rows = ledgerImport.map((entry) => ({
        ...entry,
        phieu: phieuNhap._id,
        loaiGiaoDich: 'NHAP',
        phieuThamChieu: TAG,
        dienGiai: 'Dieu chinh ton kho theo doi soat Excel',
        nguoiThucHien: user._id,
        ngayGiaoDich: now
      }));
      if (rows.length > 0) await TheKho.insertMany(rows, { session });
      created += 1;
    }

    if (exportItems.length > 0) {
      const [phieuXuat] = await PhieuNhapXuat.create([{
        maPhieu: `ADJ-X-${Date.now()}`,
        loaiPhieu: 'XUAT_SAN_XUAT',
        nguoiThucHien: user._id,
        ngayThucHien: now,
        phieuThamChieu: TAG,
        danhSachHang: exportItems,
        trangThai: 'HOAN_THANH',
        ghiChu: 'Dieu chinh ton kho theo doi soat Excel'
      }], { session });

      const rows = ledgerExport.map((entry) => ({
        ...entry,
        phieu: phieuXuat._id,
        loaiGiaoDich: 'XUAT',
        phieuThamChieu: TAG,
        dienGiai: 'Dieu chinh ton kho theo doi soat Excel',
        nguoiThucHien: user._id,
        ngayGiaoDich: now
      }));
      if (rows.length > 0) await TheKho.insertMany(rows, { session });
      created += 1;
    }

    for (const [code, excelQty] of excelEnding.entries()) {
      const hh = hhByCode.get(code);
      if (!hh) continue;
      await TonKho.updateOne(
        { hangHoa: hh._id },
        { $set: { soLuong: excelQty, viTri: 'Kho Tổng' } },
        { upsert: true, session }
      );
    }

    await session.commitTransaction();
    console.log(`ADJUST_DONE vouchers=${created} importItems=${importItems.length} exportItems=${exportItems.length}`);
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
    await mongoose.disconnect();
  }
};

run().catch(async (error) => {
  console.error('ADJUST_FAILED', error.message);
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  process.exit(1);
});
