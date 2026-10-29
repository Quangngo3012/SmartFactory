# M6 — Kho, Nhập–Xuất, Giá vốn & Báo cáo (SRS: MOD-5 Kho & Phiếu đề nghị + MOD-6 Báo cáo)

> **Trạng thái (29/10/2026):**
> - ✅ **MOD-5 phần lõi** — F5.0 điểm ghi kho duy nhất + giá vốn, F5.1 phiếu nhập / xuất trực tiếp: 3/3 API, 22 ca kiểm thử (cả bộ **105/105**),
>   đã thử trên trình duyệt. Kèm thay đổi CSDL **S5** (tách `KHAC` → `NHAP_KHAC` / `XUAT_KHAC`, `test_schema.sql` 38/38).
> - ⬜ MOD-5 phần sau — phiếu đề nghị F5.2–F5.6 (sau MOD-3, MOD-4 theo SRS 0.6) · ⬜ MOD-6 báo cáo.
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

## 5. Phần còn lại của chương (làm sau)
- Tồn cách ly (hàng NVL lỗi trả lại) — F5.5, F4.6 · Phiếu đề nghị — F5.2–F5.6 · Báo cáo NXT, thẻ kho, tồn kho — F6.1–F6.3.

## 6. Nội dung cho báo cáo
- [x] Ví dụ số minh hoạ bình quân gia quyền liên hoàn (mục 2) · giải thích vì sao thao tác kho cần transaction và khoá (mục 4)
- [ ] Ảnh: danh sách phiếu, form lập phiếu nhập (có quy đổi), phiếu in
- [ ] Sơ đồ luồng phiếu đề nghị · câu truy vấn SQL báo cáo NXT (khi làm MOD-5 phần sau, MOD-6)
