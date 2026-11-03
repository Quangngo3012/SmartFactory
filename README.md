# QLSX Xưởng GT — Hệ thống quản lý sản xuất & kho (bản đồ án SQL Server)

Đồ án tốt nghiệp CNTT — Trường Đại học Lạc Hồng · Sinh viên: **Ngô Quang**.

Chuyển hệ thống quản lý sản xuất & kho đang chạy thật tại xưởng Công ty TNHH Gia Thái (Node.js + MongoDB) sang
**SQL Server**: định mức vật tư (BOM) đa cấp, kế hoạch sản xuất và bóc tách nhu cầu theo tồn khả dụng, lệnh sản xuất,
nghiệm thu chất lượng, phiếu nhập – xuất – đề nghị, giá vốn bình quân gia quyền liên hoàn, tồn kho cách ly, báo cáo nhập – xuất – tồn.

| Thành phần | Công nghệ |
|---|---|
| CSDL | SQL Server 2019 Express — ràng buộc, hàm, thủ tục trong `DATN/sql/` |
| Backend | Node.js, Express 5, Sequelize 6 (`tedious`), JWT + bcrypt — cổng 5002 |
| Frontend | React 19, Vite, React Router 7 — cổng 5175 |
| Kiểm thử | `node:test` + `supertest` trên CSDL thật `*_Test`; `test_schema.sql` cho ràng buộc CSDL |

## Bắt đầu nhanh

Đã có SQL Server Express bật TCP 1433 và đăng nhập hỗn hợp (xem **[hướng dẫn cài đặt](DATN/HUONG-DAN-CAI-DAT.md)** mục 2):

```powershell
cd backend;  npm install; npm run db:login; npm run db:demo; npm run dev
cd frontend; npm install; npm run dev        # cửa sổ thứ hai → http://localhost:5175
```

Kiểm thử: `cd backend; npm test` (toàn bộ ca API) · `npm run db:kiemthu` (ràng buộc CSDL).

## Tài liệu

| | |
|---|---|
| [DATN/HUONG-DAN-CAI-DAT.md](DATN/HUONG-DAN-CAI-DAT.md) | Cài đặt từng bước, tài khoản demo, sự cố thường gặp |
| [DATN/SRS.md](DATN/SRS.md) | Đặc tả yêu cầu (gộp từ phân tích 6 bước B1–B5) |
| [DATN/M0-phan-tich-thiet-ke.md](DATN/M0-phan-tich-thiet-ke.md) | Use case, ma trận phân quyền, ERD, kiến trúc |
| [DATN/M8-kiem-thu-hoan-thien-trien-khai.md](DATN/M8-kiem-thu-hoan-thien-trien-khai.md) | Kết quả kiểm thử theo các chỉ số K1–K7 |
| [DATN/README.md](DATN/README.md) | Mục lục toàn bộ hồ sơ đồ án |
