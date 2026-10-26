# PLAN — Lộ trình thực hiện đồ án

## A. Chiến lược chuyển MongoDB → SQL

Vì phần mềm đã chạy trên MongoDB, có 2 hướng:

| Hướng | Mô tả | Khuyến nghị |
|---|---|---|
| **1. Viết lại tầng dữ liệu** | Giữ Express + React, thay Mongoose bằng Sequelize + SQL Server, viết lại controller theo bảng quan hệ | ✅ Nên chọn — tận dụng lại UI/logic, học được thiết kế quan hệ |
| 2. Làm lại từ đầu | Xây mới hoàn toàn | ❌ Tốn công, không cần |

**Các bước chuyển đổi (hướng 1):**
1. Thiết kế schema quan hệ (`DATABASE.md`) → viết `schema.sql`.
2. Cài Sequelize, định nghĩa model ↔ bảng, thiết lập quan hệ (association).
3. Chuyển từng controller: query Mongoose → query Sequelize/SQL, aggregation → JOIN/GROUP BY.
4. Chuyển các nghiệp vụ đặc thù: BOM đệ quy (recursive CTE), giá vốn bình quân, transaction kho.
5. (Tuỳ chọn) Migrate dữ liệu cũ từ Mongo sang SQL.
6. Kiểm thử đối chiếu kết quả với bản Mongo.

## B. Thứ tự thực hiện theo module

| Giai đoạn | Module | Kết quả |
|---|---|---|
| 1 | **M0, M1** | Phân tích–thiết kế xong; dựng nền project + kết nối SQL |
| 2 | **M2** | Đăng nhập, phân quyền 4 vai trò |
| 3 | **M3** | CRUD danh mục (hàng hoá, đối tác, kho, tổ SX) |
| 4 | **M4** | BOM + kế hoạch + bóc tách nhu cầu |
| 5 | **M5** | Lệnh sản xuất + QC |
| 6 | **M6** | Kho, nhập–xuất, giá vốn, báo cáo, dashboard |
| 7 | **M7** | (Tuỳ chọn) tính năng AI |
| 8 | **M8** | Kiểm thử, hoàn thiện, triển khai |
| 9 | **M9** | Viết báo cáo, làm slide, luyện bảo vệ |

## C. Mốc thời gian gợi ý (điều chỉnh theo lịch trường)
| Tuần | Công việc |
|---|---|
| 1–2 | M0 phân tích thiết kế + ERD + `schema.sql` |
| 3–4 | M1 + M2 (nền + auth trên SQL) |
| 5–7 | M3 + M4 |
| 8–10 | M5 + M6 |
| 11 | M7 (nếu làm) + M8 kiểm thử |
| 12–13 | M9 báo cáo + slide + luyện phản biện |

## D. Rủi ro & phòng ngừa
- **Nghiệp vụ phức tạp (BOM/giá vốn)** → ưu tiên hiểu trước khi code lại; giữ tài liệu mô tả thuật toán.
- **Chuyển aggregation sang SQL** → tập trung ở báo cáo NXT; test đối chiếu số liệu.
- **Không hiểu code để bảo vệ** → mỗi module viết kèm phần "giải thích để phản biện" trong M9.
