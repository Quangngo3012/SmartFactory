import mongoose from 'mongoose';
import dotenv from 'dotenv';
import ToSanXuat from './models/ToSanXuat.js';

dotenv.config();

const initToSanXuat = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    
    const count = await ToSanXuat.countDocuments();
    if (count === 0) {
      console.log('Đang khởi tạo 4 tổ sản xuất cơ bản...');
      const defaultTo = [
        { maTo: 'TO_COMPOSITE', tenTo: 'Tổ Composite', moTa: 'Thực hiện cắt, dán, xử lý vật liệu Composite cơ bản' },
        { maTo: 'TO_MAY', tenTo: 'Tổ May', moTa: 'Thực hiện may gia công vỏ nệm, ghế' },
        { maTo: 'TO_PU', tenTo: 'Tổ PU', moTa: 'Thực hiện bơm mút PU fom, đúc mút' },
        { maTo: 'TO_BOC_GHE', tenTo: 'Tổ Bọc Ghế', moTa: 'Thực hiện ráp khung, bọc da hoàn thiện ghế' }
      ];
      
      await ToSanXuat.insertMany(defaultTo);
      console.log('✅ Đã tạo thành công 4 tổ sản xuất mặc định!');
    } else {
      console.log(`Đã có ${count} tổ sản xuất, bỏ qua khởi tạo.`);
    }
    
    process.exit(0);
  } catch (error) {
    console.error('Lỗi khởi tạo:', error);
    process.exit(1);
  }
};

initToSanXuat();
