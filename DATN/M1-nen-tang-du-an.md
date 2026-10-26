# M1 — Nền tảng dự án

## Mục tiêu module
Dựng khung mã nguồn, kết nối SQL, cấu hình, seed dữ liệu — nền để các module sau cắm vào.

## 1. Cấu trúc mã nguồn
```
backend/
  server.js            ← khởi tạo Express, đăng ký route
  config/db.js         ← kết nối SQL Server (Sequelize)
  models/              ← model ↔ bảng (Sequelize) + association
  controllers/         ← xử lý nghiệp vụ
  routes/              ← định tuyến API
  middleware/          ← auth, xử lý lỗi
  utils/               ← giá vốn, logger, khoService...
  seeders/             ← dữ liệu mẫu
frontend/
  src/ (pages, components, services, context)
```

## 2. Kết nối SQL (thay MongoDB)
- Dùng **Sequelize** + driver `tedious` (SQL Server).
- Biến môi trường: `DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASS, JWT_SECRET, PORT, CORS_ORIGINS`.
- 🔲 Viết `config/db.js`: khởi tạo `new Sequelize(...)`, test `authenticate()`.

## 3. Định nghĩa model & quan hệ
- Mỗi bảng ở `DATABASE.md` → 1 model Sequelize.
- Thiết lập association: `hasMany`, `belongsTo` (vd `DinhMucBOM.hasMany(DinhMucBOM_ChiTiet)`).

## 4. Chuẩn hoá phản hồi & lỗi
- Middleware xử lý lỗi tập trung; ẩn chi tiết lỗi khi production.
- Định dạng phân trang: `{ data, total, page, pages }`.

## 5. Seed dữ liệu mẫu
- Tài khoản 4 vai trò, vài hàng hoá/BOM/kho để demo.

## 6. Nội dung cho báo cáo
- [ ] Sơ đồ cấu trúc thư mục
- [ ] Cách kết nối & cấu hình CSDL
- [ ] Danh sách model + quan hệ (association)
