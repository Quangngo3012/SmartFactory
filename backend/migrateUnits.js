import mongoose from 'mongoose';
import dotenv from 'dotenv';
import HangHoa from './models/HangHoa.js';

dotenv.config();

const MAPPING = {
  'm':       'Met',
  'M':       'Met',
  'met':     'Met',
  'Met':     'Met',
  'metter':  'Met',
  'Metter':  'Met',
  'meter':   'Met',
  'Meter':   'Met',
  'cái':     'Cái',
  'Cai':     'Cái',
  'cai':     'Cái',
  'chiếc':   'Cái',
  'Chiếc':   'Cái',
  'chiec':   'Cái',
  'bộ':      'Bộ',
  'Bo':      'Bộ',
  'bo':      'Bộ',
};

const run = async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Đã kết nối DB');

  let total = 0;
  for (const [from, to] of Object.entries(MAPPING)) {
    if (from === to) continue;
    const result = await HangHoa.updateMany(
      { donViTinh: from },
      { $set: { donViTinh: to } }
    );
    if (result.modifiedCount > 0) {
      console.log(`  "${from}" → "${to}": ${result.modifiedCount} bản ghi`);
      total += result.modifiedCount;
    }
  }

  console.log(`\nHoàn tất. Đã chuẩn hóa ${total} bản ghi.`);
  await mongoose.disconnect();
};

run().catch(err => { console.error(err); process.exit(1); });
