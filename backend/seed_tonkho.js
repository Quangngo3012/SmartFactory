import mongoose from 'mongoose';
import dotenv from 'dotenv';
import HangHoa from './models/HangHoa.js';
import TonKho from './models/TonKho.js';
import logger from './utils/logger.js';

dotenv.config();

const seedTonKho = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to DB');

    const hangHoasList = await HangHoa.find({});
    if (hangHoasList.length === 0) {
      console.log('Không có hàng hoá nào.');
      process.exit(0);
    }

    await TonKho.deleteMany({});
    console.log('Đã xóa tồn kho cũ.');

    const tonKhoData = hangHoasList.map(hh => {
      let soLuong = 0;
      if (hh.loaiHangHoa === 'VAT_TU') soLuong = Math.floor(Math.random() * 4900) + 100;
      if (hh.loaiHangHoa === 'BAN_THANH_PHAM') soLuong = Math.floor(Math.random() * 90) + 10;
      if (hh.loaiHangHoa === 'THANH_PHAM') soLuong = Math.floor(Math.random() * 50);

      return {
        hangHoa: hh._id,
        soLuong,
        viTri: 'Kho Tổng'
      };
    });

    await TonKho.insertMany(tonKhoData);
    console.log(`Đã seed ${tonKhoData.length} records Tồn Kho.`);
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};

seedTonKho();
