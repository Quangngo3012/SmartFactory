# Đồ án tốt nghiệp CNTT — SmartFactory — Hệ thống Quản lý Sản xuất & Kho

> Bộ tài liệu đồ án cho hệ thống **SmartFactory** (Công Ty TNHH Gia Thái).
> Tổ chức theo **module M0–M9** + các file nền. Đây là **bộ khung (sườn)** — nội dung chi tiết điền dần.

---

## Trạng thái công nghệ

| Hạng mục | Hiện tại (bản đang chạy) | Bản đồ án (mục tiêu) |
|---|---|---|
| CSDL | MongoDB (Mongoose) | **SQL Server** (chuẩn quan hệ) |
| Truy cập DB | Mongoose ODM | Sequelize ORM (+ câu SQL minh hoạ) |
| Backend | Node.js + Express 5 | Giữ nguyên |
| Frontend | React 19 + Vite | Giữ nguyên |

> ⚠️ Việc chuyển MongoDB → SQL là một phần công việc của đồ án (xem `PLAN.md`).

---

## Cấu trúc thư mục tài liệu

| File | Nội dung |
|---|---|
| `OVERVIEW.md` | Tổng quan bài toán, mục tiêu, phạm vi, đối tượng sử dụng |
| `TECH_STACK.md` | Công nghệ sử dụng + lý do chọn |
| `DATABASE.md` | Thiết kế CSDL quan hệ (bảng, khoá, ERD) — bản SQL |
| `PLAN.md` | Lộ trình thực hiện + kế hoạch chuyển Mongo→SQL |
| `TASKS.md` | Danh sách công việc chi tiết (checklist) |

## Các module chức năng (M0–M9)

| Module | Tên | Nội dung chính (theo QLSX) |
|---|---|---|
| **M0** | Phân tích & thiết kế | Use-case, ERD, sơ đồ luồng, kiến trúc, thiết kế CSDL |
| **M1** | Nền tảng dự án | Cấu trúc mã nguồn, kết nối SQL, cấu hình, seed dữ liệu |
| **M2** | Xác thực & phân quyền | JWT + bcrypt, 4 vai trò (ADMIN/THU_KHO/QUAN_DOC/QA_QC) |
| **M3** | Quản lý danh mục | Hàng hoá, Đối tác, Kho, Tổ sản xuất, Cấu hình công ty |
| **M4** | BOM & Kế hoạch sản xuất | Định mức BOM đa cấp, bóc tách nhu cầu (MRP), tồn khả dụng |
| **M5** | Lệnh sản xuất & QC | Lệnh SX, vòng nghiệm thu QC, sửa lại/huỷ |
| **M6** | Kho, Nhập–Xuất & Báo cáo | Nhập/xuất, thẻ kho, giá vốn bình quân, tồn cách ly, phiếu đề nghị, báo cáo NXT, dashboard |
| **M7** | Ứng dụng AI | Trợ lý tra cứu / gợi ý đặt mua / dự báo (đề xuất & hướng phát triển) |
| **M8** | Kiểm thử & triển khai | Test, hoàn thiện, đóng gói, triển khai |
| **M9** | Báo cáo & bảo vệ | Thuyết minh, slide, câu hỏi phản biện |

---

## Cách dùng bộ tài liệu

1. Đọc `OVERVIEW.md` → nắm bài toán.
2. Đọc `DATABASE.md` + `M0` → nắm thiết kế.
3. Theo `PLAN.md` / `TASKS.md` để thực hiện tuần tự.
4. Mỗi module M0–M9 là 1 chương/phần trong báo cáo `M9`.
