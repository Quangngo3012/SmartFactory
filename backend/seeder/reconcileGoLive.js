import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import xlsx from 'xlsx';
import HangHoa from '../models/HangHoa.js';
import TonKho from '../models/TonKho.js';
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
const REPORT_FILE = path.resolve(ROOT_DIR, `RECONCILIATION_REPORT_${new Date().toISOString().slice(0, 10)}.md`);
const EXCLUDED_REF_PREFIXES = ['AUTO_STOCK_RECON_'];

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

const parseDateParts = (value) => {
  const text = normalizeText(value);
  const parts = text.includes('/') ? text.split('/') : text.split('-');
  if (parts.length < 3) return null;
  const first = Number(parts[0]);
  const second = Number(parts[1]);
  const rawYear = Number(parts[2]);
  if (!Number.isFinite(first) || !Number.isFinite(second) || !Number.isFinite(rawYear)) return null;
  const year = rawYear < 100 ? Number(`20${rawYear}`) : rawYear;
  let day = first;
  let month = second;
  if (first <= 12 && second > 12) {
    month = first;
    day = second;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { day, month, year };
};

const parseVnDateKey = (value) => {
  const parsed = parseDateParts(value);
  if (!parsed) return '';
  const dd = String(parsed.day).padStart(2, '0');
  const mm = String(parsed.month).padStart(2, '0');
  return `${parsed.year}-${mm}-${dd}`;
};

const toVnDateKeyFromDate = (value) => {
  const date = new Date(value);
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  const parts = fmt.formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value ?? '0000';
  const month = parts.find((part) => part.type === 'month')?.value ?? '00';
  const day = parts.find((part) => part.type === 'day')?.value ?? '00';
  return `${year}-${month}-${day}`;
};

const parseVnDate = (value) => {
  const parsed = parseDateParts(value);
  if (!parsed) return null;
  const date = new Date(parsed.year, parsed.month - 1, parsed.day);
  return Number.isNaN(date.getTime()) ? null : date;
};

const getSheetRows = (workbook, sheetName) => {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];
  return xlsx.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' });
};

const buildExcelVoucherMap = (rows, type) => {
  const map = new Map();
  for (let index = 1; index < rows.length; index += 1) {
    const row = rows[index];
    const voucherNo = normalizeText(row[1]);
    const dateKey = parseVnDateKey(row[2]);
    const code = normalizeCode(row[7]);
    const quantity = parseNumber(row[10]);
    if (!voucherNo || !dateKey || !code || quantity <= 0) continue;
    const key = `${type}|${voucherNo}|${dateKey}`;
    const current = map.get(key) ?? { type, voucherNo, dateKey, items: new Map(), lineCount: 0 };
    current.items.set(code, (current.items.get(code) ?? 0) + quantity);
    current.lineCount += 1;
    map.set(key, current);
  }
  return map;
};

const accumulateByDayCodeType = (voucherMap) => {
  const agg = new Map();
  for (const voucher of voucherMap.values()) {
    for (const [code, qty] of voucher.items.entries()) {
      const key = `${voucher.type}|${voucher.dateKey}|${code}`;
      agg.set(key, (agg.get(key) ?? 0) + qty);
    }
  }
  return agg;
};

const buildExcelStockMap = (stockRows) => {
  const result = new Map();
  let headerIndex = stockRows.findIndex((row) => normalizeText(row[0]).toUpperCase() === 'STT');
  if (headerIndex < 0) headerIndex = 3;
  for (let i = headerIndex + 1; i < stockRows.length; i += 1) {
    const row = stockRows[i];
    const code = normalizeCode(row[1]);
    const ending = parseNumber(row[10]);
    if (!code) continue;
    result.set(code, ending);
  }
  return result;
};

const toComparableDbVoucherKey = (loaiPhieu, maPhieu, ngay) => {
  const type = loaiPhieu.startsWith('NHAP') ? 'IMPORT' : 'EXPORT';
  const dateKey = toVnDateKeyFromDate(ngay);
  const matched = String(maPhieu).match(/^(.+)-\d{8}-[NX](?:-\d+)?$/);
  const voucherNo = matched ? matched[1] : String(maPhieu);
  return `${type}|${voucherNo}|${dateKey}`;
};

const round3 = (num) => Math.round((num + Number.EPSILON) * 1000) / 1000;

const run = async () => {
  if (!process.env.MONGODB_URI) throw new Error('Missing MONGODB_URI');
  if (!fs.existsSync(INVENTORY_FILE)) throw new Error(`Missing inventory file: ${INVENTORY_FILE}`);

  await mongoose.connect(process.env.MONGODB_URI);

  const workbook = xlsx.readFile(INVENTORY_FILE);
  const importRows = getSheetRows(workbook, 'IMPORT');
  const exportRows = getSheetRows(workbook, 'EXPORT');
  const stockRows = getSheetRows(workbook, 'STOCK');

  const excelImport = buildExcelVoucherMap(importRows, 'IMPORT');
  const excelExport = buildExcelVoucherMap(exportRows, 'EXPORT');
  const excelVouchers = new Map([...excelImport, ...excelExport]);
  const excelDateKeys = Array.from(excelVouchers.keys()).map((key) => key.split('|')[2]).filter(Boolean);
  const excelMaxDateKey = excelDateKeys.length > 0 ? excelDateKeys.sort().at(-1) : null;
  const excelEndingStock = buildExcelStockMap(stockRows);

  const hangHoaList = await HangHoa.find({}, { maHangHoa: 1 });
  const codeById = new Map(hangHoaList.map((item) => [item._id.toString(), normalizeCode(item.maHangHoa)]));

  const dbVouchersRaw = await PhieuNhapXuat.find({}, {
    maPhieu: 1,
    loaiPhieu: 1,
    ngayThucHien: 1,
    phieuThamChieu: 1,
    danhSachHang: 1
  });
  const filteredDbVouchers = dbVouchersRaw.filter((voucher) => {
    const ref = normalizeText(voucher.phieuThamChieu);
    return !EXCLUDED_REF_PREFIXES.some((prefix) => ref.startsWith(prefix));
  });
  const dbVouchers = new Map();
  for (const voucher of filteredDbVouchers) {
    const key = toComparableDbVoucherKey(voucher.loaiPhieu, voucher.maPhieu, voucher.ngayThucHien);
    const current = dbVouchers.get(key) ?? { items: new Map(), maPhieu: voucher.maPhieu };
    for (const item of voucher.danhSachHang) {
      const code = codeById.get(String(item.hangHoa));
      if (!code) continue;
      current.items.set(code, (current.items.get(code) ?? 0) + Number(item.soLuong || 0));
    }
    dbVouchers.set(key, current);
  }

  const dbAgg = new Map();
  const dbAggAsOfExcel = new Map();
  let dbAfterExcelCount = 0;
  const yearCounter = new Map();
  for (const voucher of filteredDbVouchers) {
    const type = voucher.loaiPhieu.startsWith('NHAP') ? 'IMPORT' : 'EXPORT';
    const dateKey = toVnDateKeyFromDate(voucher.ngayThucHien);
    const voucherDate = new Date(voucher.ngayThucHien);
    const year = voucherDate.getUTCFullYear();
    yearCounter.set(year, (yearCounter.get(year) ?? 0) + 1);
    const isAfterExcel = excelMaxDateKey ? dateKey > excelMaxDateKey : false;
    if (isAfterExcel) dbAfterExcelCount += 1;
    for (const item of voucher.danhSachHang) {
      const code = codeById.get(String(item.hangHoa));
      if (!code) continue;
      const key = `${type}|${dateKey}|${code}`;
      const qty = Number(item.soLuong || 0);
      dbAgg.set(key, (dbAgg.get(key) ?? 0) + qty);
      if (!isAfterExcel) {
        dbAggAsOfExcel.set(key, (dbAggAsOfExcel.get(key) ?? 0) + qty);
      }
    }
  }

  const excelAgg = accumulateByDayCodeType(excelVouchers);

  const missingInDb = [];
  const quantityMismatch = [];
  for (const [key, excelVoucher] of excelVouchers.entries()) {
    const dbVoucher = dbVouchers.get(key);
    if (!dbVoucher) {
      missingInDb.push(key);
      continue;
    }
    const codeSet = new Set([...excelVoucher.items.keys(), ...dbVoucher.items.keys()]);
    for (const code of codeSet) {
      const excelQty = round3(excelVoucher.items.get(code) ?? 0);
      const dbQty = round3(dbVoucher.items.get(code) ?? 0);
      if (excelQty !== dbQty) {
        quantityMismatch.push({ key, code, excelQty, dbQty, delta: round3(dbQty - excelQty) });
      }
    }
  }

  const extraInDb = [];
  for (const key of dbVouchers.keys()) {
    if (!excelVouchers.has(key)) extraInDb.push(key);
  }

  const aggMismatch = [];
  const aggKeySet = new Set([...excelAgg.keys(), ...dbAgg.keys()]);
  for (const key of aggKeySet) {
    const excelQty = round3(excelAgg.get(key) ?? 0);
    const dbQty = round3(dbAgg.get(key) ?? 0);
    if (excelQty !== dbQty) {
      aggMismatch.push({ key, excelQty, dbQty, delta: round3(dbQty - excelQty) });
    }
  }

  const aggMismatchAsOfExcel = [];
  const aggAsOfKeySet = new Set([...excelAgg.keys(), ...dbAggAsOfExcel.keys()]);
  for (const key of aggAsOfKeySet) {
    const excelQty = round3(excelAgg.get(key) ?? 0);
    const dbQty = round3(dbAggAsOfExcel.get(key) ?? 0);
    if (excelQty !== dbQty) {
      aggMismatchAsOfExcel.push({ key, excelQty, dbQty, delta: round3(dbQty - excelQty) });
    }
  }

  const tonKhoDocs = await TonKho.find({}).populate('hangHoa', 'maHangHoa');
  const dbEndingStock = new Map(
    tonKhoDocs
      .filter((doc) => doc.hangHoa?.maHangHoa)
      .map((doc) => [normalizeCode(doc.hangHoa.maHangHoa), Number(doc.soLuong || 0)])
  );

  const stockMismatch = [];
  const stockCodeSet = new Set([...excelEndingStock.keys(), ...dbEndingStock.keys()]);
  for (const code of stockCodeSet) {
    const excelQty = round3(excelEndingStock.get(code) ?? 0);
    const dbQty = round3(dbEndingStock.get(code) ?? 0);
    if (excelQty !== dbQty) {
      stockMismatch.push({ code, excelQty, dbQty, delta: round3(dbQty - excelQty) });
    }
  }

  const phieuCount = await PhieuNhapXuat.countDocuments();
  const phieuCountUsed = filteredDbVouchers.length;
  const theKhoCount = await TheKho.countDocuments();
  const tonKhoCount = await TonKho.countDocuments();

  const reportLines = [
    '# RECONCILIATION REPORT - PRE GO LIVE',
    '',
    `- Thoi gian: ${new Date().toISOString()}`,
    `- File nguon: ${path.basename(INVENTORY_FILE)}`,
    '',
    '## 1) Tong quan doi soat',
    `- Excel IMPORT voucher keys: ${excelImport.size}`,
    `- Excel EXPORT voucher keys: ${excelExport.size}`,
    `- DB PhieuNhapXuat count: ${phieuCount}`,
    `- DB PhieuNhapXuat used for compare: ${phieuCountUsed}`,
    `- DB TheKho count: ${theKhoCount}`,
    `- DB TonKho count: ${tonKhoCount}`,
    `- Excel max date: ${excelMaxDateKey ?? 'N/A'}`,
    `- DB phieu sau moc Excel: ${dbAfterExcelCount}`,
    `- DB phan bo nam: ${Array.from(yearCounter.entries()).sort((a, b) => a[0] - b[0]).map(([year, count]) => `${year}:${count}`).join(', ')}`,
    '',
    '## 2) Mau chung tu IMPORT/EXPORT vs PhieuNhapXuat',
    `- Chung tu co trong Excel nhung thieu trong DB: ${missingInDb.length}`,
    `- Chung tu co trong DB nhung khong tim thay ben Excel: ${extraInDb.length}`,
    `- Lech so luong theo ma hang trong chung tu khop key: ${quantityMismatch.length}`,
    `- Lech tong theo ngay+loai+ma hang (bo qua format ma phieu): ${aggMismatch.length}`,
    `- Lech tong theo ngay+loai+ma hang (chi den moc Excel): ${aggMismatchAsOfExcel.length}`,
    '',
    '## 3) Doi chieu ton cuoi Excel vs TonKho',
    `- So ma hang lech ton cuoi: ${stockMismatch.length}`,
    '',
    '## 4) Khoanh vung nguyen nhan',
    '- Neu lech chung tu key cao: nghi ngo map ma phieu/ngay khi import lich su.',
    '- Neu lech ton cuoi nhieu ma: uu tien doi lai logic import history, so du opening, va tach giao dich phat sinh sau moc file Excel.',
    '- Neu chung tu khop nhung ton lech nhe: kiem tra giao dich phat sinh sau lan import cuoi.',
    '',
    '## 5) Ket luan GO/NO-GO',
    stockMismatch.length === 0 && missingInDb.length === 0 && extraInDb.length === 0 && quantityMismatch.length === 0
      ? '- KET LUAN: GO (du an toan go-live theo bo tieu chi doi soat nay).'
      : '- KET LUAN: NO-GO (can chinh them truoc go-live).',
    '',
    '## 6) Muc lech chi tiet (toi da 30 dong)',
    '',
    '### 6.1 Thieu chung tu tren DB',
    ...missingInDb.slice(0, 10).map((key) => `- ${key}`),
    '',
    '### 6.2 Chung tu du tren DB',
    ...extraInDb.slice(0, 10).map((key) => `- ${key}`),
    '',
    '### 6.3 Lech so luong theo chung tu',
    ...quantityMismatch.slice(0, 10).map((row) => `- ${row.key} | ${row.code} | Excel=${row.excelQty} | DB=${row.dbQty} | Delta=${row.delta}`),
    '',
    '### 6.3b Lech tong theo ngay+loai+ma hang',
    ...aggMismatch.slice(0, 10).map((row) => `- ${row.key} | Excel=${row.excelQty} | DB=${row.dbQty} | Delta=${row.delta}`),
    '',
    '### 6.3c Lech tong den moc Excel',
    ...aggMismatchAsOfExcel.slice(0, 10).map((row) => `- ${row.key} | Excel=${row.excelQty} | DB=${row.dbQty} | Delta=${row.delta}`),
    '',
    '### 6.4 Lech ton cuoi',
    ...stockMismatch.slice(0, 10).map((row) => `- ${row.code} | Excel=${row.excelQty} | DB=${row.dbQty} | Delta=${row.delta}`),
    ''
  ];

  fs.writeFileSync(REPORT_FILE, reportLines.join('\n'), 'utf8');

  console.log('RECONCILE_DONE');
  console.log(`REPORT_FILE=${REPORT_FILE}`);
  console.log(`MISSING_IN_DB=${missingInDb.length}`);
  console.log(`EXTRA_IN_DB=${extraInDb.length}`);
  console.log(`QTY_MISMATCH=${quantityMismatch.length}`);
  console.log(`AGG_MISMATCH=${aggMismatch.length}`);
  console.log(`AGG_MISMATCH_AS_OF_EXCEL=${aggMismatchAsOfExcel.length}`);
  console.log(`STOCK_MISMATCH=${stockMismatch.length}`);

  await mongoose.disconnect();
};

run().catch(async (error) => {
  console.error('RECONCILE_FAILED', error.message);
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  process.exit(1);
});
