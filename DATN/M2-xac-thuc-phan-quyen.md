# M2 — Xác thực & phân quyền

## Mục tiêu module
Đăng nhập an toàn và kiểm soát quyền theo 4 vai trò.

## 1. Xác thực (Authentication)
- Đăng nhập: kiểm email + mật khẩu (so khớp bcrypt) → phát **JWT** (hạn 30 ngày).
- Mật khẩu băm bằng **bcrypt** (salt 10). Không lưu mật khẩu thô.
- Đổi mật khẩu: xác minh mật khẩu cũ, tối thiểu 6 ký tự.

## 2. Phân quyền (Authorization)
| Vai trò | Quyền chính |
|---|---|
| ADMIN | Toàn quyền, cấu hình, quản lý người dùng |
| THU_KHO | Kho, nhập/xuất, phiếu đề nghị, tồn kho |
| QUAN_DOC | BOM, kế hoạch, lệnh sản xuất |
| QA_QC | Kiểm tra chất lượng (đọc lệnh SX) |

- Middleware `protect` (verify JWT, nạp user, chặn tài khoản `TamKhoa`).
- Middleware `authorizeRoles(...roles)` cho từng route.

## 3. Phân quyền phía frontend
- `ProtectedRoute` chặn route theo vai trò.
- Tự đăng xuất khi API trả **401** (token hết hạn/không hợp lệ).

## 4. Bảng liên quan
- `NguoiDung` (xem `DATABASE.md`).

## 5. API
```
POST /api/auth/login
POST /api/auth/register        (ADMIN)
GET  /api/auth/users           (ADMIN)
PUT  /api/auth/users/:id
PUT  /api/auth/profile
PUT  /api/auth/doi-mat-khau
```

## 6. Nội dung cho báo cáo
- [ ] Sơ đồ tuần tự đăng nhập (client → API → DB → JWT)
- [ ] Bảng phân quyền theo vai trò
- [ ] Giải thích JWT & bcrypt (để phản biện)
