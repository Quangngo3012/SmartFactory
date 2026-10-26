import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import NguoiDung from '../models/NguoiDung.js';

dotenv.config();

const seedUsers = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB Connected');

    await NguoiDung.deleteMany({});

    const password = await bcrypt.hash('123456', 10);

    const users = [
      {
        maNhanVien: 'NV001',
        hoTen: 'Nguyễn Admin',
        email: 'admin@sf.com',
        matKhau: password,
        vaiTro: 'ADMIN',
      },
      {
        maNhanVien: 'NV002',
        hoTen: 'Trần Thủ Kho',
        email: 'thukho@sf.com',
        matKhau: password,
        vaiTro: 'THU_KHO',
      },
      {
        maNhanVien: 'NV003',
        hoTen: 'Lê Quản Đốc',
        email: 'quandoc@sf.com',
        matKhau: password,
        vaiTro: 'QUAN_DOC',
      },
      {
        maNhanVien: 'NV004',
        hoTen: 'Phạm QAQC',
        email: 'qaqc@sf.com',
        matKhau: password,
        vaiTro: 'QA_QC',
      },
    ];

    await NguoiDung.insertMany(users);
    console.log('Users imported successfully!');
    process.exit();
  } catch (error) {
    console.error('Error importing users:', error);
    process.exit(1);
  }
};

seedUsers();
