# M3 — Quản lý danh mục (dữ liệu nền)

> (Tương ứng module "hồ sơ – danh mục" của sườn gốc, ánh xạ sang các **danh mục** của QLSX.)

## Mục tiêu module
Quản lý toàn bộ dữ liệu nền mà các nghiệp vụ khác tham chiếu tới.

## 1. Các danh mục
| Danh mục | Bảng | Chức năng |
|---|---|---|
| Hàng hoá | `HangHoa` | CRUD, phân loại (VAT_TU/BTP/TP), đơn vị tính, giá vốn định mức, import giá vốn hàng loạt (CSV) |
| Đối tác | `DoiTac` | CRUD NCC/đại lý/khách lẻ |
| Kho | `Kho` | CRUD kho, bật/tắt |
| Tổ sản xuất | `ToSanXuat` | CRUD, dùng cho dropdown "bộ phận" |
| Cấu hình công ty | `CauHinhHeThong` | Thông tin in trên phiếu (tên, MST, địa chỉ, logo) |

## 2. Nghiệp vụ đáng chú ý
- **Giá vốn định mức** (`HangHoa.giaVon`): nhập tay / import CSV — dùng để ước tính giá thành theo BOM (khác giá vốn thực tế `TonKho.donGiaBinhQuan`).
- **Import giá vốn**: đọc CSV → cập nhật hàng loạt (chú ý parser CSV hiểu dấu ngoặc kép).

## 3. API
```
GET/POST/PUT/DELETE /api/hanghoa      (+ /import-gia, /:id/giachanh)
GET/POST/PUT/DELETE /api/doitac
GET/POST/PUT/DELETE /api/kho          (ADMIN)
GET/POST/PUT/DELETE /api/tosanxuat
GET/PUT             /api/cauhinh      (ADMIN)
```

## 4. Nội dung cho báo cáo
- [ ] Danh sách màn hình danh mục (ảnh)
- [ ] Phân biệt 2 loại giá vốn (định mức vs thực tế)
- [ ] Ràng buộc dữ liệu (UNIQUE mã, CHECK loại)
