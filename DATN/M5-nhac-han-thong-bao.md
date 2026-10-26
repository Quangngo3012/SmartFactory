# M5 — Lệnh sản xuất & Kiểm soát chất lượng (QC)

> (Ánh xạ module "nhắc hạn – thông báo" của sườn gốc sang **vòng nghiệm thu lệnh SX ↔ QC** của QLSX — nơi hệ thống "chốt" trạng thái.)

## Mục tiêu module
Điều hành lệnh sản xuất và gắn chặt với kết luận QC để lệnh chỉ hoàn thành khi thực sự đạt.

## 1. Lệnh sản xuất (vòng đời)
```
CHUA_THUC_HIEN → DANG_THUC_HIEN → CHO_QC → HOAN_THANH (/ DA_HUY)
                  (tổ SX báo đủ số)   (QC kết luận hết)
```
- Tổ SX tự khai `soLuongDaLam`. Khi đủ số → **tự chuyển CHO_QC**, KHÔNG bao giờ tự HOAN_THANH.
- Chỉ tiến trình đồng bộ QC mới đặt được HOAN_THANH.

## 2. Kiểm tra chất lượng
- Loại kiểm: `DAU_VAO`, `DAU_RA`, `XUAT_KHO`, `HANG_TRA_LAI`.
- Chỉ phiếu **DAU_RA** mới gắn `lenhSanXuatId`.
- Mỗi dòng: `soLuongDat`, `soLuongSuaLai`, `soLuongHuy` (+ `soLuongTraNCC` cho hàng trả lại).

## 3. Hai đường xử lý hàng lỗi (đặc thù xưởng)
| | Ý nghĩa |
|---|---|
| `soLuongSuaLai` | Trả tổ SX làm lại, QC kiểm lần nữa — trạng thái **tạm** |
| `soLuongHuy` | Bỏ hẳn — kết luận **cuối** |

## 4. Nguyên tắc chống đếm trùng
- Trạng thái lệnh căn cứ `(đạt + huỷ) ≥ soLuongDaLam`.
- Hàng "sửa lại" kiểm nhiều lần nhưng chỉ tính vào đạt/huỷ **một lần** ở lần cuối.
- Ràng buộc dòng khi đã kết luận: `đạt + sửa lại + huỷ = số kiểm tra`.

## 5. Bảng liên quan
`LenhSanXuat`, `LenhSX_SanPham`, `KiemTraChatLuong`, `QC_ChiTiet`.

## 6. API
```
GET/POST/PUT /api/lenhsx
GET/POST/PUT /api/qaqc
```

## 7. Nội dung cho báo cáo
- [ ] Sơ đồ trạng thái lệnh sản xuất
- [ ] Sơ đồ tuần tự: tổ SX báo số → QC kết luận → lệnh HOAN_THANH
- [ ] Giải thích nguyên tắc chống đếm trùng
- [ ] ⚠️ Hạn chế đã biết: hoàn thành lệnh **chưa** tự nhập kho thành phẩm (hướng phát triển)
