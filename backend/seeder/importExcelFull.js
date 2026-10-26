import path from 'path';
import fs from 'fs';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import xlsx from 'xlsx';
import HangHoa from '../models/HangHoa.js';
import DinhMucBOM from '../models/DinhMucBOM.js';
import TonKho from '../models/TonKho.js';

dotenv.config();

const ROOT_DIR = path.resolve(process.cwd(), '..');
const findFileBy = (root, matcher) => {
  const files = fs.readdirSync(root);
  const found = files.find((name) => matcher(name.toLowerCase()));
  if (!found) throw new Error(`Khong tim thay file theo dieu kien trong ${root}`);
  return path.resolve(root, found);
};
const INVENTORY_FILE = findFileBy(ROOT_DIR, (name) => name.endsWith('.xlsx') && name.includes('2026'));
const BOM_FILE = findFileBy(ROOT_DIR, (name) => name.endsWith('.xlsx') && name.includes('bom'));

const parseNumber = (value) => {
  if (value === null || value === undefined) return 0;
  const str = String(value).trim();
  if (!str) return 0;
  const normalized = str.replace(/\s/g, '').replace(',', '.').replace(/[^0-9.-]/g, '');
  const numberValue = Number(normalized);
  return Number.isFinite(numberValue) ? numberValue : 0;
};

const normalizeText = (value) => String(value ?? '').trim();

const mapLoaiHang = (text) => {
  const t = normalizeText(text).toLowerCase();
  if (t.includes('bán thành phẩm')) return 'BAN_THANH_PHAM';
  if (t.includes('thành phẩm')) return 'THANH_PHAM';
  if (t.includes('vật tư') || t.includes('nvl') || t.includes('nhà cung cấp')) return 'VAT_TU';
  return 'VAT_TU';
};

const buildSheetRows = (workbook, sheetName) => {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];
  return xlsx.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' });
};

const importRawSheets = async (inventoryWb, bomWb) => {
  const rawCollection = mongoose.connection.db.collection('DuLieuExcelRaw');
  await rawCollection.deleteMany({});

  const rawDocs = [];
  for (const name of inventoryWb.SheetNames) {
    const rows = buildSheetRows(inventoryWb, name);
    rawDocs.push({
      source: 'Theo dõi tồn kho -2026.xlsx',
      sheetName: name,
      rowCount: rows.length,
      rows,
      importedAt: new Date()
    });
  }
  for (const name of bomWb.SheetNames) {
    const rows = buildSheetRows(bomWb, name);
    rawDocs.push({
      source: 'PRODUCT BOM.xlsx',
      sheetName: name,
      rowCount: rows.length,
      rows,
      importedAt: new Date()
    });
  }

  if (rawDocs.length > 0) {
    await rawCollection.insertMany(rawDocs, { ordered: false });
  }
};

const collectHangHoaAndTonKho = (inventoryWb) => {
  const byCode = new Map();
  const tonKhoByCode = new Map();

  const upsertHang = (code, name, loaiText, dvt) => {
    const maHangHoa = normalizeText(code);
    if (!maHangHoa) return;
    const existing = byCode.get(maHangHoa);
    const next = {
      maHangHoa,
      tenHangHoa: normalizeText(name) || existing?.tenHangHoa || maHangHoa,
      loaiHangHoa: mapLoaiHang(loaiText || existing?.loaiHangHoa),
      donViTinh: normalizeText(dvt) || existing?.donViTinh || 'cái'
    };
    byCode.set(maHangHoa, next);
  };

  const dmRows = buildSheetRows(inventoryWb, 'dm');
  for (let i = 1; i < dmRows.length; i += 1) {
    const row = dmRows[i];
    upsertHang(row[0], row[1], row[4], row[2]);
  }

  const tonKhoRows = buildSheetRows(inventoryWb, 'TỒN KHO TP');
  for (let i = 2; i < tonKhoRows.length; i += 1) {
    const row = tonKhoRows[i];
    upsertHang(row[2], row[3], row[6], row[7]);
  }

  const stockRows = buildSheetRows(inventoryWb, 'STOCK');
  let stockHeaderIndex = stockRows.findIndex((r) => normalizeText(r[0]).toUpperCase() === 'STT');
  if (stockHeaderIndex < 0) stockHeaderIndex = 3;
  for (let i = stockHeaderIndex + 1; i < stockRows.length; i += 1) {
    const row = stockRows[i];
    const code = row[1];
    upsertHang(code, row[2], row[3], row[4]);
    const qty = parseNumber(row[10]);
    if (normalizeText(code)) {
      tonKhoByCode.set(normalizeText(code), qty);
    }
  }

  const importRows = buildSheetRows(inventoryWb, 'IMPORT');
  for (let i = 1; i < importRows.length; i += 1) {
    const row = importRows[i];
    upsertHang(row[7], row[8], row[9], row[11]);
  }

  const exportRows = buildSheetRows(inventoryWb, 'EXPORT');
  for (let i = 1; i < exportRows.length; i += 1) {
    const row = exportRows[i];
    upsertHang(row[7], row[8], row[9], row[11]);
  }

  return { byCode, tonKhoByCode };
};

const collectBomRows = (bomWb) => {
  const relations = [];

  const addRelation = (parentCode, childCode, childName, childDvt, qty) => {
    const parent = normalizeText(parentCode);
    const child = normalizeText(childCode);
    const quantity = parseNumber(qty);
    if (!parent || !child || quantity <= 0) return;
    relations.push({
      parentCode: parent,
      childCode: child,
      childName: normalizeText(childName) || child,
      childDvt: normalizeText(childDvt) || 'cái',
      qty: quantity
    });
  };

  const sheetsToParse = [
    { name: 'BOM TP GHẾ', parentIdx: 0, childIdx: 1, childNameIdx: 2, dvtIdx: 3, qtyIdx: 4, skip: 1 },
    { name: 'BOM TP GỐI', parentIdx: 0, childIdx: 1, childNameIdx: 2, dvtIdx: 3, qtyIdx: 5, skip: 1 },
    { name: 'BOM BTP GỐI', parentIdx: 2, childIdx: 3, childNameIdx: 4, dvtIdx: 5, qtyIdx: 7, skip: 1 },
    { name: 'BOM BTP GHẾ', parentIdx: 0, childIdx: 2, childNameIdx: 3, dvtIdx: 4, qtyIdx: 5, skip: 1 },
    { name: 'BOM BTP COMPOSITE', parentIdx: 0, childIdx: 2, childNameIdx: 3, dvtIdx: 4, qtyIdx: 5, skip: 1 },
    { name: 'BOM TÚI COMBO', parentIdx: 0, childIdx: 4, childNameIdx: 5, dvtIdx: 6, qtyIdx: 7, skip: 1 }
  ];

  for (const cfg of sheetsToParse) {
    const rows = buildSheetRows(bomWb, cfg.name);
    for (let i = cfg.skip; i < rows.length; i += 1) {
      const row = rows[i];
      addRelation(row[cfg.parentIdx], row[cfg.childIdx], row[cfg.childNameIdx], row[cfg.dvtIdx], row[cfg.qtyIdx]);
    }
  }

  return relations;
};

const runImport = async () => {
  if (!process.env.MONGODB_URI) {
    throw new Error('Missing MONGODB_URI');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('MongoDB connected');

  const inventoryWb = xlsx.readFile(INVENTORY_FILE);
  const bomWb = xlsx.readFile(BOM_FILE);

  await importRawSheets(inventoryWb, bomWb);
  console.log('Stored raw Excel snapshots into DuLieuExcelRaw');

  const { byCode, tonKhoByCode } = collectHangHoaAndTonKho(inventoryWb);
  const bomRelations = collectBomRows(bomWb);

  for (const relation of bomRelations) {
    if (!byCode.has(relation.parentCode)) {
      byCode.set(relation.parentCode, {
        maHangHoa: relation.parentCode,
        tenHangHoa: relation.parentCode,
        loaiHangHoa: 'THANH_PHAM',
        donViTinh: 'cái'
      });
    }
    if (!byCode.has(relation.childCode)) {
      byCode.set(relation.childCode, {
        maHangHoa: relation.childCode,
        tenHangHoa: relation.childName,
        loaiHangHoa: 'VAT_TU',
        donViTinh: relation.childDvt
      });
    }
  }

  await HangHoa.deleteMany({});
  await DinhMucBOM.deleteMany({});
  await TonKho.deleteMany({});

  const hangHoaDocs = Array.from(byCode.values());
  await HangHoa.insertMany(hangHoaDocs, { ordered: false });
  const insertedHangHoa = await HangHoa.find({});
  const hangIdByCode = new Map(insertedHangHoa.map((item) => [item.maHangHoa, item]));

  const bomMap = new Map();
  for (const relation of bomRelations) {
    const parent = hangIdByCode.get(relation.parentCode);
    const child = hangIdByCode.get(relation.childCode);
    if (!parent || !child) continue;
    if (!bomMap.has(parent._id.toString())) {
      bomMap.set(parent._id.toString(), {
        thanhPhamId: parent._id,
        danhSachVatTu: []
      });
    }
    bomMap.get(parent._id.toString()).danhSachVatTu.push({
      vatTuId: child._id,
      soLuong: relation.qty,
      haoHut_PhanTram: 0
    });
  }

  if (bomMap.size > 0) {
    await DinhMucBOM.insertMany(Array.from(bomMap.values()), { ordered: false });
  }

  const tonKhoDocs = [];
  for (const [code, qty] of tonKhoByCode.entries()) {
    const hangHoa = hangIdByCode.get(code);
    if (!hangHoa) continue;
    tonKhoDocs.push({
      hangHoa: hangHoa._id,
      soLuong: qty > 0 ? qty : 0,
      viTri: 'Kho Tổng'
    });
  }

  if (tonKhoDocs.length > 0) {
    await TonKho.insertMany(tonKhoDocs, { ordered: false });
  }

  const rawCollection = mongoose.connection.db.collection('DuLieuExcelRaw');
  const rawCount = await rawCollection.countDocuments();
  const hangHoaCount = await HangHoa.countDocuments();
  const bomCount = await DinhMucBOM.countDocuments();
  const tonKhoCount = await TonKho.countDocuments();

  console.log('IMPORT_DONE');
  console.log(`DuLieuExcelRaw: ${rawCount}`);
  console.log(`HangHoa: ${hangHoaCount}`);
  console.log(`DinhMucBOM: ${bomCount}`);
  console.log(`TonKho: ${tonKhoCount}`);

  await mongoose.disconnect();
};

runImport().catch(async (error) => {
  console.error('IMPORT_FAILED', error.message);
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  process.exit(1);
});
