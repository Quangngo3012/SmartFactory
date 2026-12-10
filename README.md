# SmartFactory — Hệ thống quản lý sản xuất & kho

Đồ án tốt nghiệp ngành Công nghệ thông tin — Trường Đại học Lạc Hồng · Sinh viên: **Ngô Quang**.

Ứng dụng web quản lý sản xuất và kho cho Công ty TNHH Gia Thái. Đồ án chuyển hệ thống đang chạy tại xưởng
(Node.js + MongoDB) sang cơ sở dữ liệu quan hệ **SQL Server** và phát triển tiếp trên nền đó.

## Chức năng

| Phân hệ | Nội dung |
|---|---|
| Người dùng & phân quyền | Đăng nhập JWT; 5 vai trò: Quản trị, Quản đốc, Thủ kho, QA/QC, Tổ trưởng |
| Danh mục | Hàng hoá (quy đổi đơn vị mua → đơn vị tồn, import Excel / CSV), kho, tổ sản xuất, đối tác, thông tin công ty |
| Định mức & kế hoạch | BOM đa cấp (import Excel), bóc tách nhu cầu vật tư theo **tồn khả dụng**, duyệt kế hoạch |
| Sản xuất & chất lượng | Lệnh sản xuất, tiến độ theo tổ, QC đầu vào / xuất kho / đầu ra; lệnh chỉ hoàn thành khi QC đã kết luận |
| Hàng lỗi trả lại | Trả vào **tồn cách ly** → QC kết luận đạt / sửa lại / trả nhà cung cấp / huỷ; xuất bù cho tổ |
| Kho | Phiếu nhập – xuất, phiếu đề nghị, phiếu đảo, kiểm kê, **giá vốn bình quân gia quyền liên hoàn** |
| Báo cáo | Tồn kho, thẻ kho, nhập – xuất – tồn theo kỳ, trang tổng quan |

## Công nghệ

| Thành phần | Công nghệ |
|---|---|
| CSDL | SQL Server — bảng, ràng buộc, hàm và thủ tục trong [`DATN/sql/`](DATN/sql) |
| Backend | Node.js, Express 5, Sequelize 6 (`tedious`), JWT + bcrypt — cổng 5002 |
| Frontend | React 19, Vite, React Router 7 — cổng 5175 |
| Kiểm thử | `node:test` + `supertest` trên CSDL SQL Server thật (tên kết thúc `_Test`) |
| Triển khai | Docker (một image gồm giao diện + API), Dokploy |

## Chạy trên máy (Windows)

Cần có:

- Node.js 20 trở lên.
- SQL Server 2019 Express trở lên, instance `SQLEXPRESS`, đã bật TCP cổng 1433 và đăng nhập hỗn hợp.
- Tài khoản Windows đang dùng là sysadmin của instance đó.

Cách bật các mục trên: [hướng dẫn cài đặt, mục 2](DATN/HUONG-DAN-CAI-DAT.md).

**Backend** (cửa sổ PowerShell thứ nhất, từ thư mục gốc):

```powershell
cd backend
npm install
npm run db:login   # tạo backend/.env và login SQL cho ứng dụng
npm run db:demo    # XOÁ và tạo lại CSDL SmartFactory với dữ liệu mẫu
npm run dev        # http://localhost:5002
```

**Frontend** (cửa sổ thứ hai, từ thư mục gốc):

```powershell
cd frontend
npm install
npm run dev        # http://localhost:5175
```

Đăng nhập bằng `admin@demo.local`. Danh sách tài khoản demo ở
[hướng dẫn cài đặt, mục 6.3](DATN/HUONG-DAN-CAI-DAT.md); mật khẩu chung ghi ở đầu file
[`sample_data.sql`](DATN/sql/sample_data.sql).

> Mật khẩu mẫu là công khai. Khi triển khai cho người khác truy cập được, phải đổi mật khẩu mọi tài khoản.

## Kiểm thử

Chạy trong thư mục `backend`:

```powershell
npm test             # 353 ca kiểm thử API, tự tạo lại CSDL SmartFactory_Test
```

```powershell
npm run db:kiemthu   # 52 ca ràng buộc CSDL, chạy sau npm test
```

Kết quả chi tiết: [báo cáo kiểm thử](DATN/M8-kiem-thu-hoan-thien-trien-khai.md).

## Triển khai bằng Docker

[`Dockerfile`](Dockerfile) build một image gồm giao diện và API; SQL Server chạy ở dịch vụ riêng
(hoặc dùng SQL Server 2017 trở lên có sẵn). Các bước: [triển khai lên Dokploy](DATN/TRIEN-KHAI-DOKPLOY.md).

## Cấu trúc thư mục

```
├── backend/     API Express + Sequelize, kiểm thử trong backend/tests
├── frontend/    giao diện React
├── DATN/        hồ sơ đồ án: phân tích, thiết kế, SQL, kiểm thử, sơ đồ, ảnh giao diện
├── docs/        đặc tả bổ sung (đơn vị tính và quy đổi)
└── Dockerfile
```

## Tài liệu

| Tài liệu | Nội dung |
|---|---|
| [Hướng dẫn cài đặt](DATN/HUONG-DAN-CAI-DAT.md) | Cài từng bước, tài khoản demo, sự cố thường gặp |
| [SRS](DATN/SRS.md) | Đặc tả yêu cầu phần mềm |
| [Phân tích – thiết kế](DATN/M0-phan-tich-thiet-ke.md) | Use case, ma trận phân quyền, ERD, kiến trúc |
| [Từ điển dữ liệu](DATN/M0-tu-dien-du-lieu.md) | Bảng, cột, khoá của CSDL |
| [Ảnh giao diện](DATN/anh-giao-dien/README.md) | Ảnh chụp các luồng chính |
| [Mục lục hồ sơ đồ án](DATN/README.md) | Toàn bộ tài liệu trong `DATN/` |
