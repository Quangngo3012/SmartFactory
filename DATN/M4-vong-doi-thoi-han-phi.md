# M4 — Định mức BOM & Kế hoạch sản xuất (SRS: MOD-3 BOM & Kế hoạch sản xuất — MRP)

> (Ánh xạ module "vòng đời" của sườn gốc sang **vòng đời kế hoạch sản xuất** của QLSX.)
>
> **Trạng thái (29/10/2026):**
> - ✅ **MOD-3** — F3.1 định mức BOM, F3.2 bóc tách, F3.3 xem / lập / sửa kế hoạch, F3.4 duyệt / huỷ, F3.5 xoá:
>   27 ca kiểm thử (cả bộ **132/132**), đã thử trên trình duyệt.
> - ⬜ Phần mở rộng `GET /api/khsx/tong-hop-vat-tu` (tab *Tổng hợp vật tư*) — SRS 0.4: làm sau F3.5 nếu còn thời gian, không tính vào K1. Tab đang ẩn.
> Đặc tả: `SRS.md` Bước 5 F3.1–F3.5 · story US-QD-01, US-QD-02, US-QD-03, US-AD-03.

## 1. Thành phần

| Lớp | File |
|---|---|
| CSDL | `backend/models/BomKeHoach.js` — `DinhMucBOM` + `DinhMucBOMChiTiet`; `KeHoachSanXuat` + `KHSXThanhPham`, `KHSXVatTu` (bảng **hiển thị**), `KHSXNhuCau` (nhu cầu **2 cấp**, khoá chính 3 cột) |
| Lõi | **`services/mrpService.js`** — chỉ GỌI các hàm SQL đã có trong `sql/bom_mrp.sql` (`fn_NhuCauVatTu`, `fn_BocTachBOM`, `fn_DaCamKet`, `fn_LamTronTheoDVT`, `fn_VongLapBOM`), không viết lại thuật toán bằng JS |
| API | `routes/bomRoutes.js` → `controllers/bomController.js` · `routes/khsxRoutes.js` → `controllers/khsxController.js` · `validators/bomKhsxValidators.js` |
| Giao diện | `BOMPage.jsx` + `BOMModal.jsx` — `_id` → `id`, nút **Xoá** cho Quản trị, bỏ *Nhập BOM từ CSV* · `ProductionPage.jsx` tab Kế hoạch — `id`, gửi `chiCapMot`, gửi `boQuaKeHoachId` khi sửa, nút **Huỷ** cho Quản trị, hiện cảnh báo vòng lặp |
| Kiểm thử | `tests/mod3.bom.test.js` (8 ca) · `tests/mod3.keHoach.test.js` (19 ca) |

| API | Quyền |
|---|---|
| `GET /api/bom`, `GET /api/bom/:id` | mọi vai trò |
| `POST /api/bom` (tạo mới hoặc thay thế BOM của sản phẩm) | ADMIN, QUAN_DOC |
| `DELETE /api/bom/:id` | ADMIN |
| `POST /api/khsx/boc-tach` | ADMIN, QUAN_DOC |
| `GET /api/khsx` (lọc `?trangThai=`, phân trang `?page=`) | ADMIN, QUAN_DOC, QA_QC, THU_KHO |
| `POST /api/khsx`, `PUT /api/khsx/:id`, `DELETE /api/khsx/:id` | ADMIN, QUAN_DOC |
| `PATCH /api/khsx/:id/status` (duyệt / huỷ / trả về) | **chỉ ADMIN** |

**Vòng đời kế hoạch** (F3.4 — đi ngoài sơ đồ → 400):

```
DANG_LAP ──► CHO_DUYET ──► DA_DUYET ──► HOAN_THANH   (hệ thống tự đặt khi lệnh SX hoàn thành — MOD-4, Q1)
   │            │  ▲            │
   │            └──┘ trả về     │
   └────────────┴───────────────┴──► DA_HUY
```

Chỉ `CHO_DUYET` + `DA_DUYET` **giữ chỗ** vật tư (`fn_DaCamKet`). Huỷ → tự rời khỏi phép cộng, không phải xoá dòng nào.

## 2. Ví dụ số (đúng AC, có ca kiểm thử)

**Tồn khả dụng — US-QD-02 AC1.** Vải simili tồn 100 m; một kế hoạch khác đang *Chờ duyệt* cần 60 m; kế hoạch mới cần 70 m.

| | Số | Ghi chú |
|---|--:|---|
| Tồn vật lý | 100 | kho chưa xuất gì — con số này **đứng yên** dù đã hứa |
| Đã cam kết | 60 | Σ nhu cầu của các kế hoạch Chờ duyệt + Đã duyệt, **cùng cấp** bóc tách |
| Tồn khả dụng | 40 | = 100 − 60 |
| Cần | 70 | |
| **Cần mua thêm** | **30** | = max(0, 70 − 40). So với tồn vật lý (100 ≥ 70) sẽ báo *đủ* — sai, vì 60 m đã hứa cho kế hoạch kia |

**Làm tròn một lần — US-QD-02 AC3.** 3 thành phẩm khác nhau, mỗi cái cần 0,4 m vải và 0,4 cái nẹp:
vải = 1,2 m (ĐVT đo giữ số lẻ) · nẹp = ⌈0,4 + 0,4 + 0,4⌉ = **2 cái**. Làm tròn trong đệ quy sẽ ra ⌈0,4⌉ × 3 = 3 cái — càng nhiều mã dùng chung càng phồng.

**Hai cấp + hao hụt — US-QD-02 AC2 (dữ liệu mẫu).** Lưng ghế 90 → Phôi 90 → Keo 4 kg (hao hụt 2 %); Lưng ghế 135 → Phôi 135 → Keo 3 kg.
Sản xuất mỗi loại 1 cái: *Chỉ cấp 1* dừng ở hai dòng phôi · *Nổ hết* ra **một** dòng keo = 4 × 1,02 + 3 = **7,08 kg**, vít = 7 + 7 = 14.

## 3. Đối chiếu AC → ca kiểm thử

| AC | Ca kiểm thử | |
|---|---|:-:|
| US-QD-01 AC1 | sản phẩm chưa có BOM, lưu 2 dòng → 201 *Đang sử dụng*, xem lại bằng tài khoản QA/QC đúng từng dòng | ✅ |
| AC2 | lưu lại → 200, **cùng id**, chỉ 1 BOM / sản phẩm, dòng cũ bị xoá (không mồ côi) | ✅ |
| (F3.1) | một vật tư 2 dòng: cùng hao hụt → cộng dồn 3 + 4 = 7; khác hao hụt → 400 nêu rõ mã và 2 mức % | ✅ |
| AC3 | chọn Vật tư / mã không tồn tại làm sản phẩm → đúng câu, không lưu | ✅ |
| AC4 | số lượng 0 / âm, hao hụt −1 / 101, không có dòng → 400 lỗi dữ liệu, không lưu | ✅ |
| AC5 | A chứa B, khai B chứa A → *"Định mức tạo vòng lặp: BTP-QD01-VB → TP-QD01-VA → BTP-QD01-VB"* · B chứa chính B · vòng **3 cấp** A → B → C → A · dùng chung vật tư ở nhiều nhánh **không** bị báo nhầm | ✅ |
| (F3.1) | QA/QC, Thủ kho không lưu được (403); 4 vai trò đều xem được; chưa đăng nhập 401 · Quản đốc không xoá được, Quản trị xoá → dòng chi tiết đi theo, xem lại 404 | ✅ |
| US-QD-02 AC1 | cần 70 · tồn 100 · cam kết 60 · khả dụng 40 · mua **30** | ✅ |
| AC2 | chỉ cấp 1 có phôi, không có keo · nổ hết không còn phôi, keo **một dòng** 7,08 kg, vít 14 | ✅ |
| AC3 | vải 1,2 m · nẹp **2** cái | ✅ |
| AC4 | bảng có cả dòng đủ lẫn thiếu → `canMuaThem` giảm dần | ✅ |
| AC5 | danh sách rỗng / thiếu → đúng câu · số lượng 0, −3, 1,5 → 400 · chọn vật tư làm thành phẩm → 400 | ✅ |
| AC6 | BOM cũ có vòng C → D → C (ghi thẳng CSDL, giả lập dữ liệu chuyển sang) → 200, các nhánh còn lại vẫn đúng số, `canhBao` chỉ rõ đường vòng | ✅ |
| (F3.2) | Thủ kho, QA/QC không bóc tách được (403) | ✅ |
| US-QD-03 AC1 | gửi duyệt → `KHSX-xxx`, *Chờ duyệt*, người lập; bảng giả trình duyệt gửi (`tongCanThiet: 1`) bị **bỏ qua**; `KHSX_NhuCau` có đủ **cả hai cấp** (cấp 1: BTP 20, vải 5 · NVL gốc: nhựa 30, vải 5) | ✅ |
| AC2 | sửa 10 → 20 → nhu cầu tính lại (BTP 40, nhựa 60), đổi chế độ hiển thị sang nổ hết · chỉ đổi tổ → giữ danh sách cũ | ✅ |
| AC3 | tổ rỗng / toàn dấu cách / null → đúng câu, không sinh kế hoạch | ✅ |
| AC4 | kế hoạch *Đã duyệt* (mẫu) và *Hoàn thành* → sửa, xoá đều bị từ chối đúng câu | ✅ |
| AC5 | Quản đốc gửi `DA_DUYET` khi lập mới / khi sửa → **403**, không sinh kế hoạch, trạng thái giữ nguyên | ✅ |
| AC6 | lập → xoá (bảng con xoá theo) → lập lại → mã mới **khác và lớn hơn** | ✅ |
| (F3.3) | lọc `?trangThai=DA_DUYET` · phân trang `{data,total,page,pages}` · QA/QC lập → 403 · Thủ kho xoá → 403 | ✅ |
| US-AD-03 AC1 | duyệt → *Đã duyệt*, người duyệt + ngày duyệt; vật tư vẫn bị giữ (cam kết 50) · bóc tách lại cho **chính** kế hoạch đó (`boQuaKeHoachId`) → không tự đếm mình (cam kết 0) | ✅ |
| AC2 | huỷ kế hoạch *Chờ duyệt* → cam kết giảm ngay 80 → 50 | ✅ |
| AC3 | Quản đốc / Thủ kho / QA-QC gọi duyệt → 403, trạng thái giữ nguyên | ✅ |
| AC4 | *Hoàn thành* → *Đã duyệt*, *Đã huỷ* → *Đã duyệt*, *Đang lập* → *Đã duyệt* (nhảy cóc) đều bị từ chối đúng câu · đặt *Hoàn thành* bằng tay → 400 · trạng thái lạ → 400 | ✅ |
| (F3.4) | kế hoạch giả lập dữ liệu cũ (chỉ có danh sách thành phẩm, chưa có nhu cầu 2 cấp), gửi duyệt → máy chủ tự bổ sung cả hai cấp | ✅ |
| K1 | 6 model mới khớp đúng tên bảng / cột trong `schema.sql` (ca chung ở `nen.test.js`) | ✅ |

**Đã thử trên trình duyệt** (CSDL chính, sau đó nạp lại dữ liệu mẫu):
- *Quản đốc*, trang BOM: cây 2 cấp mở rộng đúng · sửa vít 7 → 8, lưu → vẫn đứng ở BOM đang xem, CSDL: 1 BOM, vít 8 ·
  khai Phôi 90 chứa chính nó → thông báo *"Định mức tạo vòng lặp: GT03-50001 → GT03-50001"*, hộp thoại không đóng.
- *Quản đốc*, trang Sản xuất: lọc thành phẩm theo tổ · bóc tách Lưng ghế 90 × 50 *Nổ hết* → keo cần 204, đã cam kết 408 (KH-DEMO-01), thiếu nhiều
  nhất xếp đầu · lưu → `KHSX-001` *Chờ duyệt* · sửa 50 → 60, bóc tách lại: cam kết vẫn 408 (không đếm đôi 204 của chính nó) → keo 244,8.
- *Quản trị*: thấy *Duyệt* / *Huỷ*; duyệt `KHSX-001` → ghi người + ngày duyệt; huỷ KH-DEMO-02 → chỉ còn *Xem* / *Xoá*.

## 4. Giải thích để phản biện

1. **Vì sao thuật toán bóc tách nằm trong SQL (CTE đệ quy) chứ không viết bằng JS?** Bản gốc gọi CSDL lặp theo từng cấp BOM (N cấp → N lượt truy vấn).
   CTE đệ quy duyệt cả cây trong **một** truy vấn, cộng dồn bằng `GROUP BY` — đúng thế mạnh xử lý tập hợp của SQL. Các hàm này đã được kiểm thử riêng
   ở `test_schema.sql` trước khi có API; Node chỉ gọi lại, nên một thuật toán có hai lớp kiểm thử (CSDL và API) mà không phải viết hai lần.
2. **Tồn khả dụng khác tồn vật lý thế nào?** Xem ví dụ mục 2. Kho chỉ giảm khi thật sự xuất hàng; nếu chỉ so với tồn vật lý thì hai kế hoạch song song
   cùng thấy *đủ* với cùng một lượng vải. Trừ phần đã cam kết thì kế hoạch đến sau thấy đúng phần còn lại.
3. **Vì sao lưu nhu cầu HAI cấp (`KHSX_NhuCau`) tách khỏi bảng hiển thị?** Lỗi thật của bản gốc: kế hoạch lập ở chế độ *chỉ cấp 1* lưu phôi,
   kế hoạch *nổ hết* lưu keo — cộng lẫn hai bảng thì keo dùng làm phôi **không** bị giữ chỗ, báo đủ khi đã hứa. Bản đồ án: mỗi lần lưu, máy chủ
   tự bóc tách **cả hai cấp**; phép cộng cam kết chỉ cộng bảng **cùng cấp** với lần bóc tách đang chạy.
4. **Vì sao không dùng bảng vật tư trình duyệt gửi lên?** Đó là số do máy khách tính, có thể cũ (BOM vừa đổi) hoặc bị sửa. Số giữ chỗ phải do máy chủ
   tính — ca kiểm thử US-QD-03 AC1 cố tình gửi số giả và kiểm tra nó bị bỏ qua.
5. **Làm tròn khi nào?** Đúng **một lần**, ở bảng tổng hợp cuối (`fn_LamTronTheoDVT`): ĐVT đếm làm tròn lên, ĐVT đo giữ 4 số lẻ. Ví dụ nẹp ở mục 2.
6. **Chặn vòng lặp ở đâu?** Hai lớp: (1) **lúc lưu** BOM — `fn_VongLapBOM` đi xuôi từ từng vật tư xem có quay về sản phẩm đang lưu không, chạy trong
   transaction lưu; (2) **lúc bóc tách** — dữ liệu chuyển từ hệ cũ có thể đã sẵn vòng lặp: CTE cắt nhánh lặp bằng cột đường đi đã ghé, vẫn trả các
   nhánh khác, kèm cảnh báo + ghi log, không treo máy chủ. Bản gốc chỉ có lớp (2).
7. **Vì sao Quản đốc không được tự duyệt?** Phân tách nhiệm vụ: người lập không tự phê duyệt kế hoạch của mình. Bản gốc chỉ ẩn nút trên giao diện,
   gọi thẳng API vẫn duyệt được; bản đồ án chặn ở máy chủ (403) ở **cả** lúc lập mới lẫn lúc sửa.
8. **Ai đặt *Hoàn thành*?** Chỉ hệ thống, khi lệnh sản xuất của kế hoạch hoàn thành (MOD-4, quyết định tạm Q1). Đặt bằng tay → 400; đi ngược
   (*Hoàn thành* → *Đã duyệt*, bản gốc làm được) → 400.
9. **Xoá rồi lập lại có trùng mã không?** Không: mã lấy từ `SEQUENCE` (`sp_SinhMa`), không quay lại kể cả khi xoá hay rollback. Bản gốc đếm số
   bản ghi + 1 nên xoá một kế hoạch rồi lập mới là trùng mã.
10. **BOM đổi sau khi đã lập kế hoạch thì sao?** Kế hoạch giữ **ảnh chụp** nhu cầu lúc lập / sửa — thấy rõ trên trình duyệt: đổi vít 7 → 8,
    KH-DEMO-01 vẫn giữ chỗ 700 (100 × 7). Có chủ đích: con số đã duyệt không tự đổi sau lưng người duyệt; muốn theo BOM mới thì sửa kế hoạch
    (chỉ khi còn *Đang lập* / *Chờ duyệt*).
11. **Truyền danh sách thành phẩm xuống hàm SQL thế nào?** Hàm nhận kiểu bảng `dbo.DanhSachSanXuat`, Sequelize không truyền thẳng được. Gửi **một
    tham số JSON**, trong SQL tách bằng `OPENJSON` vào biến kiểu bảng — vẫn là tham số, không nối chuỗi SQL (không có SQL injection), không phải đổi CSDL.
12. **Quy ước lưu tổ sản xuất.** Theo S4 (chờ GVHD), kế hoạch / hàng hoá / phiếu lưu **tên** tổ — phép đếm "tổ đang được dùng" (MOD-2) cũng so theo tên.
    Khi thử trên trình duyệt phát hiện các ô chọn tổ (hàng hoá, kế hoạch, phiếu kho) lại gửi **mã** tổ → lọc thành phẩm theo tổ ra 0, sửa hàng hoá
    mẫu không tự chọn được tổ. Đã sửa cả 4 ô chọn về gửi tên.
    → *Cập nhật 02/11:* S4 đã chuyển sang khoá ngoại — các ô chọn gửi **id** tổ (M3 mục 7).

## 5. Ngoài phần đã làm
- **Tổng hợp vật tư toàn xưởng** (`tong-hop-vat-tu`) — mở rộng, dùng lại `KHSX_NhuCau`; tab đang ẩn bằng cờ `CO_TONG_HOP_VAT_TU` trong `ProductionPage.jsx`.
- **Nhập BOM từ CSV** — đã bỏ theo SRS 0.4 (công cụ nạp dữ liệu ban đầu → script chuyển dữ liệu, không làm API).
- **Giới hạn đã biết:** *đã cam kết* chưa trừ phần vật tư đã thực xuất cho kế hoạch (thiên về an toàn: không bao giờ báo đủ khi thiếu, có thể báo
  thiếu khi đã xuất xong). Muốn chính xác thì trừ theo phiếu xuất gắn lệnh sản xuất → kế hoạch (MOD-4 / MOD-5 phần sau).

## 6. Nội dung cho báo cáo
- [x] Ví dụ số tồn khả dụng, làm tròn một lần, hai cấp + hao hụt (mục 2) · giải thích hai lớp chặn vòng lặp (mục 4)
- [ ] Ảnh: cây BOM đa cấp, bảng bóc tách (có dòng thiếu), danh sách kế hoạch với nút Duyệt / Huỷ
- [ ] Trích câu CTE đệ quy `fn_BocTachBOM` + sơ đồ trạng thái kế hoạch (mục 1) cho chương thiết kế
