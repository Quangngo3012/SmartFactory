# TECH_STACK — Công nghệ sử dụng

> ⚙️ **Cần chốt:** hệ CSDL. Mặc định đang chọn **SQL Server**. Nếu muốn **MySQL** hoặc **PostgreSQL**, chỉ cần đổi kiểu dữ liệu/DDL ở `DATABASE.md` (đã viết gần chuẩn ANSI).

## 1. Tổng quan kiến trúc

```
[React SPA]  ⇄  HTTP/JSON  ⇄  [Node.js + Express API]  ⇄  [SQL Server]
  (frontend)                        (backend)                (CSDL quan hệ)
```

Kiến trúc **client–server 3 lớp**: Presentation (React) → Business/API (Express) → Data (SQL).

## 2. Bảng công nghệ

| Lớp | Công nghệ | Lý do chọn |
|---|---|---|
| Frontend | React 19 + Vite, React Router 7 | SPA nhanh, component tái sử dụng |
| UI | Lucide icons, CSS thuần (biến CSS) | Nhẹ, không phụ thuộc framework nặng |
| Backend | Node.js (ESM) + Express 5 | Cùng ngôn ngữ JS với frontend, REST API |
| **CSDL** | **SQL Server** | Mô hình quan hệ chuẩn, ràng buộc toàn vẹn, hợp bảo vệ đồ án |
| Truy cập DB | **Sequelize ORM** | Map bảng↔model, migration, transaction; vẫn xem được SQL sinh ra |
| Auth | JWT + bcryptjs | Xác thực stateless, băm mật khẩu |
| Bảo mật | Helmet, CORS, rate-limit, tham số hoá truy vấn (chống SQL Injection) | |
| Logging | Winston | Ghi log lỗi/hoạt động |

## 3. So sánh MongoDB (cũ) vs SQL (mới)

| Tiêu chí | MongoDB (bản cũ) | SQL Server (bản đồ án) |
|---|---|---|
| Mô hình | Tài liệu (document), mảng lồng | Bảng quan hệ + khoá ngoại |
| Ví dụ BOM | 1 document chứa mảng vật tư | Bảng `DinhMucBOM` + bảng con `DinhMucBOM_ChiTiet` |
| Toàn vẹn dữ liệu | Ứng dụng tự đảm bảo | Ràng buộc FK/UNIQUE/CHECK ở CSDL |
| Truy vấn tổng hợp | Aggregation pipeline | `JOIN` + `GROUP BY` |
| Giao dịch | Transaction (replica set) | Transaction gốc (ACID) |

> Việc chuyển đổi này là **điểm cộng học thuật**: thể hiện năng lực thiết kế CSDL quan hệ & chuẩn hoá.

## 4. Công cụ phát triển
- IDE: VS Code
- Quản lý CSDL: SQL Server Management Studio (SSMS) / Azure Data Studio
- Test API: REST Client / Postman
- Quản lý mã: Git
