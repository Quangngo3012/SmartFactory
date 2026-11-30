# DATABASE — Thiết kế CSDL quan hệ (SQL Server)

> Chuyển từ **14 collection MongoDB → 23 bảng quan hệ** chuẩn hoá.
> Nguyên tắc: **mảng lồng trong document → bảng con + khoá ngoại**.
> **Nguồn sự thật là [`sql/schema.sql`](sql/schema.sql)** — file này chỉ giải thích thiết kế, không liệt kê lại từng cột.
> Phiên bản 2 (2026-10-05): đã đối chiếu từng model trong `backend/models`, chạy thật trên SQL Server 2019 Express.
> Phiên bản 3 (2026-10-18): thêm S1 sinh mã bằng SEQUENCE, S2 đơn giá phiếu đề nghị, S3 kiểm vòng lặp BOM (theo `B5-module-ipo.md` mục 8) — **36/36 ca kiểm thử đạt**.
> Phiên bản 4 (2026-10-29): S5 tách loại phiếu kho `KHAC` → `NHAP_KHAC` / `XUAT_KHAC` — 38/38 ca kiểm thử (ca 37–38).
> Phiên bản 5 (2026-11-02): S4 — tổ sản xuất, kho chuyển từ **chuỗi tên** sang **khoá ngoại** (`toSanXuatId`, `khoXuatId`, `khoNhapId`) + 2 CHECK theo loại phiếu đề nghị — **43/43 ca** (ca 39–43).
> Phiên bản 6 (2026-11-02): Q3 — vai trò **Tổ trưởng** (`TO_TRUONG`): `NguoiDung.toSanXuatId` → `ToSanXuat` + `CK_NguoiDung_toTruong`; `ToSanXuat` tạo trước `NguoiDung` — **47/47 ca** (ca 44–47).
> Phiên bản 7 (2026-11-04): S7 — **huỷ phiếu kho bằng phiếu đảo** (US-AD-06): loại `XUAT_DAO` / `NHAP_DAO`, cột `PhieuNhapXuat.phieuGocId` (khoá ngoại tự trỏ),
> `CK_PNX_dao`, `CK_PNX_khacGoc`, chỉ mục duy nhất có lọc `UX_PNX_PhieuGoc` — **52/52 ca** (ca 48–52). CSDL đang dùng: [`sql/nang-cap-v7.sql`](sql/nang-cap-v7.sql) (không mất dữ liệu).

---

## 0. Bộ script SQL

| File | Nội dung |
|---|---|
| [`sql/schema.sql`](sql/schema.sql) | 23 bảng nghiệp vụ + bảng `DanhMucMa`, 46 khoá ngoại, 51 CHECK, 24 index, 11 sequence + `sp_SinhMa` / `sp_DongBoSequence` (chạy lại được nhiều lần) |
| [`sql/nang-cap-v7.sql`](sql/nang-cap-v7.sql) | Nâng CSDL **đang dùng** từ v6 lên v7 tại chỗ (thêm cột + ràng buộc phiếu đảo), không mất dữ liệu, chạy lại được |
| [`sql/bom_mrp.sql`](sql/bom_mrp.sql) | Bóc tách BOM đa cấp bằng **CTE đệ quy** + tồn khả dụng (bản SQL của `khsxController.js`) + `fn_VongLapBOM` kiểm vòng lặp khi lưu BOM |
| [`sql/sample_data.sql`](sql/sample_data.sql) | Dữ liệu mẫu trích từ dữ liệu thật (lưng ghế composite, BOM 2 cấp) + kịch bản tồn khả dụng |
| [`sql/test_schema.sql`](sql/test_schema.sql) | 52 ca kiểm thử ràng buộc + thuật toán, tự ROLLBACK |

Máy dev: SQL Server 2019 Express, instance `.\SQLEXPRESS`, CSDL `SmartFactory` (collation `Vietnamese_CI_AS`).
Chạy script bằng **`sql/chay-sql.ps1`** (PowerShell + `System.Data.SqlClient` có sẵn trong Windows, đăng nhập Windows) — từ 26/10/2026
máy dev **thiếu ODBC Driver 17** nên `sqlcmd` báo *"Data source name not found"*. Công cụ tách khối theo `GO` như sqlcmd, dừng ở lỗi đầu tiên
(báo file + dòng), và tự thoát mã 1 khi `test_schema.sql` không đạt đủ ca.

```bash
# trong thư mục backend
npm run db:test        # tạo lại SmartFactory_Test: schema → bom_mrp → sample_data ×2 (lần 2 thử đường nạp lại vào CSDL đã có dữ liệu; npm test tự chạy trước)
npm run db:kiemthu     # 52 ca ràng buộc trên SmartFactory_Test → "đạt 52/52 ca"
npm run db:login       # tạo login SQL riêng cho backend + ghi mật khẩu ngẫu nhiên vào backend/.env

# chạy tay trên CSDL chính (xoá / tạo lại CSDL không phải *_Test phải kèm -ChacChan)
powershell -File DATN/sql/chay-sql.ps1 -CSDL SmartFactory -TaoLai -ChacChan schema.sql bom_mrp.sql sample_data.sql
```
Các script tự `SET QUOTED_IDENTIFIER ON` — bắt buộc vì có filtered index (sqlcmd mặc định OFF; SqlClient mặc định ON).
`-TaoLai` còn đặt **`AUTO_CLOSE OFF`** cho CSDL vừa tạo: SQL Express mặc định bật, làm CSDL tự đóng mỗi khi hết kết nối và lần kết nối sau
phải chờ khởi động lại (đo: 300 lượt kết nối — 193–237 lần khởi động lại; tắt → 0 lần; M8 mục 7.1).

---

## 1. Sơ đồ quan hệ (tóm tắt)

```
NguoiDung ─< (nguoiTao / nguoiDuyet / nguoiThucHien / nguoiKiem ...) mọi bảng chứng từ
HangHoa 1─* DinhMucBOM_ChiTiet *─1 DinhMucBOM *─1 HangHoa (thành phẩm)      ← BOM đa cấp = đồ thị
HangHoa 1─1 TonKho ;  HangHoa 1─* TheKho *─1 PhieuNhapXuat 1─* PhieuNhapXuat_ChiTiet
KeHoachSanXuat 1─* KHSX_ThanhPham ;  1─* KHSX_VatTu (bảng hiển thị) ;  1─* KHSX_NhuCau (2 cấp → tính cam kết)
KeHoachSanXuat 1─* LenhSanXuat 1─* LenhSX_SanPham
KiemTraChatLuong 1─* QC_ChiTiet ;  KiemTraChatLuong *─* PhieuNhapXuat  (qua QC_PhieuKhoSinhRa)
KiemTraChatLuong *─1 LenhSanXuat | PhieuDeNghi | DoiTac (nhà cung cấp)
PhieuDeNghi 1─* PhieuDeNghi_ChiTiet ;  PhieuDeNghi *─1 PhieuDeNghi (phieuXuatGoc / phieuTraLai — tự tham chiếu)
ToSanXuat 1─* HangHoa | KeHoachSanXuat | LenhSanXuat | PhieuNhapXuat | PhieuDeNghi   (toSanXuatId — S4)
ToSanXuat 1─* NguoiDung (toSanXuatId — chỉ tài khoản tổ trưởng, v6)
Kho 1─* PhieuDeNghi (khoXuatId, khoNhapId — S4)
Kho, DoiTac, ToSanXuat, CauHinhHeThong (1 dòng) : danh mục
```

### Ánh xạ Mongo → SQL

| Collection (Mongo) | Bảng (SQL) | Ghi chú tách mảng |
|---|---|---|
| nguoidungs, hanghoas, khos, doitacs, tosanxuats | cùng tên | — |
| cauhinhhethongs | CauHinhHeThong | singleton: `Id` cố định = 1 |
| dinhmucboms | DinhMucBOM + **DinhMucBOM_ChiTiet** | `danhSachVatTu[]` |
| kehoachsanxuats | KeHoachSanXuat + **KHSX_ThanhPham** + **KHSX_VatTu** + **KHSX_NhuCau** | `danhSachThanhPham[]`, `bangVatTuCanThiet[]`, `nhuCauCap1[]` + `nhuCauNVLGoc[]` (gộp 1 bảng, cột `cap`) |
| lenhsanxuats | LenhSanXuat + **LenhSX_SanPham** | `danhSachSanPham[]` |
| phieunhapxuats | PhieuNhapXuat + **PhieuNhapXuat_ChiTiet** | `danhSachHang[]` |
| tonkhos, thekhos | TonKho, TheKho | — |
| phieudenghis | PhieuDeNghi + **PhieuDeNghi_ChiTiet** | `danhSachHang[]` |
| kiemtrachatluongs | KiemTraChatLuong + **QC_ChiTiet** + **QC_PhieuKhoSinhRa** | `danhSachKiemTra[]`, `phieuKhoSinhRa[]` (n–n) |

### Quy ước chung
- Khoá chính `Id INT IDENTITY`; khoá ngoại đặt tên `<thucThe>Id` (riêng cột người dùng giữ tên cũ: `nguoiTao`, `nguoiDuyet`…).
- Mọi bảng chính có `createdAt` / `updatedAt` — trùng tên mặc định của **Sequelize** (`timestamps: true`).
- **Số lượng** `DECIMAL(18,4)` · **đơn giá** `DECIMAL(18,4)` · **thành tiền** `DECIMAL(18,2)` — khớp cách `utils/giaVon.js` làm tròn (đơn giá 4 số lẻ, tiền 2 số lẻ). Mongo lưu số thực (float) → chuyển sang DECIMAL là hết sai số cộng dồn.
- Chuỗi `NVARCHAR` (Unicode tiếng Việt); trường Mongo có `default: ''` → `NOT NULL DEFAULT ''`.

---

## 2. Ràng buộc toàn vẹn — điểm nhấn của bản SQL

Bản Mongo chỉ kiểm tra ở tầng ứng dụng (controller/validator). Bản SQL đưa **mọi quy tắc kiểm được trên một dòng** xuống CSDL → dù ứng dụng có lỗi, dữ liệu sai vẫn không vào được.

### 2.1 Miền giá trị (enum → CHECK IN)
`vaiTro`, mọi `trangThai`, `loaiHangHoa`, `loaiPhieu`, `loaiKiemDinh`, `ketQua`, `loaiGiaoDich`, `loaiTon`, `kieuQuyDoi`, `hinhThucKiem`.

### 2.2 Quy tắc nghiệp vụ đưa xuống CSDL

| Ràng buộc | Quy tắc | Nguồn trong code |
|---|---|---|
| `CK_TonKho_khongAm` | tồn thường / tồn cách ly / giá trị không âm | `TonKho.js` (`min: 0`) |
| `CK_TheKho_lienHoan` | NHAP: `tonSau = tonTruoc + SL` · XUAT: `tonSau = tonTruoc − SL` | `khoService.js` |
| `CK_BOMCT_soLuong`, `CK_BOMCT_haoHut` | định mức > 0, hao hụt 0–100% | `DinhMucBOM.js` |
| `UX_BOM_MotBanHieuLuc` *(filtered unique index)* | mỗi thành phẩm **chỉ 1 BOM `DANG_SU_DUNG`**; BOM đã ngừng giữ bao nhiêu cũng được | `khsxController` dùng `findOne` → ngầm giả định |
| `CK_CauHinh_singleton` | bảng cấu hình chỉ có đúng 1 dòng (`Id = 1`) | `CauHinhHeThong.layCauHinh()` |
| `CK_QC_lenhChiDauRa` | chỉ phiếu QC **ĐẦU RA** mới gắn lệnh SX | `qaqcController.createPhieuKiemDinh` |
| `CK_QC_xuatKhoCanPDN`, `CK_QC_pdnTheoLoai` | QC XUẤT KHO bắt buộc chọn phiếu đề nghị; chỉ XUẤT KHO / HÀNG TRẢ LẠI được gắn phiếu đề nghị | như trên |
| `CK_QC_nccChiTraLai`, `CK_QC_traLaiToanBo` | chỉ QC HÀNG TRẢ LẠI có nhà cung cấp; hàng trả lại luôn kiểm toàn bộ | như trên |
| `CK_QCCT_soLuongLoi` | `soLuongLoi = sửa lại + huỷ + trả NCC` (số dẫn xuất không được lệch) | `KiemTraChatLuong.js` |
| `CK_PDN_traLaiBatBuoc` | phiếu TRẢ LẠI SX bắt buộc có phiếu xuất gốc + lý do | `phieuDeNghiController`, `hangTraLai.js` |
| `CK_PDN_xuatGoc`, `CK_PDN_traLai` | chỉ TRẢ LẠI SX có phiếu gốc; chỉ XUẤT NVL có phiếu trả lại (xuất bù) | `hangTraLai.js` |
| `CK_PDN_toBatBuoc` *(v5)* | phiếu XUẤT NVL / TRẢ LẠI SX bắt buộc có tổ (bộ phận) | `phieuDeNghiController.chuanHoaDanhMuc` |
| `CK_PDN_khoNhap` *(v5)* | chỉ phiếu ĐIỀU CHUYỂN có kho nhập, và kho nhập ≠ kho xuất | như trên |
| `CK_NguoiDung_toTruong` *(v6)* | tổ trưởng gắn đúng một tổ; vai trò khác không gắn tổ | `authController.toCuaVaiTro` |
| Khoá ngoại (45) | không xoá được hàng hoá / người dùng / tổ / kho đang được tham chiếu; đổi tên tổ, kho hiện ngay trên mọi chứng từ | — |
| `ON DELETE CASCADE` | xoá phiếu/BOM/kế hoạch → xoá luôn dòng chi tiết | — |

### 2.3 Quy tắc vẫn phải kiểm ở tầng ứng dụng (khác bảng / cần ngữ cảnh)
- `NHAP_MUA` bắt buộc `donGia > 0` (đơn giá ở bảng chi tiết, loại phiếu ở bảng đầu).
- Dòng QC đã kết luận: `đạt + sửa lại + huỷ + trả NCC = số kiểm tra` (phụ thuộc `ketQua` của phiếu cha).
- Trả NCC chỉ hợp lệ với QC HÀNG TRẢ LẠI (khác bảng).
- Hạn mức trả lại / xuất bù / chờ QC (tổng hợp nhiều phiếu — mục 18 CLAUDE.md).
- Lệnh SX chỉ HOÀN THÀNH khi `đạt + huỷ >= đã làm` (mục 17 CLAUDE.md).

> Có thể đưa các quy tắc này xuống CSDL bằng **trigger**, nhưng đồ án giữ ở tầng ứng dụng để logic nằm một chỗ, dễ kiểm thử (nêu lý do này khi bảo vệ).

---

## 3. Bóc tách BOM đa cấp bằng SQL (MRP) — `sql/bom_mrp.sql`

| Hàm | Tương ứng trong `khsxController.js` |
|---|---|
| `fn_BocTachBOM(@ds, @chiCapMot)` | `explodeBOM()` — **CTE đệ quy** |
| `fn_LamTronTheoDVT(@sl, @dvt)` | `lamTronTheoDVT()` |
| `fn_DaCamKet(@boQuaKeHoachId, @chiCapMot)` | `tinhDaCamKet()` — cộng `KHSX_NhuCau` **đúng cấp**, không cộng bảng hiển thị |
| `fn_NhuCauVatTu(@ds, @chiCapMot, @boQua)` | `calculateBOM()` — bảng nhu cầu hoàn chỉnh |

Ý tưởng CTE: **neo** = các thành phẩm cần làm (cấp 0) → **đệ quy** JOIN với dòng BOM của món cha, `SL con = SL cha × định mức × (1 + hao hụt%)` → giữ lại các **lá** (món không còn BOM hiệu lực) rồi `GROUP BY` cộng dồn vật tư dùng chung.
- **Chống vòng lặp**: cột `duongDi` lưu chuỗi Id trên nhánh (`/2/4/`); gặp Id đã có thì dừng — tương đương `Set visited` bản JS.
- **Làm tròn một lần ở cuối**, không làm tròn trong đệ quy (lý do: mục 8 CLAUDE.md).

### Kịch bản minh hoạ (dữ liệu mẫu)
KH-DEMO-01 (đã duyệt) giữ chỗ 408 kg keo cho 100 lưng ghế 90. Lập KH-DEMO-02 (60 lưng ghế 135):

| Vật tư | Cần | Tồn vật lý | Đã cam kết | **Tồn khả dụng** | **Cần mua** |
|---|---:|---:|---:|---:|---:|
| Keo Polyester (kg) | 180 | 500 | 408 | 92 | **88** |
| Sợi thủy tinh ER13 (kg) | 150 | 400 | 300 | 100 | **50** |
| Simili màu nho (Met) | 84 | 40 | 0 | 40 | **44** |
| Logo simily 135 (Cái) | 60 | 120 | 100 | 20 | **40** |
| Gel coat trong (kg) | 90 | 250 | 180 | 70 | **20** |
| Mouse 8ly (m2) | 48 | 100 | 67 | 33 | **15** |
| Butanox M50 (kg) | 2,4 | 10 | 5 | 5 | 0 |
| Vít 3 phân (Cái) | 420 | 2000 | 700 | 1300 | 0 |

→ So với **tồn vật lý** chỉ thấy thiếu 1 mã (simili); so với **tồn khả dụng** thấy thiếu **6 mã**. Đây là lý do phải trừ phần đã cam kết.

---

## 4. Kết quả kiểm thử (`sql/test_schema.sql`) — 52/52 đạt

> Bảng **từng ca** (mô tả, mong đợi, ràng buộc CSDL trả về, kết quả) sinh tự động ở `M8-bang-ca-kiem-thu.md` mục 4.
> 36 ca đầu (phiên bản 1–3, 2026-10-18) tóm tắt dưới đây; 16 ca sau: loại phiếu `KHAC` tách nhập / xuất (2 ca), tổ / kho thành
> khoá ngoại — S4 (5 ca), tổ trưởng gắn đúng một tổ — S6 (4 ca), phiếu đảo — S7 (5 ca: phiếu đảo thiếu gốc, phiếu thường trỏ gốc,
> phiếu đảo hợp lệ, huỷ một phiếu hai lần, phiếu tự đảo chính nó — ca cuối tạo phiếu rồi sửa cho trỏ về mình, để chính CHECK chặn chứ không phải khoá ngoại).

- 16 ca **phải chặn**: vai trò sai, trùng mã, tồn âm, thẻ kho sai liên hoàn, định mức 0, hao hụt > 100%, 2 BOM hiệu lực, cấu hình dòng 2, 7 ca quy tắc QC / phiếu đề nghị, xoá hàng đang dùng.
- 10 ca **phải cho**: thẻ kho đúng, BOM ngừng dùng, QC đầu ra gắn lệnh, phiếu trả lại hợp lệ, cascade xoá BOM, MRP ra đúng 88 kg, BOM vòng tròn không lặp vô hạn, làm tròn theo ĐVT, **2 ca hồi quy lỗi cam kết lệch cấp** (KH lưu hiển thị cấp 1 vẫn giữ chỗ keo; chế độ cấp 1 trừ phôi đã giữ).
- **10 ca phiên bản 3** (2026-10-18):
  - S3 kiểm vòng lặp BOM: phát hiện vòng 2 bước, tự chứa chính nó, vòng 3 bước (báo kèm đường đi bằng mã hàng, vd `GT05-50001 → GT01-10004 → GT03-50001 → GT05-50001`); **không báo nhầm** vật tư dùng chung.
  - S1 sinh mã: 2 lần gọi ra 2 mã liên tiếp; **xoá kế hoạch rồi lập mới không trùng mã**; loại mã lạ bị từ chối; `sp_DongBoSequence` đặt số tiếp theo sau mã lớn nhất đã có (PDXB-0957 → PDXB-0958).
  - S2: đơn giá âm bị chặn; dòng phiếu xuất không ghi giá mặc định 0.
  - Lưu ý: SEQUENCE **không bị ROLLBACK** trả lại số → chạy test nhiều lần số mã tăng dần (đúng bản chất "nhảy cóc nhưng không trùng"); muốn đếm lại từ 1 thì chạy lại `schema.sql`.

---

## 5. Phát hiện khi thiết kế (đưa vào báo cáo / cần xử lý khi chuyển dữ liệu)

1. **3 BOM có dòng vật tư trùng nhau** (cùng `vatTuId` xuất hiện 2 lần) → chưa đặt `UNIQUE(bomId, vatTuId)`.
   - *Phôi đệm sơ sinh*: dòng 5–8 nhập trùng y hệt dòng 1–4 → bóc tách tính **gấp đôi** 4 vật tư. ✅ **Đã xoá 2026-10-05** (`backend/seeder/xoaDongTrungBOMPhoiDem.js`, bản gốc ở `backend/seeder/backups/`).
   - *Túi simili Combo gối (tròn / vuông)*: trùng **cố ý** (combo 2 món, mỗi món một phần, số lượng khác nhau) → giữ nguyên; khi chuyển sang SQL **gộp cộng dồn** rồi mới thêm `UNIQUE(bomId, vatTuId)`.
2. **Số thực → DECIMAL**: khi chuyển dữ liệu, `tonTruoc`/`tonSau` kiểu float có thể lệch 0,0001 → vi phạm `CK_TheKho_lienHoan`. Script chuyển dữ liệu phải làm tròn 4 số lẻ trước khi ghi.
3. **Lỗi của SQL Server 2019 bản gốc (15.0.2000.5)**: tính năng *scalar UDF inlining* làm `fn_LamTronTheoDVT(2.1, 'Mét')` trả **2.0**. Đã tắt bằng `WITH INLINE = OFF`; nên cài bản vá CU mới nhất. *(Ví dụ hay cho chương kiểm thử: test bắt được lỗi của chính hệ quản trị CSDL.)*
4. **Lệch cấp bóc tách khi tính "đã cam kết"** — ✅ **đã sửa 2026-10-05 ở cả bản Mongo lẫn bản SQL**. KH lập ở chế độ *chỉ cấp 1* lưu bảng theo **bán thành phẩm**, KH *nổ hết* lưu theo **NVL gốc** → `daCamKet` cộng hai loại không cùng cấp, keo dùng cho phôi của KH "cấp 1" không bị tính là đã giữ chỗ → báo đủ khi đã bị hứa. Dữ liệu thật dính lỗi: KHSX-DEMO-1/2 lưu cấp 1 (18 dòng) nên ~70 mã NVL của chúng chưa từng được giữ chỗ.
   Cách sửa: mỗi lần lưu KH, hệ thống tự bóc tách **cả hai cấp** (Mongo: `nhuCauCap1` / `nhuCauNVLGoc`; SQL: bảng `KHSX_NhuCau` cột `cap`); "đã cam kết" chỉ cộng bảng **đúng cấp** với chế độ đang tính. Bảng của người lập (`bangVatTuCanThiet` / `KHSX_VatTu`) chỉ còn để hiển thị. *(Ví dụ tốt cho báo cáo: thiết kế CSDL chặt hơn giúp phát hiện lỗi logic của bản cũ.)*
5. **Phát hiện khi chuyển dữ liệu thật (04/11/2026, M8 mục 8):** mã hàng trùng khi không phân biệt hoa thường (`GT01-70005` ×3 — Mongo chấp nhận,
   `Vietnamese_CI_AS` thì không → giữ bản trong BOM); rác kiểm thử UAT nằm trên CSDL thật (2 mã + 1 BOM → bỏ); 75/98 thành phẩm có mã = tên;
   `toSanXuat` gần như bỏ trống (1/832 có điền). Mục 5.1 (dòng BOM trùng của túi combo) đã **gộp cộng dồn** khi chuyển; chưa thêm
   `UNIQUE(bomId, vatTuId)` vì là thay đổi schema (cần duyệt).
6. `PhieuNhapXuat.doiTac` và `phieuThamChieu` vẫn là **chuỗi tự do** (giữ nguyên như bản Mongo). Hướng chuẩn hoá: `doiTacId` FK → DoiTac, `keHoachId` FK → KeHoachSanXuat (giải quyết luôn hạn chế "chưa trừ được phần đã xuất" ở mục 8 CLAUDE.md).

---

## 6. Việc cần làm tiếp cho module này
- [x] Script DDL đầy đủ `schema.sql` — chạy thật, 24/24 test đạt
- [x] Bóc tách BOM / MRP bằng CTE đệ quy (`bom_mrp.sql`)
- [ ] Vẽ ERD hoàn chỉnh (SSMS Database Diagram hoặc draw.io) → xuất ảnh cho báo cáo
- [ ] View / stored procedure báo cáo nhập–xuất–tồn theo kỳ (thay aggregation `tonKhoController`)
- [x] Script chuyển dữ liệu Mongo → SQL — phần danh mục + BOM (`DATN/chuyen-du-lieu/`, `npm run db:demo:that`, 04/11; mục 5.1 đã xử lý)
- [x] Chuyển tồn kho hiện tại (09/11): một phiếu tồn đầu kỳ `NHAP_KHAC`, làm tròn 4 số lẻ theo mục 5.2 — dữ liệu nguồn không có số quá 4 lẻ
- [ ] Chuyển lịch sử chứng từ / thẻ kho cũ
