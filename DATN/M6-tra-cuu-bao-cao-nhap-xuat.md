# M6 — Kho, Nhập–Xuất, Giá vốn & Báo cáo

## Mục tiêu module
Quản lý tồn kho realtime, giá vốn thực tế, phiếu đề nghị, và báo cáo nhập–xuất–tồn.

## 1. Chứng từ nhập/xuất
- Loại: `NHAP_MUA`, `NHAP_SAN_XUAT`, `XUAT_SAN_XUAT`, `XUAT_BAN`, `KHAC` (+ loại hệ thống sinh cho hàng trả lại).
- ⚠️ `NHAP_MUA` **bắt buộc đơn giá > 0** (để tính giá vốn).
- Mỗi phiếu cập nhật `TonKho` + ghi `TheKho` trong **1 transaction** (ACID).

## 2. Giá vốn bình quân gia quyền liên hoàn (điểm nhấn kế toán kho)
```
NHẬP: donGiaBinhQuan = (giaTriTon cũ + soLuong × donGiaNhap) / soLuong sau nhập
XUẤT: xuất theo donGiaBinhQuan hiện hành; hết tồn → giaTriTon = 0
```
- Công thức tập trung 1 nơi (`utils/giaVon.js`) — sửa 1 chỗ.

## 3. Tồn cách ly (hàng NVL lỗi trả lại)
- `TonKho` có **2 ô**: tồn thường (`soLuong`) và tồn cách ly (`soLuongCachLy`).
- Hàng lỗi trả về → nhập vào **cách ly** (không pha vào bình quân) → QC xử lý: giải phóng về tồn thường / huỷ / trả NCC.
- Tồn vật lý = `soLuong + soLuongCachLy`. Báo cáo NXT lọc `loaiTon != CACH_LY`.

## 4. Phiếu đề nghị
- Loại: `XUAT_NVL`, `XUAT_DIEU_CHUYEN`, `XUAT_BAN`, `NHAP_NVL`, `TRA_LAI_SX`.
- Vòng đời: `CHO_DUYET → DA_DUYET → HOAN_THANH / TU_CHOI`.
- Hoàn tất → trừ/cộng kho theo `thucXuat` (fallback `slCan`), atomic. In phiếu A4.

## 5. Báo cáo & Dashboard
- **Báo cáo NXT** theo kỳ (tồn đầu, nhập, xuất, tồn cuối) — dùng `JOIN` + `GROUP BY` / view / stored procedure trên SQL.
- **Dashboard**: KPI + Top 10 tồn kho + cảnh báo dưới ngưỡng.

## 6. Bảng liên quan
`PhieuNhapXuat`, `PhieuNhapXuat_ChiTiet`, `TonKho`, `TheKho`, `PhieuDeNghi`, `PhieuDeNghi_ChiTiet`.

## 7. API
```
GET/POST /api/phieunhapxuat
GET      /api/tonkho (+ /report, /lichsu)
POST     /api/tonkho/update
GET      /api/dashboard
GET/POST/PUT /api/phieudenghi (+ /:id/duyet, /:id/hoantat, /:id/tuchoi, /:id/theo-doi)
```

## 8. Nội dung cho báo cáo
- [ ] Ví dụ số minh hoạ bình quân gia quyền liên hoàn
- [ ] Sơ đồ luồng phiếu đề nghị (tạo → duyệt → hoàn tất)
- [ ] Câu truy vấn SQL báo cáo NXT (thay aggregation Mongo)
- [ ] Giải thích vì sao thao tác kho cần transaction
