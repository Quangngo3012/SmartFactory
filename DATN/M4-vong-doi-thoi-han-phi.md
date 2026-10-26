# M4 — Định mức BOM & Kế hoạch sản xuất (MRP)

> (Ánh xạ module "vòng đời" của sườn gốc sang **vòng đời kế hoạch sản xuất** của QLSX.)

## Mục tiêu module
Từ định mức BOM tính ra **nhu cầu vật tư** cho kế hoạch sản xuất và cảnh báo cần mua thêm.

## 1. Định mức BOM (Bill of Materials)
- 1 thành phẩm ↔ danh sách vật tư (`DinhMucBOM` + `DinhMucBOM_ChiTiet`).
- **Đa cấp**: vật tư có thể là bán thành phẩm có BOM riêng.
- CRUD BOM + import hàng loạt.

## 2. Thuật toán bóc tách nhu cầu (BOM explosion)
- Duyệt **đệ quy** cây BOM (chống vòng lặp bằng tập đã thăm — `visited set`).
- Trên SQL: dùng **recursive CTE** (`WITH ... UNION ALL`).
- ⚠️ **Làm tròn chỉ MỘT LẦN ở cuối** theo đơn vị tính: ĐVT rời rạc (Cái, Bộ) làm tròn lên; ĐVT đo lường (Met, Kg) giữ phần lẻ. Không làm tròn trong đệ quy (tránh phồng số).

## 3. Tồn khả dụng (điểm nhấn thuật toán)
```
tonKhaDung  = tonVatLy − daCamKet
daCamKet    = Σ nhu cầu của các kế hoạch đang mở (CHO_DUYET + DA_DUYET)
canMuaThem  = max(0, tongCanThiet − tonKhaDung)
```
- Lý do: nhiều kế hoạch chạy song song dùng chung vật tư → nếu so với tồn vật lý sẽ "hứa" trùng.
- `daCamKet` thiên về an toàn (giữ chỗ dư).

## 4. Kế hoạch sản xuất (vòng đời trạng thái)
```
DANG_LAP → CHO_DUYET → DA_DUYET → HOAN_THANH / DA_HUY
```
- Khi lập: lưu **snapshot** bảng vật tư cần thiết (`KHSX_VatTu`).
- Tab **Tổng hợp vật tư toàn xưởng**: gộp nhu cầu mọi kế hoạch đang mở theo từng vật tư (tổng cần / tồn / thiếu / % đáp ứng) + phân bổ theo kế hoạch (quy tắc *lập trước được cấp trước*).

## 5. Bảng liên quan
`DinhMucBOM`, `DinhMucBOM_ChiTiet`, `KeHoachSanXuat`, `KHSX_ThanhPham`, `KHSX_VatTu`, `HangHoa`, `TonKho`.

## 6. API
```
GET/POST/PUT/DELETE /api/bom  (+ /bulk-import)
GET/POST/PUT        /api/khsx (+ /:id/duyet, /:id/hoantat, /:id/vlsx, /tong-hop-vat-tu)
POST                /api/khsx/boc-tach
```

## 7. Nội dung cho báo cáo
- [ ] Ví dụ cây BOM đa cấp + minh hoạ bóc tách
- [ ] Giải thích công thức tồn khả dụng (câu hỏi phản biện hay gặp)
- [ ] Recursive CTE trên SQL (thay cho aggregation Mongo)
