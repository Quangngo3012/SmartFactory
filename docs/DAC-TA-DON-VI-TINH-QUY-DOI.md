# Đặc Tả: Hệ Đơn Vị Tính & Quy Đổi (Multi-UOM)

> Trạng thái: **DỰ THẢO — chờ duyệt trước khi code**
> Ngày lập: 2026-09-09
> Liên quan: `HangHoa`, `PhieuNhapXuat`, `TheKho`, `TonKho`, `utils/giaVon.js`, báo cáo N-X-T

---

## 1. Vấn đề (nỗi đau hiện tại)

Một mặt hàng đi qua **3 khâu với 3 đơn vị khác nhau**:

| Khâu | Đơn vị thực tế | Ví dụ |
|---|---|---|
| Mua hàng | Cuộn / Bao | Mua 3 **cuộn** vải |
| Kho nhập | Cuộn / Mét / Kg (tùy hàng) | Cân/đo ra **148 m** (mỗi cuộn khác nhau) |
| RD tính giá thành / BOM | Đơn vị đo nhỏ nhất | Định mức **mét**, tính giá theo **mét** |

**Gốc rễ lỗi:** `HangHoa` chỉ có **một** trường `donViTinh` (1 chuỗi) — `models/HangHoa.js:19`.
`utils/giaVon.js` chỉ nhân `soLuong × donGia` thuần số, **không biết đơn vị** — ngầm định mọi con số cùng một đơn vị. Hệ thống **không có lớp quy đổi** → ai nhập "3 (cuộn)" thì thẻ kho / tồn kho / giá vốn đều hiểu là "3", trong khi RD tính theo mét ⇒ lệch số lượng và **sai giá vốn nghiêm trọng**.

---

## 2. Quyết định thiết kế (ĐÃ CHỐT)

1. **Đơn vị cơ sở = đơn vị đo nhỏ nhất** (mét / kg / cái). **Không bao giờ** dùng cuộn/bao làm đơn vị cơ sở.
2. **Mọi dữ liệu nội bộ chạy trên đơn vị cơ sở**: `TonKho`, `TheKho`, `DinhMucBOM`, `giaVon.js`, báo cáo N-X-T. Hạ nguồn **không đổi logic** — chỉ cần số đi vào đã đúng đơn vị cơ sở.
3. **Quy đổi chủ yếu BIẾN THIÊN** → khâu **nhập kho bắt buộc khai lượng thực đo**, không tin vào hệ số cố định.
4. **Quy đổi xảy ra DUY NHẤT ở form tạo phiếu nhập**, trước khi số chạm `TheKho`/`giaVon.js`.

### Nguyên tắc vàng
> Đơn vị cơ sở của một mặt hàng = đúng đơn vị mà **RD dùng để khai BOM & tính giá thành**.
> Vải → mét · Keo/mút → kg · Ốc vít → cái.

---

## 3. Thay đổi Model

### 3.1 `HangHoa` — thêm khối quy đổi

`donViTinh` **giữ nguyên vai trò = ĐƠN VỊ CƠ SỞ** (đơn vị nhỏ nhất). Đa số 830 mặt hàng hiện đã khai đơn vị nhỏ (Cái/Bộ/Met) nên gần như không phải sửa dữ liệu cũ.

```js
// Thêm vào hangHoaSchema:
donViMua: { type: String, default: '' },      // 'Cuộn', 'Bao'... rỗng = không mua theo đơn vị khác
kieuQuyDoi: {
  type: String,
  enum: ['KHONG', 'CO_DINH', 'BIEN_THIEN'],
  default: 'KHONG',
},
heSoQuyDoi: { type: Number, default: 0, min: 0 }, // CHỈ dùng khi CO_DINH: 1 donViMua = heSoQuyDoi × donViTinh
```

| `kieuQuyDoi` | Ý nghĩa | Khâu nhập |
|---|---|---|
| `KHONG` | Mua & tồn cùng đơn vị (mặc định — hành vi y hệt hiện tại) | Nhập thẳng đơn vị cơ sở |
| `CO_DINH` | 1 cuộn **luôn** = `heSoQuyDoi` đơn vị cơ sở | Nhập số cuộn → auto ra lượng cơ sở (cho sửa tay) |
| `BIEN_THIEN` | Mỗi cuộn cân/đo khác nhau | **Bắt buộc** nhập lượng thực đo |

### 3.2 `PhieuNhapXuat.danhSachHang` — thêm trường truy vết (chỉ phiếu `NHAP_MUA`)

```js
// Mỗi dòng hàng, thêm (đều optional để không phá phiếu cũ):
soLuongMua: { type: Number },   // số theo đơn vị mua, vd 3 (cuộn)
donViMua:   { type: String },   // snapshot 'Cuộn' tại thời điểm nhập
donGiaMua:  { type: Number },   // giá theo đơn vị mua, vd 500000 (đ/cuộn)
// soLuong (đã có) = LƯỢNG THỰC ĐO theo đơn vị cơ sở, vd 148 (m)  ← số ghi vào kho
// donGia   (đã có) = ĐƠN GIÁ theo đơn vị cơ sở = (soLuongMua × donGiaMua) / soLuong
```

**Bất biến quan trọng:** `soLuong` và `donGia` (đã có sẵn) LUÔN là giá trị **đơn vị cơ sở**. Đây là 2 số duy nhất đi xuống `TheKho`/`giaVon.js`. Các trường `*Mua` chỉ để lưu vết & hiển thị.

---

## 4. Luồng nghiệp vụ

### 4.1 Nhập mua — BIẾN THIÊN (case chính)
```
1. Chọn mặt hàng → form hiện: đơn vị mua = Cuộn, đơn vị cơ sở = Mét
2. Khai:  số cuộn = 3   |   đơn giá = 500.000 đ/cuộn  (⇒ tổng 1.500.000 đ)
3. Thủ kho cân/đo thực tế → nhập LƯỢNG THỰC = 148 m
4. Hệ thống tự tính:
      đơn giá cơ sở = 1.500.000 / 148 = 10.135,14 đ/m
5. Ghi TheKho/TonKho: +148 m @ 10.135,14 đ/m   (giaVon.js chạy như cũ)
```

### 4.2 Nhập mua — CỐ ĐỊNH
```
Khai số cuộn = 3 → auto lượng cơ sở = 3 × heSoQuyDoi(50) = 150 m
(vẫn cho sửa tay nếu lô này lệch). Đơn giá cơ sở = tổng tiền / 150.
```

### 4.3 Nhập mua — KHÔNG quy đổi
Y hệt hiện tại: nhập thẳng số lượng + đơn giá theo đơn vị cơ sở.

### 4.4 Xuất kho (mọi loại)
**Không đổi.** Sản xuất tiêu hao theo đơn vị cơ sở (mét/kg) → xuất luôn theo đơn vị cơ sở. Đây là lý do chỉ cần vá khâu **nhập**.

---

## 5. Báo cáo N-X-T & Thẻ kho

1. **Đầu kỳ / Nhập / Xuất / Cuối kỳ đều CÙNG đơn vị cơ sở** → cộng trừ mới đúng.
   **Tuyệt đối không trộn cuộn với mét trong cùng một cột.**
2. Logic tính hiện tại (`tonKhoController.getTonKhoReport`) **không cần sửa** — vì `TheKho` đã ở đơn vị cơ sở.
3. **Cột phụ hiển thị (tùy chọn, không dùng để tính):** "148 m (≈3 cuộn)" cho dễ đọc — chỉ suy ra khi mặt hàng có `donViMua` + hệ số tham chiếu.
4. **Thẻ kho / diễn giải:** ghi rõ "Nhập 3 Cuộn → 148 m @ 10.135 đ/m" để truy vết ngược.

---

## 6. Điểm sinh tử & rủi ro

- ⚠️ **Quy đổi phải ở form nhập**, trước khi ghi `TheKho`. Hạ nguồn unit-agnostic — số vào sai đơn vị thì giá vốn sai và không cứu được.
- ⚠️ **Biến thiên: đơn giá cơ sở khác nhau mỗi lần nhập là BÌNH THƯỜNG.** Bình quân gia quyền liên hoàn (`giaVon.js`) tự hòa các lần nhập — không cần can thiệp.
- ⚠️ **Không đổi đơn vị cơ sở của mặt hàng đã có tồn/lịch sử.** Đổi đơn vị cơ sở = toàn bộ số cũ vô nghĩa. Nếu buộc phải đổi → coi như tạo mã hàng mới.
- ⚠️ **`NHAP_MUA` vẫn bắt buộc `donGia > 0`** (mục 16 CLAUDE.md) — nay hiểu là đơn giá **cơ sở** > 0.

---

## 7. Migration (an toàn, không phá dữ liệu cũ)

```
830 mặt hàng: kieuQuyDoi = 'KHONG', donViMua = '', heSoQuyDoi = 0  (mặc định schema)
  → hành vi y hệt hiện tại, không cần đụng phiếu cũ.
Chỉ bật quy đổi thủ công cho các mặt hàng thực sự mua theo cuộn/bao
  (vải, simili, mút, dây...) — sửa trong Hàng Hoá → mở mặt hàng → khối "Đơn vị & Quy đổi".
```
Phiếu `NHAP_MUA` cũ: các trường `*Mua` để trống → báo cáo/thẻ kho hiển thị như trước (không có dòng quy đổi).

---

## 8. Thay đổi UI

| File | Thay đổi |
|---|---|
| `components/HangHoaModal.jsx` | Thêm khối **"Đơn vị & Quy đổi"**: đơn vị cơ sở (bắt buộc), đơn vị mua, kiểu quy đổi (dropdown), hệ số (chỉ hiện khi CỐ ĐỊNH) |
| `pages/WarehousePage.jsx` (form nhập mua) | Dòng hàng có quy đổi → hiện thêm ô **Số cuộn**, **Đơn giá/cuộn**, **Lượng thực đo**; tự tính đơn giá cơ sở; biến thiên thì lượng thực đo bắt buộc |
| `pages/TonKhoPage.jsx` (báo cáo N-X-T + thẻ kho) | Cột phụ hiển thị quy đổi; diễn giải thẻ kho ghi rõ lần nhập theo đơn vị mua |
| `validators/phieuNhapXuatValidator.js` | Nếu `kieuQuyDoi=BIEN_THIEN`: bắt buộc có lượng thực đo (`soLuong` cơ sở > 0) và `soLuongMua > 0` |

---

## 9. Ngoài phạm vi (để tránh phình)

- ❌ Quy đổi **nhiều cấp** (cuộn → thùng → pallet). Chỉ 1 cấp: đơn vị mua → đơn vị cơ sở.
- ❌ Đổi đơn vị cơ sở của mặt hàng đang có tồn.
- ❌ Quy đổi ở khâu xuất (xuất luôn theo đơn vị cơ sở).
- ❌ Đơn vị bán khác đơn vị kho (chưa cần — xử lý sau nếu phát sinh).

---

## 10. Lộ trình triển khai

| Bước | Nội dung | Ghi chú |
|---|---|---|
| 1 | Thêm 3 trường vào `HangHoa` + `HangHoaModal` (khối Đơn vị & Quy đổi) | Không ảnh hưởng dữ liệu cũ |
| 2 | Thêm trường `*Mua` vào `PhieuNhapXuat` + logic quy đổi ở `phieuNhapXuatController.createPhieu` | Tính `soLuong`/`donGia` cơ sở trước khi vào `giaVon.js` |
| 3 | Sửa form nhập mua `WarehousePage.jsx` (số cuộn / lượng thực đo / auto đơn giá) | Case biến thiên là chính |
| 4 | Validator bắt buộc lượng thực đo khi biến thiên | Chống nhập thiếu |
| 5 | Cột phụ quy đổi + diễn giải thẻ kho ở `TonKhoPage.jsx` | Chỉ hiển thị, không tính |
| 6 | Cập nhật CLAUDE.md (mục Đơn vị tính) | Sau khi chạy ổn |

---

## 11. Ví dụ số đầy đủ (để kiểm thử)

Mặt hàng: **Vải kate đen** — đơn vị cơ sở `Met`, đơn vị mua `Cuộn`, kiểu `BIEN_THIEN`.

| Lần | Số cuộn | Đơn giá/cuộn | Lượng thực đo | Đơn giá cơ sở | Ghi kho |
|---|---|---|---|---|---|
| Nhập 1 | 3 | 500.000 | 148 m | 1.500.000/148 = 10.135,14 | +148 m |
| Nhập 2 | 2 | 520.000 | 95 m | 1.040.000/95 = 10.947,37 | +95 m |
| | | | | **Bình quân sau 2 lần** | (1.500.000+1.040.000)/(148+95) = **10.452,67 đ/m** |
| Xuất SX | | | 50 m | 10.452,67 | −50 m, giá vốn xuất = 522.633 đ |

→ Báo cáo N-X-T: Đầu kỳ 0 · Nhập 243 m · Xuất 50 m · **Cuối kỳ 193 m** (tất cả theo Mét).
