import fs from 'fs';
import csv from 'csv-parser';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import HangHoa from '../models/HangHoa.js';
import DinhMucBOM from '../models/DinhMucBOM.js';

dotenv.config();

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB connected for seeding');
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
};

const parseVietnameseNumber = (str) => {
  if (!str) return 0;
  // Replace comma with dot and remove non-numeric chars except dot/minus
  return parseFloat(str.replace(',', '.').replace(/[^0-9.-]+/g, ''));
};

const importData = async () => {
  console.log('Starting data import (Robust Version)...');
  
  // 1. Clear old data
  await HangHoa.deleteMany({});
  await DinhMucBOM.deleteMany({});
  console.log('Cleared old data');

  // 2. Import HangHoa from Ton Kho CSV
  const tonKhoPath = path.resolve(process.cwd(), '../Theo dõi tồn kho -2026.xlsx - TỒN KHO TP.csv');
  const tonKhoRows = [];
  const tonKhoStream = fs.createReadStream(tonKhoPath).pipe(csv({ skipLines: 1 }));
  
  for await (const row of tonKhoStream) {
    // We use indices or flexible header matching because of duplicate/Vietnamese headers
    const values = Object.values(row);
    const maHang = values[2]; // Mã hàng
    const tenHang = values[3]; // Tên hàng
    const dvt = values[7]; // ĐVT
    
    if (maHang && maHang !== 'Mã hàng') {
      await HangHoa.findOneAndUpdate(
        { maHangHoa: maHang.trim() },
        {
          tenHangHoa: tenHang?.trim(),
          loaiHangHoa: 'THANH_PHAM',
          donViTinh: dvt?.trim() || 'cái'
        },
        { upsert: true, new: true }
      );
    }
  }
  console.log('Imported Thành Phẩm from Tồn Kho CSV');

  // 3. Import BOM and remaining HangHoa
  const bomPath = path.resolve(process.cwd(), '../PRODUCT BOM - BOM TP GHẾ.csv');
  const bomStream = fs.createReadStream(bomPath).pipe(csv());
  const bomMap = new Map();

  for await (const row of bomStream) {
    // Handle potential BOM (Byte Order Mark) in headers by checking key inclusion
    const parentCode = (row['Model code'] || row['\ufeffModel code'])?.trim();
    const childCode = row['Mã hàng']?.trim();
    const childName = row['Tên mặt hàng']?.trim();
    const childDvt = row['Đvt']?.trim() || 'cái';
    const bomQtyStr = row['BOM'];

    if (!parentCode || !childCode) continue;

    // Ensure Parent exists
    await HangHoa.findOneAndUpdate(
      { maHangHoa: parentCode },
      { 
        $setOnInsert: { 
          tenHangHoa: parentCode,
          loaiHangHoa: 'THANH_PHAM',
          donViTinh: 'cái'
        }
      },
      { upsert: true }
    );

    // Ensure Child exists
    await HangHoa.findOneAndUpdate(
      { maHangHoa: childCode },
      {
        tenHangHoa: childName,
        loaiHangHoa: 'VAT_TU',
        donViTinh: childDvt
      },
      { upsert: true }
    );

    const qty = parseVietnameseNumber(bomQtyStr);
    if (!bomMap.has(parentCode)) bomMap.set(parentCode, []);
    bomMap.get(parentCode).push({ childCode, qty });
  }

  // 4. Create BOM entries
  console.log('Creating BOM entries...');
  for (const [parentCode, components] of bomMap.entries()) {
    const parentObj = await HangHoa.findOne({ maHangHoa: parentCode });
    if (!parentObj) continue;

    const danhSachVatTu = [];
    for (const comp of components) {
      const childObj = await HangHoa.findOne({ maHangHoa: comp.childCode });
      if (childObj) {
        danhSachVatTu.push({
          vatTuId: childObj._id,
          soLuong: comp.qty,
          haoHut_PhanTram: 0
        });
      }
    }

    if (danhSachVatTu.length > 0) {
      await DinhMucBOM.findOneAndUpdate(
        { thanhPhamId: parentObj._id },
        { danhSachVatTu, trangThai: 'DANG_SU_DUNG' },
        { upsert: true }
      );
    }
  }

  console.log(`Import complete! Total HangHoa: ${await HangHoa.countDocuments()}, Total BOM: ${await DinhMucBOM.countDocuments()}`);
  process.exit(0);
};

connectDB().then(() => importData());
