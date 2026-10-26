# M8 — Kiểm thử, hoàn thiện & triển khai

## Mục tiêu module
Đảm bảo hệ thống chạy đúng, ổn định, và có thể cài đặt/demo được.

## 1. Kiểm thử
| Loại | Nội dung |
|---|---|
| Kiểm thử chức năng | Theo từng use-case (đăng nhập, tạo BOM, lập KH, phát lệnh, QC, nhập/xuất...) |
| Kiểm thử nghiệp vụ | Đối chiếu số liệu quan trọng: giá vốn bình quân, tồn khả dụng, tồn NXT |
| Kiểm thử ràng buộc | NHAP_MUA thiếu đơn giá bị chặn; QC quá số bị chặn; transaction rollback khi lỗi |
| Kiểm thử phân quyền | Mỗi vai trò chỉ vào đúng chức năng cho phép |

- Ghi lại **bảng ca kiểm thử** (mã, mô tả, dữ liệu vào, kết quả mong đợi, thực tế, đạt/không).

## 2. Hoàn thiện
- Xử lý lỗi biên, thông báo thân thiện, kiểm tra dữ liệu đầu vào.
- Rà bảo mật: tham số hoá truy vấn (chống SQL Injection), Helmet, CORS, rate-limit login.

## 3. Triển khai
- **Cài đặt CSDL**: chạy `schema.sql` + seed.
- **Backend**: cấu hình `.env`, `npm install`, chạy server.
- **Frontend**: `npm run build` → phục vụ tĩnh, hoặc chạy dev.
- Viết **hướng dẫn cài đặt** (README triển khai) cho hội đồng dựng lại.

## 4. Nội dung cho báo cáo
- [ ] Bảng ca kiểm thử + kết quả
- [ ] Ảnh chụp màn hình các chức năng
- [ ] Hướng dẫn cài đặt & cấu hình
