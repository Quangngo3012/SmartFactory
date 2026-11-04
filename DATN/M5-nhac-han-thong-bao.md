# M5 — Lệnh sản xuất & Kiểm soát chất lượng (SRS: MOD-4 Sản xuất & QC)

> (Ánh xạ module "nhắc hạn – thông báo" của sườn gốc sang **vòng nghiệm thu lệnh SX ↔ QC** của QLSX — nơi hệ thống "chốt" trạng thái.)
>
> **Trạng thái (29/10/2026):**
> - ✅ **MOD-4 F4.1–F4.5** — phát lệnh, tiến độ, đổi trạng thái / xoá lệnh, phiếu QC đầu vào / xuất kho / đầu ra, đồng bộ kết quả QC vào lệnh:
>   9/9 API, 36 ca kiểm thử (cả bộ **168/168**, `test_schema.sql` 38/38), đã thử trên trình duyệt.
> - ✅ **F4.6** (02/11) xử lý hàng NVL trả lại — QC kết luận hàng trong cách ly có ghi kho: 10 ca kiểm thử (cả bộ **204/204**), đã thử trên
>   trình duyệt — xem mục 7. Dùng lại `POST` / `PUT /api/qaqc`, không thêm API.
> Đặc tả: `SRS.md` Bước 5 F4.1–F4.6 · story US-QD-04, US-QD-05, US-QC-01…04.

## 1. Thành phần

| Lớp | File |
|---|---|
| CSDL | `backend/models/SanXuatQC.js` — `LenhSanXuat` + `LenhSXSanPham`, `KiemTraChatLuong` + `QCChiTiet` · `models/PhieuDeNghi.js` — chỉ **phần đầu** phiếu (MOD-4 cần đọc để kiểm phiếu Xuất NVL; nghiệp vụ ở MOD-5) |
| Lõi | **`services/dongBoQC.js`** — `dongBoKetQuaQC()` (F4.5): nơi DUY NHẤT tính trạng thái lệnh; `khoaLenh()` khoá dòng lệnh đầu transaction; `hoanThanhKeHoachCuaLenh()` (Q1) |
| API | `routes/lenhSanXuatRoutes.js` → `controllers/lenhSanXuatController.js` · `routes/qaqcRoutes.js` → `controllers/qaqcController.js` · `validators/lenhSxQcValidators.js` |
| Giao diện | `ProductionPage.jsx` tab *Lệnh sản xuất* — `id`, gửi `sanPhamId`, dòng kết quả QC trên từng sản phẩm, nút **Hoàn thành** / **Huỷ lệnh**, sửa lỗi form đơn gấp · `QAQCPage.jsx` — `id`, gửi `…Id` theo đặc tả, chỉ cho chọn sản phẩm của lệnh, ẩn loại *Hàng trả lại*, sửa lỗi form mất dữ liệu khi gõ |
| Kiểm thử | `tests/mod4.lenhSanXuat.test.js` (15 ca) · `tests/mod4.qaqc.test.js` (21 ca) · `tests/helpers/sanXuat.js` (dựng dữ liệu qua chính API) |

| API | Quyền |
|---|---|
| `GET /api/lenhsx` (lọc `?trangThai=`, `?toSanXuat=`, `?keHoachId=`) | mọi vai trò |
| `GET /api/lenhsx/:id` | ADMIN, QUAN_DOC, THU_KHO |
| `POST /api/lenhsx`, `PATCH /api/lenhsx/:id/tiendo`, `PATCH /api/lenhsx/:id/trangthai` | ADMIN, QUAN_DOC |
| `DELETE /api/lenhsx/:id` | ADMIN |
| `GET`, `POST /api/qaqc`, `PUT /api/qaqc/:id` | ADMIN, QA_QC |

**Vòng đời lệnh** — ba trạng thái giữa do hệ thống tự tính, người chỉ đặt tay được hai trạng thái cuối:

```
CHUA_THUC_HIEN ──► DANG_THUC_HIEN ──► CHO_QC ──► HOAN_THANH ──► kế hoạch HOAN_THANH (Q1: vật tư thôi giữ chỗ)
   (tự tính)        (tổ báo tiến độ)  (tổ báo đủ)  (QC: đạt + huỷ ≥ đã làm ở mọi dòng — tự đặt;
                                                    hoặc Quản đốc đóng tay khi làm thiếu số mà QC đã kết luận hết)
   bất kỳ trạng thái chưa cuối ──► DA_HUY (tay) — kế hoạch vẫn Đã duyệt, phát được lệnh khác
```

## 2. Ví dụ số (đúng AC, có ca kiểm thử)

**Nghiệm thu nhiều lượt — US-QC-03 AC1, AC2.** Lệnh 30 cái, tổ báo đã làm 30 → *Chờ QC*.

| Lượt | Phiếu QC | Lệnh ghi (đạt / huỷ / đang sửa) | Đạt + huỷ | Trạng thái |
|---|---|---|--:|---|
| 1 | kiểm 30: đạt 25, sửa lại 3, huỷ 2 — *Duyệt một phần* | 25 / 2 / 3 | 27 < 30 | **Chờ QC** |
| 2 | kiểm lại 3 cái đã sửa: đạt 3 — *Đạt* | 28 / 2 / **0** | 30 | **Hoàn thành** (tự) |

Cộng thô các phiếu: đạt 28, huỷ 2, sửa lại 3 → tổng 33 > 30 (đếm trùng 3 cái đã sửa). Hệ thống chỉ căn cứ **đạt + huỷ** — hai kết cục cuối —
nên 3 cái sửa lại được tính đúng **một lần** ở lần kiểm cuối; cột "đang sửa" = phần chưa có kết luận cuối = min(3, 30 − 28 − 2) = 0.

**Phiếu nháp — US-QC-03 AC5 🔧.** QC lưu nháp (*Chờ kiểm tra*) đã gõ sẵn đạt 30 → lệnh **giữ nguyên** (đạt 0, *Chờ QC*). Bản gốc cộng cả phiếu nháp
→ lệnh tự *Hoàn thành* khi QC chưa kết luận. Sửa phiếu đó thành *Đạt* → lúc này lệnh mới *Hoàn thành*.

**Q1 — giữ chỗ vật tư đến khi lệnh xong.** Kế hoạch 30 cái, mỗi cái 0,5 m vải → giữ 15 m. Phát lệnh: vẫn giữ 15 (bản gốc đặt kế hoạch *Hoàn thành*
ngay lúc phát lệnh → vải thôi giữ chỗ trong khi tổ chưa lĩnh). Lệnh *Hoàn thành* → kế hoạch *Hoàn thành* trong cùng transaction → giữ chỗ về 0.

## 3. Đối chiếu AC → ca kiểm thử

| AC | Ca kiểm thử | |
|---|---|:-:|
| US-QD-04 AC1 | từ kế hoạch đã duyệt → `LS-xxxx` *Chưa thực hiện*, người phát lệnh, ngày yêu cầu; danh sách trình duyệt gửi (999 cái) bị **bỏ qua**, lấy 30 theo kế hoạch; tổ lấy theo kế hoạch; kế hoạch vẫn *Đã duyệt*, vẫn giữ 15 m · phát lần 2 → *"Kế hoạch đã được phát lệnh (LS-…)"* | ✅ |
| AC2 | đơn gấp không kế hoạch → tạo được, `keHoach = null`; một sản phẩm 2 dòng → cộng dồn 8 · thiếu tổ → đúng câu · chọn vật tư → 400 | ✅ |
| AC3 | danh sách rỗng / thiếu → *"Cần có ít nhất một sản phẩm"* · số lượng 0 → 400 | ✅ |
| AC4 | kế hoạch *Đang lập* / *Chờ duyệt* → *"Chỉ phát lệnh từ kế hoạch đã duyệt"* · kế hoạch không có → 404 | ✅ |
| (F4.1) | QA/QC, Thủ kho không phát lệnh (403) · 4 vai trò xem danh sách · chi tiết: Thủ kho được, QA/QC 403 · chưa đăng nhập 401 | ✅ |
| US-QD-05 AC1 | 30 cái, nhập đã làm 12 → *Đang thực hiện* | ✅ |
| AC2 | nhập đủ 30 → *Chờ QC*, **không** tự hoàn thành | ✅ |
| AC3 | QC mới kết luận 20/30 → Quản đốc bấm *Hoàn thành* → đúng câu AC, lệnh giữ *Chờ QC*, số 18 / 2 | ✅ |
| AC4 | lệnh *Hoàn thành* (QC đủ 30) và lệnh *Đã huỷ* → cập nhật tiến độ bị từ chối đúng câu | ✅ |
| AC5 | −1, 31 → đúng câu, số cũ (7) **giữ nguyên** · 1,5 → 400 · sản phẩm không thuộc lệnh → 400 · mảng rỗng → 400 · QA/QC → 403 | ✅ |
| (F4.3) | đặt tay *Chưa thực hiện* / *Đang thực hiện* / *Chờ QC* → 400 · trạng thái lạ → 400 · *Đã huỷ* rồi đổi tiếp → 400 · Thủ kho → 403 | ✅ |
| (F4.3) | chưa làm cái nào → không *Hoàn thành* được (phải huỷ) | ✅ |
| (F4.3 + Q1) | làm 20/30, QC kết luận đủ 20 → hệ thống **không** tự đóng (chưa đủ số) → Quản đốc đóng tay → kế hoạch *Hoàn thành*, giữ chỗ 15 → 0 | ✅ |
| (F4.3 + F3.4) | đang có lệnh chạy → **không huỷ được kế hoạch** · huỷ lệnh → kế hoạch vẫn *Đã duyệt*, vẫn giữ 5 m, phát lại được lệnh mới (mã khác) | ✅ |
| (F4.3) | xoá: Quản đốc 403 · lệnh *Chưa thực hiện* xoá được, xem lại 404 · lệnh *Đang thực hiện* → 400 · lệnh đã có phiếu QC → 400, giữ lại | ✅ |
| US-QC-01 AC1 | xác suất lô 500 mẫu 50: đạt 48, huỷ 2 → `QC-xxx`, số lỗi **máy chủ tính = 2** (trình duyệt gửi 99 bị bỏ qua); tồn + thẻ kho **không đổi** | ✅ |
| (F4.4) | kiểm toàn bộ: cỡ lô máy chủ đặt = số kiểm (trình duyệt gửi 7 bị bỏ qua) | ✅ |
| AC2 | phiếu nháp *Chờ kiểm tra* chỉ có số kiểm → lưu được | ✅ |
| AC3 | *Đạt* mà 45 + 0 + 2 ≠ 50 → đúng câu AC, không sinh phiếu | ✅ |
| AC4 | cỡ lô 30 < mẫu 50 → đúng câu AC | ✅ |
| AC5 | phiếu đầu vào gắn lệnh → đúng câu AC | ✅ |
| (F4.4) | danh sách rỗng · loại *Hàng trả lại* (F4.6 chưa làm) · trả NCC · chọn NCC · số lẻ → 400 | ✅ |
| (F4.4) | Quản đốc, Thủ kho không lập / không xem (403) · lọc loại + kết quả · phân trang · khoảng ngày ngược → 400 | ✅ |
| US-QC-02 AC1 | PDNX đã duyệt, mẫu 10/45 m, *Đạt* → lưu, gắn đúng phiếu, tồn + thẻ kho **không đổi** | ✅ |
| AC2 | không chọn phiếu đề nghị → đúng câu AC | ✅ |
| AC3 | phiếu PDNN / không tồn tại → *"Phiếu được kiểm phải là phiếu Xuất NVL"* · PDNX *Chờ duyệt* → *"Phiếu PDNX-T902 chưa được duyệt xuất"* · phiếu đầu vào gắn phiếu đề nghị → 400 | ✅ |
| US-QC-03 AC1 | đạt 25, sửa 3, huỷ 2 → lệnh 25 / 2 / 3, **vẫn Chờ QC**, kế hoạch vẫn giữ 15 | ✅ |
| AC2 | kiểm lại 3 đạt → 28 + 2 = 30 → **tự Hoàn thành**, "đang sửa" về 0, kế hoạch *Hoàn thành*, giữ chỗ 0 | ✅ |
| (F4.4) | lệnh đã *Hoàn thành* → thêm phiếu mới / sửa phiếu cũ gắn lệnh đó → 400 | ✅ |
| AC3 | 6 + 1 + 1 ≠ 10 → đúng câu AC | ✅ |
| AC4 | lệnh không tồn tại → đúng câu AC | ✅ |
| AC5 | phiếu nháp đạt 30 → lệnh **không đổi**; sửa phiếu thành *Đạt* → lệnh *Hoàn thành*, giữ mã phiếu và người kiểm | ✅ |
| (F4.4) | mặt hàng không thuộc lệnh → *"Dòng 1: [VT-QC03] … không thuộc lệnh LS-…"* | ✅ |
| (F4.5) | làm 10/30, QC đạt 15 → lệnh ghi đạt **10** (không vượt số đã làm), vẫn *Đang thực hiện* | ✅ |
| (F4.4) | sửa phiếu chuyển từ lệnh A sang B → A về 0, B nhận 5 / 3 | ✅ |
| (F4.5) | **A đang ghi phiếu đạt 15 (giữ khoá lệnh), B gửi phiếu đạt 15** → B chờ ≥ 0,45 giây, rồi cộng đúng 30/30 → *Hoàn thành* | ✅ |
| K1 | 5 model mới khớp đúng tên bảng / cột trong `schema.sql` (ca chung ở `nen.test.js`) | ✅ |

**Đã thử trên trình duyệt** (CSDL chính, sau đó nạp lại dữ liệu mẫu):
- *Quản đốc*: phát lệnh từ KH-DEMO-01 → `LS-0001` 100 cái, tổ tự lấy theo kế hoạch · phát **đơn gấp** 12 Phôi 90 cho Tổ Composite → `LS-0002`
  · nhập tiến độ 100 → *Chờ QC*, dòng "QC: đạt 0 · huỷ 0 · chờ kết luận 100" · bấm *Hoàn thành* → bị chặn đúng câu AC3.
- *QA/QC*: form lập phiếu không còn loại *Hàng trả lại*; chọn đầu ra → chỉ hiện lệnh đang chờ QC / đang làm; chọn LS-0001 → ô hàng hoá **chỉ còn**
  Lưng ghế 90 · phiếu kiểm lại 5: đạt 3, huỷ 2 → LS-0001 đạt 98 + huỷ 2 = 100 → **tự Hoàn thành**, KH-DEMO-01 *Hoàn thành*.
- Phát hiện 2 lỗi có sẵn của giao diện gốc (đã sửa, xem mục 4 câu 11–12).

## 4. Giải thích để phản biện

1. **Vì sao tổ báo đủ số mà lệnh chưa xong?** Số đã làm là tổ **tự khai**; lệnh chỉ xong khi QC kết luận hết. Bản gốc: tổ gõ đủ số là lệnh tự
   *Hoàn thành* — làm 30, QC chỉ đạt 25 mà hệ thống vẫn báo xong. Nên có trạng thái trung gian *Chờ QC*.
2. **Chống đếm trùng thế nào?** Mỗi sản phẩm chỉ có 2 kết cục cuối: đạt hoặc huỷ. "Sửa lại" là trạng thái tạm — hàng quay về tổ, QC kiểm lại trên
   phiếu khác. Lệnh chỉ đóng khi **đạt + huỷ ≥ đã làm**; cột "đang sửa" chỉ là phần chưa có kết luận cuối. Ví dụ mục 2.
3. **Vì sao bỏ phiếu nháp khỏi phép cộng?** Phiếu *Chờ kiểm tra* là chỗ QC ghi dở. Cộng cả nháp thì lệnh có thể tự đóng khi QC chưa kết luận
   (lỗi thật của bản gốc, ca AC5). Chỉ phiếu *Đạt / Không đạt / Duyệt một phần* mới được tính.
4. **Vì sao chỉ một hàm tính trạng thái lệnh?** Tiến độ (F4.2) và phiếu QC (F4.4) đều đổi số của lệnh; nếu mỗi chỗ tự tính trạng thái theo cách
   riêng thì sớm muộn sẽ lệch. Cả hai gọi `dongBoKetQuaQC()` — cùng cách MOD-5 chỉ có một hàm ghi kho.
5. **Hai phiếu QC cùng lúc cho một lệnh — khoá thế nào, chứng minh ra sao?** Khoá dòng lệnh `WITH (UPDLOCK, HOLDLOCK)` **ngay đầu** transaction,
   trước mọi lệnh ghi. Ca kiểm thử tất định: test tự giữ khoá lệnh (người A), gửi phiếu qua API (người B), 0,5 giây sau A mới cộng và commit →
   B chờ rồi cộng đủ 30/30. Đã thử **bỏ khoá**: hai giao dịch chờ vòng nhau (mỗi bên đọc tổng thì vướng dòng phiếu chưa commit của bên kia) →
   SQL Server phát hiện **deadlock** và huỷ yêu cầu của B (500). Có khoá → đạt.
6. **Q1 — vì sao phát lệnh không giải phóng giữ chỗ?** Phát lệnh chưa phải là đã lĩnh vật tư. Bản gốc chuyển kế hoạch *Hoàn thành* ngay lúc
   phát lệnh → vải thôi giữ chỗ, kế hoạch khác bóc tách sẽ thấy dư và "hứa" lại. Bản đồ án giữ *Đã duyệt* tới khi lệnh *Hoàn thành*.
7. **Vì sao phát lệnh từ kế hoạch lại bỏ danh sách trình duyệt gửi?** Số lượng đã được duyệt nằm trong kế hoạch; cho trình duyệt gửi số khác thì
   lệnh có thể làm nhiều hơn số đã duyệt và đã giữ chỗ vật tư. Cùng nguyên tắc MOD-3: số quan trọng do máy chủ tính.
8. **Vì sao chỉ đặt tay được *Hoàn thành* / *Huỷ*?** Ba trạng thái giữa phản ánh số liệu (tiến độ, kết quả QC) — cho đặt tay là để trạng thái nói
   một đằng, số liệu một nẻo (bản gốc đặt được *Chưa thực hiện* cho lệnh đã làm 20 cái). *Hoàn thành* tay chỉ dùng khi tổ làm thiếu số và vẫn qua
   chốt chặn QC; *Hoàn thành* và *Đã huỷ* là trạng thái cuối.
9. **Lệnh đã *Hoàn thành* sao không cho sửa QC?** Kế hoạch của nó đã *Hoàn thành* (trạng thái cuối, vật tư đã thả). Mở lại lệnh mà kế hoạch không
   mở lại được → hai bên lệch nhau. Sai sót sau khi đóng xử lý bằng chứng từ điều chỉnh, không sửa lùi lịch sử.
10. **Huỷ kế hoạch khi đang có lệnh chạy?** Bị chặn: huỷ kế hoạch là thả giữ chỗ vật tư trong khi xưởng vẫn đang làm. Phải huỷ lệnh trước.
11. **Lỗi form QC mất dữ liệu (giao diện gốc).** Khung modal `Overlay` được khai báo **bên trong** component trang → mỗi lần state đổi React coi là
    component mới, gỡ và dựng lại cả form: người dùng gõ một ký tự là ô nhập mất con trỏ; thử tự động thì số nhập vào các ô sau không được ghi
    (phiếu lưu đạt 95 / sửa 5 thay vì 95 / 3 / 2). Chuyển `Overlay` ra ngoài component là hết. `PhieuDeNghiPage` có `SelectOrInput` cùng kiểu lỗi —
    sửa khi làm MOD-5.
12. **Lỗi form phát lệnh đơn gấp (giao diện gốc).** Phần nhập tay sản phẩm chỉ hiện khi danh sách **rỗng** → bấm *Thêm sản phẩm* là form đổi sang
    dạng chỉ đọc "từ KHSX", không chọn được sản phẩm. Đổi điều kiện theo "có chọn kế hoạch hay không".

## 5. Ngoài phần đã làm
- ~~Giao diện QC gốc **chưa có** lưu nháp / sửa phiếu — API đã hỗ trợ (`ketQua: CHO_KIEM_TRA`, `PUT /api/qaqc/:id`).~~
  ✅ Đã làm 04/11 (US-QC-05): nút *Lưu nháp*, *Sửa* (phiếu đã ghi kho chỉ sửa ghi chú), *Xoá* phiếu nháp + `DELETE /api/qaqc/:id`;
  cùng đợt: sửa lệnh chưa thực hiện (`PUT /api/lenhsx/:id`, US-QD-04 AC5–AC7) — xem M8 mục 7.
- ⚠️ Hoàn thành lệnh **chưa** tự nhập kho thành phẩm — thuộc bước kết chuyển giá thành (hướng phát triển, ngoài SRS).
- Tồn kho không theo lô / nhà cung cấp → khi trả NCC, QC phải **tự chọn** nhà cung cấp (hệ thống không biết lô hàng lỗi mua của ai).

## 6. Nội dung cho báo cáo
- [x] Ví dụ số nghiệm thu nhiều lượt + chống đếm trùng (mục 2) · giải thích khoá + deadlock khi bỏ khoá (mục 4)
- [x] Ví dụ số QC hàng trả lại: giá trị chuyển từ ô cách ly sang ô thường (mục 7.2)
- [ ] Sơ đồ trạng thái lệnh (mục 1) vẽ lại thành hình · sơ đồ tuần tự: tổ báo số → QC kết luận → lệnh + kế hoạch *Hoàn thành*
- [ ] Ảnh: danh sách lệnh, hộp tiến độ có dòng QC, form phiếu QC đầu ra, form xử lý hàng trả lại + phiếu kho sinh ra

## 7. F4.6 — QC xử lý hàng NVL trả lại trong khu cách ly (story US-QC-04)

### 7.1 Thành phần
| Lớp | File |
|---|---|
| CSDL | `models/SanXuatQC.js` + `QCPhieuKhoSinhRa` (bảng nối phiếu QC ↔ phiếu kho sinh ra, quan hệ `phieuKhoSinhRa`) |
| Lõi | `controllers/qaqcController.js` — `kiemPhieu()` thêm nhánh hàng trả lại, `ghiKhoKetLuan()`, `giuNguyenSoLieu()` · `services/khoService.js → lapPhieuKhoHeThong()` thêm loại **chuyển ô** `GIAI_PHONG_CACH_LY` · dùng lại `services/hanMucTraLai.js` (chờ QC, khoá phiếu) |
| Giao diện | `QAQCPage.jsx` — bật lại loại *Xử lý hàng SX trả lại* (luồng có sẵn: chọn phiếu PDTL → nạp hàng, mặc định dồn vào "sửa lại", hỏi xác nhận trước khi ghi kho, hiện phiếu kho sinh ra) |
| Kiểm thử | `tests/mod4.hangTraLai.test.js` (10 ca) — cập nhật 2 ca ở `mod4.qaqc.test.js` (loại *Hàng trả lại* nay hợp lệ, câu báo phiếu đề nghị đổi) |

```
PDTL hoàn tất → hàng nằm ô CÁCH LY ──► QC kết luận (một transaction, xong thì KHOÁ phiếu):
     đạt     → PCL-xxxx  GIAI_PHONG_CACH_LY : xuất cách ly + nhập tồn thường (đúng giá đang nằm trong cách ly)
     trả NCC → PX-xxxx   XUAT_TRA_NCC       : xuất cách ly, ghi tên NCC
     huỷ     → PX-xxxx   XUAT_HUY           : xuất cách ly
     sửa lại → không sinh phiếu, nằm lại cách ly → lập phiếu QC mới để kiểm lại
```

### 7.2 Ví dụ số (US-QC-04 AC1, có ca kiểm thử)
Vải: nhập 100 × 11.000 → xuất 50 (giá 11.000) → nhập 50 × 14.000 → tồn thường **100 / 1.250.000 / bình quân 12.500**; trả lại 8 m → cách ly **8 / 88.000**.
QC kết luận 8 m: đạt 3, trả NCC 4, huỷ 1.

| Phiếu kho | Ô cách ly (SL / giá trị) | Ô thường (SL / giá trị / bình quân) |
|---|---|---|
| `PCL-xxxx` giải phóng 3 m | 8 → 5 / 88.000 → 55.000 | 100 → **103** / 1.250.000 → **1.283.000** / **12.456,3107** |
| `PX` trả NCC 4 m | 5 → 1 | không đổi |
| `PX` huỷ 1 m | 1 → **0 / 0** | không đổi |

3 m hàng đạt quay về ô thường **đúng giá lúc nó rời kho (11.000)**, không phải bình quân hiện tại (12.500) → bình quân mới 1.283.000 / 103.
Thẻ kho phiếu `PCL` có 2 dòng: `XUAT CACH_LY 8 → 5` và `NHAP THUONG 100 → 103`, cùng giá 11.000.

### 7.3 Đối chiếu AC → ca kiểm thử
| AC | Ca kiểm thử | |
|---|---|:-:|
| US-QC-04 AC1 | ví dụ 7.2: 3 phiếu kho đúng loại / mã (`PCL-`, `PX-`), cách ly về 0, tồn thường + bình quân đúng số, 2 dòng thẻ kho của `PCL`, phiếu trả NCC ghi tên NCC, phiếu QC `daGhiKho`, số lỗi máy chủ tính = 5 | ✅ |
| (F5.6) | theo dõi phiếu trả lại sau QC: đạt 3 · trả NCC 4 · huỷ 1 · chờ QC 0; đủ 4 phiếu kho (nhập cách ly + 3 phiếu QC sinh) | ✅ |
| AC2 | dồn hết 6 m vào "sửa lại" → **không** sinh phiếu kho, cách ly giữ 6, chờ QC vẫn 6, phiếu vẫn khoá → phiếu kiểm lại đạt 6 → `PCL`, tồn thường +6, cách ly 0 | ✅ |
| AC3 | có trả NCC mà chưa chọn NCC → đúng câu · chọn một **đại lý** làm NCC → 400 · bị từ chối thì cách ly không đổi | ✅ |
| AC4 | đã kết luận 3/8 → kiểm 6 → *"kiểm 6 vượt số đang chờ xử lý 5"* | ✅ |
| AC5 | đổi số liệu phiếu đã ghi kho → đúng câu · gửi lại đúng số cũ + ghi chú mới → 200, ghi chú cập nhật, **không** ghi kho lần hai | ✅ |
| AC6 | phiếu đầu vào ghi trả NCC → đúng câu | ✅ |
| (F4.6) | kiểm xác suất · thiếu phiếu PDTL · chọn phiếu xuất thay vì phiếu trả lại · PDTL chưa hoàn tất · mặt hàng không có trong PDTL · tổng 4 kết cục ≠ số kiểm → đều 400, cách ly không đổi | ✅ |
| (F4.6) | phiếu **nháp** không động kho, không trừ chờ QC → sửa thành *Đạt* → ghi kho đúng lúc đó, một lần | ✅ |
| (F4.6) | **hai phiếu QC cùng lúc** trên một PDTL: A giữ khoá phiếu PDTL rồi kết luận 8, B gửi kết luận 8 qua API → B chờ ≥ 0,45 giây, rồi bị chặn *"vượt số đang chờ xử lý 0"*, cách ly không bị xả | ✅ |

**Đã thử trên trình duyệt** (CSDL chính, sau đó nạp lại dữ liệu mẫu): dựng `PDNX-0003` xuất 20 m → `PDTL-0002` trả 6 m vào cách ly. *QA/QC* chọn loại
*Xử lý hàng SX trả lại* → chọn `PDTL-0002` → form tự nạp 6 m, khoá *kiểm toàn bộ*, mặc định dồn vào sửa lại → nhập trả NCC 3, huỷ 1 (đạt tự bù 2), chọn NCC
→ hộp xác nhận liệt kê đủ 4 hướng → lưu `QC-004`, *"sinh 3 phiếu kho"*; màn chi tiết hiện `PCL-0001 · về tồn thường`, `PX-0003 · trả NCC`, `PX-0004 · xuất huỷ`.
CSDL: tồn thường 130 → **132**, cách ly 6 → 4 → 1 → **0**, phiếu trả NCC ghi đúng tên NCC.

### 7.4 Giải thích để phản biện
1. **Vì sao kết luận QC lại ghi kho ngay?** Kết luận "đạt / trả NCC / huỷ" là quyết định cuối cho hàng trong cách ly; để thủ kho lập thêm phiếu kho bằng tay
   thì dễ quên hoặc ghi lệch số với kết luận. Ghi trong **cùng transaction** với phiếu QC: hoặc cả phiếu QC lẫn phiếu kho cùng có, hoặc không có gì.
2. **Vì sao khoá phiếu QC sau khi ghi kho?** Phiếu QC đã sinh phiếu kho; cho sửa số thì phiếu kho và phiếu QC lệch nhau. Sai sót xử lý bằng phiếu kho
   điều chỉnh (có dấu vết), không sửa lùi lịch sử. Chỉ ghi chú được sửa — bằng chính `PUT` với số liệu giữ nguyên (không thêm API ngoài SRS).
3. **Giá hàng đạt khi về tồn thường?** Giá đang nằm trong cách ly = giá lúc hàng rời kho ở phiếu gốc; về tồn thường như một lần nhập với giá đó (ví dụ 7.2).
   Tổng giá trị tồn của mặt hàng không đổi — chỉ chuyển từ ô này sang ô kia.
4. **"Sửa lại" thì sao?** Không sinh phiếu kho, hàng nằm lại cách ly, vẫn tính là *chờ QC*; kiểm lại bằng phiếu QC mới. Cùng nguyên tắc chống đếm trùng
   như nghiệm thu lệnh: chỉ đạt / huỷ / trả NCC là kết cục cuối.
5. **Hai phiếu QC cùng lúc trên một phiếu trả lại?** Mỗi phiếu tính *chờ QC* trước khi ghi; không khoá thì cả hai cùng thấy 8 m chờ và cùng kết luận 8 m.
   Khoá dòng phiếu PDTL đầu transaction: người sau chờ người trước xong rồi mới tính. Ca kiểm thử tất định; đã thử **bỏ khoá**: phiếu B được lưu (201) →
   16 m kết luận cho 8 m hàng. Có khoá → B bị chặn.
6. **Vì sao bắt kiểm toàn bộ?** Hàng trả lại là hàng đã biết có lỗi, số lượng nhỏ; mỗi cái phải có một kết luận (về kho / trả NCC / huỷ) mới ghi kho đúng
   được — kiểm xác suất không cho biết từng cái đi đâu. CSDL cũng chặn (`CK_QC_traLaiToanBo`).
7. **Vì sao NCC phải là đối tác loại NCC?** Phiếu trả NCC là căn cứ đòi tiền / đổi hàng với nhà cung cấp; bản gốc chọn nhầm một đại lý vẫn lưu được.
