import mongoose from 'mongoose';
import { app } from '../../server.js';
import dotenv from 'dotenv';
dotenv.config();

export const setupTestDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  
  // Sửa URL để trỏ vào DB test (qlsx_test) thay vì qlsx thật
  const testUri = process.env.MONGODB_URI.replace('/qlsx?', '/qlsx_test?');
  await mongoose.connect(testUri);
};

export const teardownTestDB = async () => {
  await mongoose.connection.dropDatabase(); // Xóa sạch dữ liệu test sau khi chạy xong
  await mongoose.disconnect();
};

export const clearTestDB = async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
};
