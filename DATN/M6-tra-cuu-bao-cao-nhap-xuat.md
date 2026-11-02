# M6 — Kho, Nhập–Xuất, Giá vốn & Báo cáo (SRS: MOD-5 Kho & Phiếu đề nghị + MOD-6 Báo cáo)

> **Trạng thái (29/10/2026):**
> - ✅ **MOD-5 phần lõi** — F5.0 điểm ghi kho duy nhất + giá vốn, F5.1 phiếu nhập / xuất trực tiếp: 3/3 API, 22 ca kiểm thử (cả bộ **105/105**),
>   đã thử trên trình duyệt. Kèm thay đổi CSDL **S5** (tách `KHAC` → `NHAP_KHAC` / `XUAT_KHAC`, `test_schema.sql` 38/38).
> - ✅ **MOD-5 phần sau** (29/10) — phiếu đề nghị F5.2–F5.6: 8/8 API, 26 ca kiểm thử (cả bộ **194/194**), đã thử trên trình duyệt — xem mục 5.
> - ✅ **MOD-6 báo cáo** (02/11) — tồn kho, thẻ kho, nhập – xuất – tồn theo kỳ (F6.1–F6.3) + trang chủ: 3/3 API (+ dashboard ngoài 61),
>   10 ca kiểm thử (cả bộ **214/214**), đã thử trên trình duyệt — xem mục 6. **Đủ 61/61 API của SRS.**
> Đặc tả: `SRS.md` Bước 5 F5.0–F5.6, F6.1–F6.3 · story US-TK-01…05, US-QD-06, US-CH-03.

## 1. Thành phần (phần lõi)

| Lớp | File |
|---|---|
| CSDL | `backend/models/NhapXuatTon.js` — `PhieuNhapXuat` + `PhieuNhapXuatChiTiet`, `TonKho`, `TheKho` + quan hệ |
| Lõi | **`services/khoService.js` → `ghiBienDongKho()`** (F5.0) · **`services/giaVon.js` → `tinhGiaVon()`** |
| API | `routes/phieuNhapXuatRoutes.js` → `controllers/phieuNhapXuatController.js`; `validators/phieuNhapXuatValidators.js` |
| Giao diện | `pages/WarehousePage.jsx` — `_id` → `id`, gửi `hangHoaId`, loại phiếu Nhập khác / Xuất khác tách riêng |
| Kiểm thử | `tests/mod5.giaVon.test.js` (5 ca, hàm thuần) · `tests/mod5.phieuNhapXuat.test.js` (17 ca) |

| API | Quyền |
|---|---|
| `POST /api/phieunhapxuat` | ADMIN, THU_KHO |
| `GET /api/phieunhapxuat` (lọc `NHAP` / `XUAT` / loại cụ thể, từ khoá, khoảng ngày, phân trang), `GET /api/phieunhapxuat/:id` | ADMIN, THU_KHO, QUAN_DOC |

**Loại phiếu người dùng lập (6):** `NHAP_MUA` (bắt buộc đơn giá > 0), `NHAP_SAN_XUAT`, `NHAP_KHAC` → mã **PN-xxxx**;
`XUAT_SAN_XUAT`, `XUAT_BAN`, `XUAT_KHAC` → mã **PX-xxxx**. Bốn loại `NHAP_TRA_LAI`, `GIAI_PHONG_CACH_LY`, `XUAT_HUY`, `XUAT_TRA_NCC` chỉ hệ thống sinh.

## 2. Giá vốn bình quân gia quyền liên hoàn — ví dụ số (đúng AC, có ca kiểm thử)

| Bước | Số lượng | Đơn giá vốn | Thành tiền | Tồn sau | Giá trị tồn | Bình quân |
|---|--:|--:|--:|--:|--:|--:|
| Nhập mua | 100 | 10.000 | 1.000.000 | 100 | 1.000.000 | 10.000 |
| Nhập mua | 50 | 13.000 | 650.000 | 150 | 1.650.000 | **11.000** |
| Xuất SX | 30 | 11.000 (bình quân) | 330.000 | 120 | 1.320.000 | 11.000 (không đổi) |
| Xuất bán | 120 | 11.000 | 1.320.000 | 0 | **0** | 11.000 |

- **Nhập:** bình quân mới = (giá trị tồn cũ + số lượng × đơn giá nhập) / tồn sau. **Xuất:** theo bình quân hiện hành, bình quân không đổi.
- Xuất hết → giá trị tồn về đúng 0 (không để vài đồng lẻ do làm tròn). Nhập không đơn giá (nhập khác, nhập từ SX) → kế thừa bình quân.
- Làm tròn đúng kiểu cột: đơn giá, số lượng 4 số lẻ; tiền 2 số lẻ.

## 3. Đối chiếu AC → ca kiểm thử

| AC | Ca kiểm thử | |
|---|---|:-:|
| US-TK-01 AC1 | 100 × 10.000 + 50 × 13.000 → 150 / 1.650.000 / 11.000 (cả hàm thuần lẫn qua API); thẻ kho `NHAP 100 → 150`, đơn giá vốn 13.000 | ✅ |
| AC2 | phiếu 3 dòng → 3 dòng thẻ kho cùng một phiếu, 3 dòng tồn cập nhật | ✅ |
| AC3 | một dòng đơn giá 0 → 400, **không** sinh phiếu, **không** dòng thẻ kho nào | ✅ |
| AC4 | số lượng ≤ 0 / danh sách trống → đúng câu | ✅ |
| (F5.1) | quy đổi: 2 cuộn × 1.500.000 đ, đo 98 m → máy chủ tự tính 30.612,2449 đ/m (bỏ qua giá trình duyệt gửi), thẻ kho ghi *"Nhập 2 Cuộn → 98 Met (Lô 07)"*; biến thiên mà thiếu số cuộn → 400 | ✅ |
| US-TK-02 AC1 | xuất 30 → 120 / 1.320.000, bình quân giữ 11.000, thẻ kho 330.000; dòng phiếu lưu giá vốn thực 11.000 | ✅ |
| AC2 | xuất hết → tồn 0, giá trị 0 đ tròn (cả trường hợp bình quân lẻ 333,3333) | ✅ |
| AC3 | 3 dòng, dòng 2 thiếu → *"Hàng hoá [VT-X2] … không đủ tồn kho (Hiện có: 5, Cần: 8)"*, dòng 1 và 3 **không** bị trừ, không sinh phiếu | ✅ |
| AC4 | 4 loại hệ thống sinh + loại cũ `KHAC` → *"Loại phiếu không hợp lệ"* | ✅ |
| S5 | nhập khác → **cộng** kho theo bình quân, mã PN · xuất khác → trừ kho, mã PX | ✅ |
| D7 | **A đang giữ dòng tồn, B gửi phiếu xuất 80 từ tồn 100** → B chờ, rồi bị từ chối *"Hiện có: 20"* · **A nhập lần đầu, B cũng nhập** → B chờ, cộng tiếp vào đúng một dòng tồn | ✅ |
| Ngày | ghi lùi ngày được, thẻ kho mang đúng ngày đó · ngày tương lai → 400 | ✅ |
| F5.1 | lọc Nhập / Xuất (Xuất gồm `XUAT_KHAC`), tìm theo mã, phân trang, khoảng ngày ngược → 400, chi tiết 404 | ✅ |
| **K4** | với **mọi** mặt hàng trong CSDL: tồn kho = tồn sau ở dòng thẻ kho cuối; không mã nào tồn âm | ✅ |
| K7 | Quản đốc xem được không lập · QA/QC không xem, không lập · chưa đăng nhập → 401 | ✅ |

**Đã thử trên trình duyệt** (đăng nhập Thủ kho, CSDL chính, sau đó nạp lại dữ liệu mẫu): danh sách phiếu (người lập, tổng tiền, số dòng) ·
lập phiếu **Nhập khác** 25 cái "Vít 3 phân" → CSDL: tồn **2.000 → 2.025** (cộng, không còn bị trừ như bản gốc), bình quân giữ 150, thẻ kho
`NHAP 2000 → 2025 | PN-0001`; phiếu in đúng tiêu đề *PHIẾU NHẬP KHO*, tổng 3.750 đ.

## 4. Giải thích để phản biện

1. **Vì sao chỉ MỘT hàm được ghi kho?** Bản gốc có hai đường ghi kho riêng (phiếu nhập / xuất và hoàn tất phiếu đề nghị) — sửa công thức ở một đường
   quên đường kia là số lượng và giá trị tồn lệch nhau. Bản đồ án: mọi luồng gọi `ghiBienDongKho()`; công thức giá vốn nằm trong `tinhGiaVon()`
   (hàm thuần, kiểm thử bằng đúng con số trong AC). MOD-4 (QC hàng trả lại) và phần sau của MOD-5 sẽ dùng lại đúng hàm này.
2. **Vì sao cần transaction?** Một phiếu nhiều dòng: dòng 2 thiếu tồn thì dòng 1 cũng phải huỷ, không có phiếu "ghi một nửa". Cả phiếu, các dòng,
   tồn kho, thẻ kho nằm trong một transaction — lỗi ở đâu cũng rollback hết (ca US-TK-02 AC3 kiểm cả việc không sinh phiếu).
3. **Hai người xuất cùng lúc — khoá thế nào, chứng minh ra sao?** Đọc dòng tồn bằng `WITH (UPDLOCK, HOLDLOCK)`: người đến sau phải **chờ** người trước
   chốt rồi mới đọc được tồn mới. `HOLDLOCK` khoá cả trường hợp dòng tồn **chưa có** (nhập lần đầu). Kiểm thử **tất định**: test tự mở giao dịch giữ
   dòng tồn (vai người A), gửi phiếu qua API (người B), 0,5 giây sau A mới ghi. Đã thử **bỏ khoá**: phiếu B được duyệt dù chỉ còn 20 (trừ trùng),
   và nhập lần đầu bị lỗi trùng dòng → cả hai ca hỏng; có khoá → đạt. (Ca chạy hai yêu cầu song song kiểu "may rủi" lúc đầu vẫn đạt khi bỏ khoá
   vì hai yêu cầu tình cờ chạy lần lượt — nên đã thay bằng ca tất định.)
4. **Tại sao còn ràng buộc CHECK ở CSDL khi code đã kiểm?** Lớp chặn cuối (K5): `CK_TonKho_khongAm` (tồn không âm), `CK_TheKho_lienHoan`
   (tồn sau = tồn trước ± số lượng). Nếu code có lỗi, CSDL vẫn không nhận dữ liệu sai.
5. **Vì sao làm tròn số lượng 4 số lẻ ngay ở máy chủ?** Số thực của máy tính: 0,1 + 0,2 = 0,30000000000000004. Gửi thẳng xuống, CSDL lưu 0,3000
   nhưng phép so `tồn sau = tồn trước + SL` có thể lệch → CHECK bắt oan. Làm tròn đúng kiểu `DECIMAL(18,4)` trước khi ghi là hết.
6. **Đơn giá khi mua theo cuộn / bao?** Kho tồn theo đơn vị cơ sở (mét). Phiếu ghi số cuộn, giá mỗi cuộn và lượng thực đo; **máy chủ** tự tính đơn giá
   cơ sở = tổng tiền / lượng đo, không tin số trình duyệt gửi lên (có ca kiểm thử gửi giá sai).
7. **S5 — vì sao đổi cấu trúc CSDL?** Bản gốc: "Nhập khác" và "Xuất khác" cùng gửi `KHAC`, máy luôn hiểu là xuất → chọn *Nhập khác* lại bị trừ kho.
   Tách thành hai loại có tên nói rõ hướng; CSDL tự chặn loại cũ mơ hồ. Dữ liệu cũ khi chuyển sang: `KHAC` → `XUAT_KHAC` (đúng như bản gốc đã ghi kho).
8. **Ghi lùi ngày có làm hỏng thẻ kho?** Thẻ kho sắp theo **thứ tự ghi sổ** (Id), ngày chứng từ là cột riêng → tồn trước / tồn sau luôn liên hoàn.
   Báo cáo theo kỳ dùng ngày chứng từ. Không cho ngày tương lai.
9. **Dòng phiếu xuất lưu đơn giá gì?** Đơn giá vốn **thực tế** lúc ghi (bình quân hiện hành) — xem lại phiếu cũ vẫn thấy đúng giá trị đã xuất,
   không phụ thuộc giá bình quân sau này.

## 5. Phiếu đề nghị xuất / nhập, hàng trả lại vào cách ly, xuất bù (F5.2–F5.6)

### 5.1 Thành phần

| Lớp | File |
|---|---|
| CSDL | `models/PhieuDeNghi.js` — `PhieuDeNghi` + `PhieuDeNghiChiTiet` (dòng hàng chụp mã / tên / ĐVT), quan hệ `nguoiTao`, `nguoiDuyet`, `phieuXuatGoc`, `phieuTraLai` |
| Lõi | **`services/hanMucTraLai.js`** — hạn mức còn trả / còn bù / chờ QC, theo dõi, giá xuất gốc · `services/khoService.js → lapPhieuKhoHeThong()` — phiếu kho do hệ thống sinh (F5.5, sau này F4.6) đi qua **đúng một** đường ghi kho F5.0 |
| API | `routes/phieuDeNghiRoutes.js` → `controllers/phieuDeNghiController.js` · `validators/phieuDeNghiValidators.js` |
| Giao diện | `PhieuDeNghiPage.jsx` — `id`, Thủ kho ghi thực xuất / đơn giá **ngay lúc duyệt**, hỏi lý do từ chối, chip phiếu kho sinh ra; sửa 3 lỗi gốc (mục 5.4 câu 6–7) · `QAQCPage.jsx` — ô chọn phiếu ở *Kiểm hàng xuất kho* đã có dữ liệu |
| Kiểm thử | `tests/mod5.phieuDeNghi.test.js` (26 ca) · `DATN/sql/sample_data.sql` — sửa đoạn dọn dữ liệu (mục 5.4 câu 8) |

| API | Quyền |
|---|---|
| `GET /api/phieudenghi` (luôn phân trang), `GET /:id`, `GET /:id/theo-doi` | ADMIN, THU_KHO, QUAN_DOC, QA_QC (QC chỉ đọc để chọn phiếu khi kiểm) |
| `POST /api/phieudenghi`, `PUT /:id` | ADMIN, THU_KHO, QUAN_DOC |
| `PUT /:id/duyet`, `PUT /:id/tuchoi`, `PUT /:id/hoantat` | **chỉ** ADMIN, THU_KHO — bản gốc chỉ kiểm *đã đăng nhập*, QA/QC gọi thẳng API hoàn tất (trừ kho thật) được 🔧 |

```
Lập (CHO_DUYET) ──► Duyệt: ghi thực xuất / đơn giá (DA_DUYET) ──► Hoàn tất: phiếu kho + ghi kho, MỘT transaction (HOAN_THANH)
      └──────────────► Từ chối (TU_CHOI) — không bao giờ động kho, không chiếm hạn mức
PDNX hoàn tất ──► PDTL trả lại (phieuXuatGocId) ──hoàn tất──► NHAP_TRA_LAI vào ô CÁCH LY (giá lúc xuất gốc)
                        └──► PDNX xuất bù (phieuTraLaiId) — tối đa số đã trả, KHÔNG chờ QC ──► QC kết luận hàng cách ly: F4.6
```

### 5.2 Ví dụ số — hàng trả lại không pha giá vốn (US-TK-05 AC1, có ca kiểm thử)

| Bước | Tồn thường | Giá trị thường | Bình quân | Tồn cách ly | Giá trị cách ly |
|---|--:|--:|--:|--:|--:|
| Nhập mua 100 m × 11.000 | 100 | 1.100.000 | 11.000 | 0 | 0 |
| Hoàn tất PDNX xuất 50 m (giá vốn lúc xuất 11.000) | 50 | 550.000 | 11.000 | 0 | 0 |
| Nhập mua 50 m × 14.000 | 100 | 1.250.000 | **12.500** | 0 | 0 |
| Hoàn tất PDTL trả 8 m vải loang màu | **100** | **1.250.000** | **12.500** | **8** | **88.000** (8 × 11.000) |

Hàng lỗi vào ô **cách ly** theo đúng giá lúc nó rời kho (11.000), không phải giá bình quân hiện tại (12.500), và **không** cộng vào ô thường:
tồn khả dụng cho kế hoạch (MOD-3) không tăng ảo, giá vốn hàng tốt không bị kéo theo hàng lỗi.

### 5.3 Đối chiếu AC → ca kiểm thử

| AC | Ca kiểm thử | |
|---|---|:-:|
| US-QD-06 AC1 | lập Xuất NVL 50 m → `PDNX-xxxx` *Chờ duyệt*, người lập, dòng chụp mã / tên / ĐVT; tồn **không đổi** | ✅ |
| (F5.2) | đổi tên mặt hàng trong danh mục → phiếu đã lập giữ tên cũ | ✅ |
| AC2 | phiếu gốc đã xuất 50 → trả 8 "Vải loang màu" → `PDTL-xxxx` *Chờ duyệt*, nối phiếu gốc | ✅ |
| AC3 | danh sách rỗng / dòng chưa chọn hàng / số 0 / loại lạ → 400 | ✅ |
| AC4 | lý do rỗng / toàn dấu cách / không gửi → đúng câu · không chọn phiếu gốc → 400 | ✅ |
| AC5 | đã xuất 50, đã trả 40 (hoàn tất) + đang trả 5 → trả 8 → đúng câu AC · mặt hàng không có trong phiếu gốc → 400 | ✅ |
| AC6 | phiếu gốc chưa hoàn tất → đúng câu AC | ✅ |
| US-TK-03 AC1 | ghi thực xuất 45 rồi duyệt → *Đã duyệt*, người + ngày duyệt, dòng lưu 45; tồn **không đổi** | ✅ |
| AC2 | từ chối kèm lý do → *Từ chối*, ghi chú có lý do, tồn không đổi; phiếu trả lại bị từ chối **thôi chiếm hạn mức** (trước: trả thêm 1 bị chặn; sau: trả 10 được) | ✅ |
| AC3 | duyệt lại phiếu *Đã duyệt* / *Hoàn thành* → đúng câu | ✅ |
| AC4 | từ chối phiếu *Hoàn thành* → đúng câu | ✅ |
| AC5 | QA/QC, Quản đốc gọi duyệt / từ chối / hoàn tất → **403** (6 lời gọi) · QA/QC xem danh sách, theo dõi được nhưng không lập được | ✅ |
| US-TK-04 AC1 | thực xuất 45 → tồn 100 → 55, giá trị 605.000; phiếu kho `PX-xxxx` `XUAT_SAN_XUAT` tham chiếu `PDNX`, tổ = bộ phận; thẻ kho `XUAT 100 → 55` giá 11.000 ô thường | ✅ |
| AC2 | không ghi thực xuất → trừ đúng số đề nghị 12 | ✅ |
| AC3 | 3 dòng, dòng 3 thiếu (có 3, cần 8) → đúng câu, dòng 1–2 **không** bị trừ, **không** sinh phiếu kho, phiếu vẫn *Đã duyệt* | ✅ |
| AC4 | *Chờ duyệt* → *"Chỉ hoàn tất được phiếu đã duyệt"* · hoàn tất lần 2 → *"Phiếu đã hoàn tất"*, tồn không đổi, chỉ 1 phiếu kho | ✅ |
| AC4 | **bấm Hoàn tất hai lần cùng lúc**: A giữ khoá phiếu, B gửi qua API → B chờ ≥ 0,45 giây rồi nhận *"Phiếu đã hoàn tất"*, B không trừ kho | ✅ |
| AC5 | sửa phiếu *Chờ duyệt* được (số mới, mã giữ nguyên); đổi loại phiếu → 400; phiếu *Đã duyệt* → *"Chỉ sửa được phiếu đang chờ duyệt"* | ✅ |
| (F5.5) | xuất bán → `XUAT_BAN` (`PDXB`) · điều chuyển → `XUAT_KHAC` (`PDDC`) · nhập NVL duyệt thiếu đơn giá → 400; có giá 14.000 → `NHAP_MUA` (`PN-`), giá trị tồn tăng đúng 45 × 14.000 | ✅ |
| US-TK-05 AC1 | ví dụ mục 5.2: cách ly 8 m / 88.000, tồn thường và bình quân 12.500 **không đổi**; phiếu `NHAP_TRA_LAI` (`PN-`), thẻ kho ô `CACH_LY` giá 11.000 | ✅ |
| AC2 | xuất bù 5 gắn phiếu trả lại → lập được ngay, không chờ QC; hoàn tất trừ ô thường (100 → 95, cách ly giữ 8) | ✅ |
| AC3 | theo dõi phiếu trả lại (bằng tài khoản QA/QC): trả 8 · bù 5 · QC 0 · chờ QC 8 · còn bù 3 + phiếu kho `NHAP_TRA_LAI` · theo dõi phiếu gốc: xuất 50 · trả 8 · còn trả 42 + phiếu kho `XUAT_SAN_XUAT` | ✅ |
| AC4 | đã trả 8, đã bù 5 → bù thêm 4 → đúng câu AC | ✅ |
| AC5 | phiếu trả lại chưa hoàn tất → xuất bù → đúng câu AC; theo dõi báo còn bù 0 | ✅ |
| AC6 | gốc xuất 10; A trả 6 (duyệt), B trả 6 lọt qua lúc lập (ghi thẳng CSDL) → A hoàn tất được, B bị từ chối *"trả 6 vượt số còn trả được 4"*, cách ly 6, B vẫn *Đã duyệt* | ✅ |
| (F5.2) | lọc loại + trạng thái + từ khoá, phân trang, khoảng ngày ngược → 400, không có → 404, chưa đăng nhập → 401 | ✅ |
| K1 | model `PhieuDeNghiChiTiet` khớp bảng (ca chung ở `nen.test.js`) | ✅ |

**Đã thử trên trình duyệt** (CSDL chính, sau đó nạp lại dữ liệu mẫu):
- *Quản đốc* lập `PDNX-0001` 50 m Simili vàng; chọn *Khác...* ở kho xuất → hiện ô gõ tay (bản gốc không hiện), gõ "Kho phụ xưởng 2" lưu đúng. *(Ô "Khác..." đã bỏ khi chuyển S4 sang khoá ngoại — M3 mục 7.)*
- *Thủ kho* gõ thực xuất 45 trong màn chi tiết → *Duyệt* → *Hoàn tất* → sinh `PX-0001` 45 × 45.000; truy vết hiện phiếu kho.
  *Trả lại hàng lỗi* → form tự nạp hàng, tối đa 45 → trả 8 → `PDTL-0001` → duyệt, hoàn tất → `PN-0002` vào cách ly.
  CSDL: tồn thường 150 → 105, **cách ly 8 / 360.000**, bình quân giữ 45.000. *Tạo phiếu xuất bù* → nạp sẵn 8 → `PDNX-0002`.
- *QA/QC* lập phiếu *Kiểm hàng xuất kho*: ô chọn chỉ có `PDNX-0001` (phiếu xuất bù còn chờ duyệt bị lọc), dòng tự nạp 45 m → `QC-003` gắn đúng phiếu.

### 5.4 Giải thích để phản biện

1. **Vì sao hàng trả lại vào ô cách ly chứ không cộng thẳng vào tồn?** Hàng lỗi chưa biết dùng lại được không; cộng vào tồn thường thì kế hoạch khác
   (MOD-3) tưởng còn hàng, kho có thể xuất nhầm hàng lỗi. Ô cách ly không xuất được, không tính tồn khả dụng; QC kết luận xong mới về tồn thường (F4.6).
2. **Giá nhập cách ly lấy ở đâu?** Giá vốn lúc hàng **rời kho** ở phiếu gốc (ví dụ 5.2) — hàng quay về đúng giá nó đi ra, không pha vào bình quân
   hàng tốt. Tìm theo phiếu kho có mã tham chiếu = mã phiếu gốc (chính hệ thống ghi lúc hoàn tất phiếu gốc). Giới hạn: đây là liên kết bằng
   **chuỗi mã**, `PhieuNhapXuat` không có khoá ngoại tới phiếu đề nghị — thêm cột khoá ngoại sẽ chặt hơn nhưng phải đổi CSDL.
3. **Hạn mức: lúc lập tính cả phiếu đang chờ, lúc hoàn tất chỉ tính phiếu đã hoàn tất — vì sao hai cách?** Lúc lập: chặn sớm, không cho "hứa" trả
   vượt số đã xuất. Lúc hoàn tất (chốt chặn cuối, trong transaction có khoá): ai hoàn tất trước được trước. Nếu vẫn tính cả phiếu đang chờ thì hai
   phiếu lọt qua cùng lúc (cộng lại vượt) sẽ chặn lẫn nhau, không phiếu nào hoàn tất được — bản gốc bị đúng như vậy. Ca AC6 kiểm cả hai vế.
4. **Bấm Hoàn tất hai lần cùng lúc — chứng minh không trừ kho hai lần?** Đọc phiếu `WITH (UPDLOCK, HOLDLOCK)` đầu transaction. Ca kiểm thử tất định:
   test giữ khoá phiếu (người A), gửi lần bấm thứ hai qua API (người B), 0,5 giây sau A đánh dấu hoàn thành và commit → B chờ, rồi thấy *Hoàn thành*.
   Đã thử **bỏ khoá**: B đọc thấy *Đã duyệt*, trừ kho, rồi cũng hoàn tất được (200) → kho bị trừ hai lần. Có khoá → B bị chặn.
5. **Vì sao một hàm `lapPhieuKhoHeThong()`?** Phiếu kho do hệ thống sinh có ở hoàn tất phiếu đề nghị và ở QC hàng trả lại (F4.6). Gom một chỗ, đi qua
   đúng một đường ghi kho F5.0 — tiếp tục nguyên tắc "một đường ghi kho" của phần lõi (bản gốc có hai đường, sửa một quên một là lệch).
6. **Thủ kho ghi thực xuất ở đâu?** Bản gốc: trong *form sửa* phiếu, rồi mới duyệt — nhưng sửa chỉ được khi phiếu còn chờ duyệt, và người lập cũng sửa
   được số đó. Bản đồ án: ghi ngay lúc bấm *Duyệt* (cùng đơn giá với phiếu nhập NVL), người duyệt chịu trách nhiệm số mình ghi.
7. **Ba lỗi giao diện gốc đã sửa.** (a) `FormModal` / `DetailModal` / `PrintModal` khai báo trong trang và dùng như component → mỗi lần gõ, cả form bị
   gỡ và dựng lại, ô nhập mất con trỏ; nay gọi như hàm thường. (b) `SelectOrInput` chọn *Khác...* thì giá trị thành rỗng nên ô gõ tay **không bao giờ
   hiện** — nay là component cấp file có state riêng. (c) Dòng hàng gõ tay không chọn danh mục → tới lúc hoàn tất mới báo lỗi; nay bắt chọn hàng hoá.
8. **Lỗi dữ liệu mẫu.** `sample_data.sql` dọn phiếu đề nghị bằng cách đặt `phieuXuatGocId = NULL` cho mọi phiếu — CSDL chặn vì phiếu trả lại bắt buộc
   có phiếu gốc (`CK_PDN_traLaiBatBuoc`). Trước giờ CSDL chính chưa có phiếu trả lại nên không lộ; nay xoá phiếu trả lại trước rồi mới xoá phần còn lại.
   Script chạy trong transaction với `XACT_ABORT ON` nên lần lỗi đó không làm hỏng dữ liệu (rollback toàn bộ).

## 6. Báo cáo kho (MOD-6, F6.1–F6.3) + trang chủ

### 6.1 Thành phần
| Lớp | File |
|---|---|
| API | `routes/tonKhoRoutes.js` → `controllers/tonKhoController.js` (`getTonKho`, `getTheKho`, `getBaoCaoNXT`, kiểm khoảng ngày `docKhoangNgay`) · `routes/dashboardRoutes.js` → `controllers/dashboardController.js` |
| Giao diện | `TonKhoPage.jsx` — khoá dòng theo `hangHoaId`, cảnh báo theo **tồn tối thiểu của từng mã**, thẻ kho hiện cả tồn cách ly, báo lỗi khoảng ngày thay vì trắng trang, **bỏ nút Nhập CSV** (SRS 0.4) · `Dashboard.jsx` — không phải sửa (giữ hình dạng JSON) |
| Kiểm thử | `tests/mod6.baoCao.test.js` (10 ca) — chạy **sau cùng** trong bộ kiểm thử nên ca K4 có dữ liệu của mọi module trước |

Chỉ đọc, **mọi vai trò** đã đăng nhập: `GET /api/tonkho`, `/api/tonkho/lichsu`, `/api/tonkho/baocao`, `/api/dashboard`. Không có API ghi:
bản gốc còn `POST /init`, `/import-bulk`, `/update` (nạp tồn thẳng) — SRS 0.4 bỏ vì đó là đường ghi kho thứ hai, trái D8.

### 6.2 Ví dụ số — báo cáo theo kỳ và thẻ kho khi ghi lùi ngày (có ca kiểm thử)
Vải có 4 phiếu, **ghi sổ không theo thứ tự ngày** (phiếu 20/09 được ghi sau cùng):

| Thứ tự ghi sổ | Ngày chứng từ | Giao dịch | Tồn trước → sau |
|--:|---|---|---|
| 1 | 20/08 | nhập 100 | 0 → 100 |
| 2 | 05/09 | xuất 30 | 100 → 70 |
| 3 | 03/10 | xuất 20 | 70 → 50 |
| 4 | 20/09 | nhập 50 | 50 → 100 |

- **Thẻ kho** sắp theo thứ tự ghi sổ (mới trước: 4, 3, 2, 1) → tồn trước dòng này = tồn sau dòng kế dưới, liên hoàn trọn vẹn. Nếu sắp theo ngày
  chứng từ (20/08, 05/09, 20/09, 03/10) thì sau dòng 05/09 (tồn 70) là dòng 20/09 có tồn trước 50 → **đứt** — lý do chọn thứ tự ghi sổ.
- **Báo cáo kỳ 01/09 – 30/09** (theo ngày chứng từ): đầu kỳ 100 (phiếu 20/08) · nhập 50 (20/09) · xuất 30 (05/09) · **cuối 120**.
  Phiếu 03/10 nằm ngoài kỳ. Kỳ tới hôm nay: cuối 100 = tồn kho hiện tại (K4).
- **Hàng cách ly không vào báo cáo:** mã nhập 100, xuất 50, tổ trả lại 8 m vào cách ly → báo cáo: đầu 0 · nhập 100 · xuất 50 · **cuối 50**
  (không phải 58); màn tồn kho hiện *50 thường + 8 cách ly*.

### 6.3 Đối chiếu AC → ca kiểm thử
| AC | Ca kiểm thử | |
|---|---|:-:|
| US-CH-03 AC1 | thẻ kho 4 giao dịch (ví dụ 6.2): đủ 4 dòng, mới ghi sổ trước, có phiếu, người thực hiện, ô tồn, ngày chứng từ giữ đúng 20/09; **tồn sau dòng trước = tồn trước dòng sau** ở mọi cặp | ✅ |
| (F6.2) | lọc theo ngày chứng từ tháng 9 → 2 dòng · phân trang 3 / trang → trang 2 có 1 dòng · lọc ô cách ly → `0 → 8` · mã không có → 404 đúng câu · thiếu mã → 400 | ✅ |
| AC2 | kỳ 01/09 – 30/09: 100 + 50 − 30 = 120; mọi dòng thoả đầu + nhập − xuất = cuối · hàng cách ly **không** cộng vào (cuối 50, không phải 58) | ✅ |
| (F6.3) | bỏ mã không có số liệu trong kỳ (mã mới tạo; mã chỉ có giao dịch sau kỳ) | ✅ |
| AC3 | tồn kho tách thường / cách ly: 50 / 550.000 và 8 / 88.000 | ✅ |
| (F6.1) | mã chưa từng nhập vẫn hiện tồn 0 · `duoiToiThieu` theo tồn tối thiểu của mã (0 = không cảnh báo) · lọc dưới tối thiểu, lọc loại · phân trang | ✅ |
| AC4 | từ > đến · tháng 13 · ngày 30/02 · chuỗi lạ → *"Khoảng thời gian không hợp lệ"* (cả báo cáo lẫn thẻ kho) | ✅ |
| **K4** | báo cáo từ đầu tới hôm nay: tồn cuối kỳ = `TonKho.soLuong` của **mọi** mặt hàng trong CSDL kiểm thử (dữ liệu của cả 14 bộ kiểm thử trước) | ✅ |
| (Dashboard) | thêm một mã chưa nhập có tồn tối thiểu → số cảnh báo tăng 1 · top 10 giảm dần · đếm kế hoạch / lệnh đủ trạng thái, tổng khớp CSDL · chất lượng chỉ phiếu đã kết luận | ✅ |
| (Quyền) | 4 vai trò × 4 đường dẫn → 200 · chưa đăng nhập → 401 | ✅ |

**Đã thử trên trình duyệt** (CSDL chính, sau đó nạp lại dữ liệu mẫu): trang chủ hiện số liệu (trước đó 404) — 1 mã dưới tồn tối thiểu (Simili nho 40 < 50),
top 10 tồn. Trang Tồn kho: 14 mã (cả thành phẩm chưa nhập), Simili vàng *130 Met +5 cách ly*, không còn nút *Nhập CSV*; thẻ kho Simili vàng 3 dòng mới
trước, dòng cách ly có nhãn, đầu trang *130 Met + 5 cách ly*; báo cáo 31/10 – 02/11: Simili vàng đầu 150 · xuất 20 · cuối 130; chọn từ 30/11 đến 01/11 →
thông báo *"Khoảng thời gian không hợp lệ"*, trang giữ nguyên (bản gốc đổ thẳng lỗi vào bảng → trắng trang).

### 6.4 Giải thích để phản biện
1. **Vì sao báo cáo tính từ thẻ kho chứ không từ bảng tồn kho?** Bảng tồn chỉ có số **hiện tại**; tồn tại một ngày trong quá khứ phải cộng dồn các dòng
   thẻ kho trước ngày đó. Một câu SQL `SUM(CASE …) GROUP BY` thay cho aggregation pipeline của MongoDB — đúng thế mạnh tổng hợp của SQL.
2. **Làm sao biết báo cáo đúng?** Ca K4: kỳ tới hôm nay thì tồn cuối phải khớp `TonKho` của **mọi** mặt hàng — hai con số đi hai đường khác nhau (cộng dồn
   thẻ kho / số dư do F5.0 ghi), lệch là có lỗi ở ghi kho. Chạy sau cùng trên dữ liệu của cả bộ kiểm thử.
3. **Thẻ kho sắp theo thứ tự ghi sổ — có trái chuẩn kế toán?** Ngày chứng từ vẫn hiển thị và báo cáo theo kỳ vẫn dùng ngày chứng từ. Thứ tự ghi sổ là thứ tự
   tồn trước / tồn sau thật sự được tính (CSDL kiểm liên hoàn khi ghi) — ví dụ 6.2 cho thấy sắp theo ngày thì số tồn bị đứt khi có phiếu ghi lùi ngày.
4. **Vì sao báo cáo bỏ hàng cách ly?** Báo cáo nhập – xuất – tồn để biết hàng **dùng được**; hàng cách ly chưa có kết luận QC. Khi QC kết luận đạt, hàng về
   tồn thường qua phiếu `GIAI_PHONG_CACH_LY` và báo cáo ghi nhận là một lần nhập. Màn tồn kho vẫn hiện riêng số cách ly để không "mất" hàng.
5. **Vì sao kiểm ngày ở máy chủ?** Giao diện có ô chọn ngày, nhưng API vẫn có thể bị gọi thẳng; ngày lạ (30/02, tháng 13) mà đưa xuống SQL sẽ lỗi 500 hoặc
   bị chuyển ngầm thành ngày khác. Kiểm định dạng + ngày có thật + từ ≤ đến → 400 đúng câu, không chạy truy vấn.
6. **Cảnh báo tồn thấp.** Bản gốc tô đỏ cứng "vật tư dưới 50" cho mọi mã — cuộn vải 30 m và hộp vít 30 cái bị đối xử như nhau. Nay theo **tồn tối thiểu
   từng mã** (khai ở danh mục hàng hoá), và trang chủ đếm cả mã **chưa từng nhập** (bản gốc chỉ đếm mã đã có dòng tồn nên bỏ sót).

## 7. Nội dung cho báo cáo
- [x] Ví dụ số minh hoạ bình quân gia quyền liên hoàn (mục 2) · giải thích vì sao thao tác kho cần transaction và khoá (mục 4)
- [x] Ví dụ số hàng trả lại vào cách ly không pha giá vốn (mục 5.2) · sơ đồ luồng phiếu đề nghị dạng chữ (mục 5.1)
- [x] Câu SQL báo cáo NXT (B5 F6.3) + ví dụ thẻ kho khi ghi lùi ngày (mục 6.2)
- [ ] Ảnh: danh sách phiếu, form lập phiếu nhập (có quy đổi), màn chi tiết phiếu đề nghị có truy vết, phiếu in A4, trang chủ, báo cáo NXT, thẻ kho
- [ ] Vẽ lại sơ đồ luồng phiếu đề nghị thành hình
