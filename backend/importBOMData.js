/**
 * Script import HangHoa + DinhMucBOM từ dữ liệu normalized_product_bom
 * Chạy: node importBOMData.js
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createReadStream } from 'fs';
import csvParser from 'csv-parser';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import HangHoa from './models/HangHoa.js';
import DinhMucBOM from './models/DinhMucBOM.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });

const DATA_DIR = 'C:/Users/user/Documents/Codex/2026-05-17/files-mentioned-by-the-user-product/normalized_product_bom';
const ITEMS_CSV = path.join(DATA_DIR, 'items_normalized.csv');
const BOM_CSV   = path.join(DATA_DIR, 'bom_lines_normalized.csv');

// ─── helpers ─────────────────────────────────────────────────────────────────

function readCSV(filePath) {
  return new Promise((resolve, reject) => {
    const rows = [];
    createReadStream(filePath)
      .pipe(csvParser({
        bom: true,
        mapHeaders: ({ header }) => header.replace(/^﻿/, '').trim(),
      }))
      .on('data', row => rows.push(row))
      .on('end', () => resolve(rows))
      .on('error', reject);
  });
}

/**
 * Suy ra loaiHangHoa từ cột roles + source_sheets của items_normalized.csv
 *
 * Quy tắc:
 *   - roles có root_model VÀ source_sheets có "BOM TP " → THANH_PHAM
 *   - roles có root_model (chỉ BOM BTP / TÚI COMBO)    → BAN_THANH_PHAM
 *   - roles có parent (không có root_model)             → BAN_THANH_PHAM
 *   - chỉ là component / part                          → VAT_TU
 */
function determineLoaiHangHoa(roles = '', sourceSheets = '') {
  const hasRootModel = roles.includes('root_model');
  const hasParent    = roles.includes('parent');
  const hasTPSheet   = /BOM TP /i.test(sourceSheets); // BOM TP GHẾ, BOM TP GỐI

  if (hasRootModel) {
    return hasTPSheet ? 'THANH_PHAM' : 'BAN_THANH_PHAM';
  }
  if (hasParent) return 'BAN_THANH_PHAM';
  return 'VAT_TU';
}

/**
 * Chọn số lượng theo quy tắc import_contract.md:
 *   BTP_COMPOSITE → bom_qty_robot_frp → bom_qty_new → bom_qty
 */
function resolveQty(row) {
  const toNum = v => (v !== '' && v != null && !isNaN(parseFloat(v))) ? parseFloat(v) : null;

  if (row.bom_category === 'BTP_COMPOSITE') {
    const q = toNum(row.bom_qty_robot_frp);
    if (q !== null) return q;
  }
  const qNew = toNum(row.bom_qty_new);
  if (qNew !== null) return qNew;
  return toNum(row.bom_qty);
}

// ─── main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('🔌 Kết nối MongoDB...');
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Kết nối thành công\n');

  // ── PHASE 1: Upsert HangHoa ─────────────────────────────────────────────────
  console.log('📦 PHASE 1 — Import HangHoa (items_normalized.csv)');
  const itemRows = await readCSV(ITEMS_CSV);
  console.log(`   Đọc được ${itemRows.length} items`);

  let hhInserted = 0, hhUpdated = 0, hhSkipped = 0;

  const hhOps = itemRows.map(row => {
    const code = (row.item_code || '').trim();
    if (!code) { hhSkipped++; return null; }

    const name    = (row.primary_name || '').trim() || code; // fallback về code nếu tên trống
    const uom     = (row.primary_uom  || '').trim() || 'cái';
    const loai    = determineLoaiHangHoa(row.roles || '', row.source_sheets || '');

    return {
      updateOne: {
        filter: { maHangHoa: code },
        update: { $set: { maHangHoa: code, tenHangHoa: name, donViTinh: uom, loaiHangHoa: loai } },
        upsert: true,
      },
    };
  }).filter(Boolean);

  if (hhOps.length > 0) {
    const res = await HangHoa.bulkWrite(hhOps, { ordered: false });
    hhInserted = res.upsertedCount;
    hhUpdated  = res.modifiedCount;
  }

  console.log(`   ✅ Thêm mới: ${hhInserted}  |  Cập nhật: ${hhUpdated}  |  Bỏ qua: ${hhSkipped}\n`);

  // ── PHASE 2: Upsert DinhMucBOM ──────────────────────────────────────────────
  console.log('📋 PHASE 2 — Import DinhMucBOM (bom_lines_normalized.csv)');
  const bomRows = await readCSV(BOM_CSV);
  console.log(`   Đọc được ${bomRows.length} dòng BOM`);

  // Tải toàn bộ HangHoa vào Map để tra cứu nhanh
  const allHH  = await HangHoa.find({}, 'maHangHoa _id').lean();
  const hhMap  = new Map(allHH.map(h => [h.maHangHoa, h._id]));

  // Lọc dòng hợp lệ + áp dụng quy tắc số lượng
  let skippedNoQty = 0, skippedNoComponent = 0;

  const validLines = [];
  const seenKeys   = new Set(); // dedup (parent_code, component_code)

  for (const row of bomRows) {
    const parentCode    = (row.parent_code    || '').trim();
    const componentCode = (row.component_code || '').trim();
    const qty           = resolveQty(row);

    if (!parentCode || !componentCode) { skippedNoComponent++; continue; }
    if (qty === null || qty <= 0)       { skippedNoQty++;       continue; }

    // Giữ dòng cuối khi trùng (parent, component) — xử lý 32 duplicates
    const key = `${parentCode}||${componentCode}`;
    // Đơn giản: overwrite, dùng Map để giữ lại giá trị sau cùng
    validLines.push({ parentCode, componentCode, qty, key });
  }

  // Dedup: giữ dòng CUỐI cùng cho mỗi (parent, component)
  const dedupMap = new Map();
  for (const line of validLines) {
    dedupMap.set(line.key, line);
  }
  const dedupLines = [...dedupMap.values()];

  console.log(`   Dòng hợp lệ sau dedup: ${dedupLines.length}  |  Bỏ qua thiếu qty: ${skippedNoQty}  |  Bỏ qua thiếu mã: ${skippedNoComponent}`);

  // Nhóm theo parent_code
  const groups = new Map();
  for (const line of dedupLines) {
    if (!groups.has(line.parentCode)) groups.set(line.parentCode, []);
    groups.get(line.parentCode).push(line);
  }

  console.log(`   Số sản phẩm cha (BOM): ${groups.size}`);

  let bomUpserted = 0, bomSkippedNoParent = 0, bomSkippedNoComponents = 0;

  for (const [parentCode, lines] of groups) {
    const parentId = hhMap.get(parentCode);
    if (!parentId) {
      bomSkippedNoParent++;
      console.warn(`   ⚠️  Không tìm thấy HangHoa cho parent_code: ${parentCode}`);
      continue;
    }

    const danhSachVatTu = [];
    for (const line of lines) {
      const vtId = hhMap.get(line.componentCode);
      if (!vtId) {
        console.warn(`   ⚠️  Không tìm thấy HangHoa cho component_code: ${line.componentCode} (parent: ${parentCode})`);
        continue;
      }
      danhSachVatTu.push({
        vatTuId: vtId,
        soLuong: line.qty,
        haoHut_PhanTram: 0,
      });
    }

    if (danhSachVatTu.length === 0) { bomSkippedNoComponents++; continue; }

    await DinhMucBOM.findOneAndUpdate(
      { thanhPhamId: parentId },
      { $set: { thanhPhamId: parentId, danhSachVatTu, trangThai: 'DANG_SU_DUNG' } },
      { upsert: true, new: true }
    );
    bomUpserted++;
  }

  console.log(`   ✅ BOM upserted: ${bomUpserted}  |  Bỏ qua không có parent: ${bomSkippedNoParent}  |  Bỏ qua không có components: ${bomSkippedNoComponents}\n`);

  // ── Tổng kết ────────────────────────────────────────────────────────────────
  console.log('═══════════════════════════════════════════════');
  console.log('📊 KẾT QUẢ IMPORT');
  console.log(`   HangHoa : thêm mới ${hhInserted}, cập nhật ${hhUpdated}`);
  console.log(`   DinhMucBOM: upsert ${bomUpserted} BOM`);
  console.log('═══════════════════════════════════════════════');

  await mongoose.disconnect();
  console.log('🔌 Đã ngắt kết nối MongoDB');
}

main().catch(err => {
  console.error('❌ Lỗi:', err);
  mongoose.disconnect();
  process.exit(1);
});
