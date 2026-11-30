// Nạp trước doHieuNang.js (npm run test:hieunang): CSDL hiệu năng RIÊNG, không dùng chung CSDL kiểm thử chức năng.
// Tên vẫn kết thúc bằng _Test → config/db.js cho phép, và chay-sql.ps1 được tạo lại tự động.
process.env.NODE_ENV = 'test';
process.env.DB_NAME_TEST = 'SmartFactory_HieuNang_Test';
