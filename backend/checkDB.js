import mongoose from 'mongoose';
import dotenv from 'dotenv';
import HangHoa from './models/HangHoa.js';
import TonKho from './models/TonKho.js';
import PhieuNhapXuat from './models/PhieuNhapXuat.js';
import KeHoachSanXuat from './models/KeHoachSanXuat.js';
import DoiTac from './models/DoiTac.js';
import ToSanXuat from './models/ToSanXuat.js';

dotenv.config();

const checkDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    
    console.log('--- KẾT QUẢ KIỂM TRA DATABASE ---');
    console.log('Hàng Hóa:', await HangHoa.countDocuments());
    console.log('Tồn Kho:', await TonKho.countDocuments());
    console.log('Phiếu Nhập Xuất:', await PhieuNhapXuat.countDocuments());
    console.log('Kế Hoạch Sản Xuất:', await KeHoachSanXuat.countDocuments());
    console.log('Đối Tác:', await DoiTac.countDocuments());
    console.log('Tổ Sản Xuất:', await ToSanXuat.countDocuments());
    
    process.exit(0);
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
}
checkDB();
