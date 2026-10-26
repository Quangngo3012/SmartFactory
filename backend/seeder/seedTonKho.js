import mongoose from 'mongoose';
import dotenv from 'dotenv';
import HangHoa from '../models/HangHoa.js';
import TonKho from '../models/TonKho.js';

dotenv.config();

const seedTonKho = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB Connected');

    const hangHoasList = await HangHoa.find({});
    
    if (hangHoasList.length === 0) {
      console.log('Chưa có hàng hoá nào trong hệ thống!');
      process.exit(1);
    }

    await TonKho.deleteMany({});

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
    console.log(`Đã tạo dữ liệu Tồn Kho giả lập cho ${tonKhoData.length} mặt hàng.`);
    process.exit();
  } catch (error) {
    console.error('Lỗi khi seed Tồn kho:', error);
    process.exit(1);
  }
};

seedTonKho();
