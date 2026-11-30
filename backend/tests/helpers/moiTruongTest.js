// Nạp trước mọi file kiểm thử (node --test --import ./tests/helpers/moiTruongTest.js).
// Đặt NODE_ENV=test TRƯỚC khi config/db.js được import → kết nối CSDL SmartFactory_Test (SRS D11),
// config/db.js còn chặn cứng nếu tên CSDL không kết thúc bằng _Test.
process.env.NODE_ENV = 'test';
