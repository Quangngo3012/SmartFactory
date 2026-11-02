# M3 — Quản lý danh mục (SRS: MOD-2 · Danh mục)

> **Trạng thái (28/10/2026): ✅ MOD-2 xong — 20/20 API.** Phần A (hàng hoá + import giá vốn) 20 ca · phần B (kho, tổ sản xuất, đối tác,
> cấu hình công ty, thông tin hệ thống) 15 ca · cả bộ kiểm thử **83/83** · cả hai phần đã thử trên trình duyệt.
> Đặc tả: `SRS.md` Bước 5 F2.1–F2.5 · story US-AD-04, US-AD-05.

## 1. Các danh mục

| Danh mục | Bảng | Chức năng | Phần |
|---|---|---|:-:|
| Hàng hoá | `HangHoa` | CRUD, phân loại (Vật tư / Bán thành phẩm / Thành phẩm), ĐVT, quy đổi đơn vị mua, giá vốn định mức, **import giá vốn từ CSV** | A ✅ |
| Kho | `Kho` | CRUD, ngừng sử dụng | B ✅ |
| Tổ sản xuất | `ToSanXuat` | CRUD, ngừng sử dụng, dùng cho ô chọn "bộ phận" | B ✅ |
| Đối tác | `DoiTac` | CRUD nhà cung cấp / đại lý / khách lẻ, ngừng sử dụng | B ✅ |
| Cấu hình công ty | `CauHinhHeThong` | Thông tin đầu phiếu in (tên, MST, địa chỉ, logo) — đúng 1 dòng; kèm thông tin hệ thống | B ✅ |

**Hai loại giá vốn — đừng nhầm:** `HangHoa.giaVon` là giá **định mức** (nhập tay / import CSV, dùng ước tính, báo giá);
`TonKho.donGiaBinhQuan` là giá **thực tế** tính từ phiếu nhập (MOD-5). Import CSV ở đây **chỉ** đổi giá định mức, không đụng tồn kho.

## 2. Phần A — Hàng hoá

| Lớp | File |
|---|---|
| CSDL | `backend/models/HangHoa.js` |
| API | `routes/hangHoaRoutes.js` → `controllers/hangHoaController.js`; `validators/hangHoaValidators.js`; `utils/timKiem.js` (thoát ký tự LIKE) |
| Giao diện | `pages/HangHoaPage.jsx` (danh sách, import), `components/HangHoaModal.jsx` (thêm / sửa), **`utils/docCSV.js`** (bộ đọc CSV mới) |
| Kiểm thử | `tests/mod2.hangHoa.test.js` — 20 ca |

| API | Quyền |
|---|---|
| `GET /api/hanghoa` — có `?page` → `{ data, total, page, pages }`; không có → mảng (cho ô chọn); lọc `keyword`, `loaiHangHoa`, `toSanXuat` | mọi vai trò |
| `POST /api/hanghoa`, `PUT/DELETE /api/hanghoa/:id`, `POST /api/hanghoa/import-gia` | ADMIN |

**Đối chiếu AC → ca kiểm thử**

| AC | Ca kiểm thử | |
|---|---|:-:|
| US-AD-04 AC1 | tạo mới, **đọc lại từ CSDL** từng cột · quy đổi cố định đủ / thiếu hệ số | ✅ |
| AC2 | file có 3 mã không tồn tại → *"Đã cập nhật 2 mã hàng."* + liệt kê 3 mã | ✅ |
| AC3 | trùng mã (kể cả khác chữ hoa) · thiếu tên / loại lạ / số âm → 400 kèm lý do từng ô | ✅ |
| AC4 | đang trong BOM · còn tồn · tồn về 0 thì xoá được · đã có chứng từ → CSDL chặn | ✅ |
| AC5 | giá âm / chữ / "15.000" / thiếu mã / mã lặp → liệt kê kèm số dòng, dòng đúng vẫn ghi · gọi thẳng API vẫn bị kiểm · bộ đọc CSV: dấu phẩy / ngoặc kép kép / xuống dòng trong ô, BOM, dấu `;`, thiếu cột | ✅ |
| F2.1 | phân trang + mảng · tìm có dấu không phân biệt hoa thường · từ khoá `%` `_` `[` không khớp bừa · sửa: không đổi được mã, bỏ quy đổi thì xoá đơn vị mua | ✅ |
| K7 | 3 vai trò không phải Quản trị: xem được, thêm / sửa / xoá / import → 403 · chưa đăng nhập → 401 | ✅ |

**Đã thử trên trình duyệt (CSDL chính, sau đó nạp lại dữ liệu mẫu):** danh sách 14 mặt hàng · import file có dòng `"Keo, thùng 20 kg"`, `15.000`, `abc`,
mã không tồn tại → xem trước đánh dấu đúng 2 dòng lỗi; sau khi ghi máy chủ báo *"Đã cập nhật 1 mã hàng."*, 1 mã không tìm thấy, 2 dòng lỗi;
CSDL: giá vào đúng cột `giaVon` · sửa tồn tối thiểu · xoá thành phẩm có BOM → báo lỗi đúng câu.

## 3. Giải thích để phản biện (phần A)

1. **Lỗi "3 cột trỏ về 1 cột" — gặp thật khi làm.** Ba cột số `tonToiThieu`, `giaVon`, `heSoQuyDoi` từng khai báo bằng **chung một object**.
   Sequelize ghi tên cột vào chính object khai báo, nên cả ba thuộc tính đều trỏ về cột `tonToiThieu`: import giá vốn báo *"đã cập nhật"*
   nhưng thực ra ghi đè tồn tối thiểu. Phát hiện nhờ ca kiểm thử **đọc lại từ CSDL** (không tin đối tượng trong bộ nhớ). Sửa: hàm trả object mới
   cho từng cột; thêm ca đối chiếu model kiểm "không có hai thuộc tính cùng một cột" để lỗi này không thể lọt lại ở model khác.
2. **Vì sao viết lại bộ đọc CSV?** Bản gốc tách bằng `split(',')`: ô ghi chú *"Thép tấm, dày 2 mm"* bị cắt làm hai → lệch cột, giá vốn đọc nhầm.
   Bộ đọc mới theo chuẩn RFC 4180 (ngoặc kép, `""`, xuống dòng trong ô), tự nhận `;` của Excel tiếng Việt, báo đúng **số dòng trong file**
   kể cả khi một ô chiếm nhiều dòng. Không thêm thư viện; là hàm thuần nên backend kiểm thử trực tiếp được.
3. **Vì sao chặn "15.000"?** Người Việt viết 15.000 nghĩa là mười lăm nghìn, nhưng máy hiểu là 15 → giá vốn sai 1.000 lần mà không ai biết.
   Thà báo lỗi để người nhập sửa thành `15000`.
4. **Giao diện đã kiểm, sao máy chủ kiểm lại?** Giao diện kiểm để người dùng thấy lỗi **trước khi ghi**; máy chủ kiểm vì ai cũng gọi thẳng API được
   (có ca kiểm thử riêng). Giao diện gửi **mọi** dòng kèm số dòng, nên báo cáo cuối cùng do máy chủ lập — một nguồn sự thật.
5. **Import trong một transaction thì sao dòng lỗi vẫn không làm hỏng cả file?** Dòng lỗi bị loại **trước** khi vào transaction; transaction chỉ bảo vệ
   phần ghi: mất kết nối giữa chừng thì không dòng nào được ghi, không có trạng thái "nửa vời".
6. **Vì sao không cho đổi mã hàng?** Mã đã in trên phiếu, thẻ kho, BOM; đổi mã làm chứng từ cũ không tra ngược được. Cần mã khác thì tạo mặt hàng mới.
7. **Xoá hàng hoá kiểm những gì?** Trong BOM (thành phẩm hoặc thành phần) và còn tồn → báo câu cụ thể. Đã có chứng từ → không đếm từng bảng,
   **12 khoá ngoại** tới `HangHoa` khiến CSDL tự từ chối. Dòng tồn kho bằng 0 không phải chứng từ nên xoá kèm trong cùng transaction.
8. **Tìm kiếm có an toàn không?** Từ khoá luôn đi qua tham số (không nối chuỗi SQL → không SQL injection). Ký tự `%`, `_`, `[` có nghĩa đặc biệt trong
   `LIKE` nên được bọc `[ ]` — gõ `%` không trả về toàn bộ danh mục. Collation `Vietnamese_CI_AS`: không phân biệt hoa thường, có phân biệt dấu.

## 4. Phần B — Kho, tổ sản xuất, đối tác, cấu hình công ty, thông tin hệ thống

| Lớp | File |
|---|---|
| CSDL | `backend/models/DanhMuc.js` — `Kho`, `ToSanXuat`, `DoiTac`, `CauHinhHeThong` (cùng khuôn nên chung một file) |
| API | `controllers/danhMucController.js` (một hàm `taoDanhMuc()` sinh bộ CRUD cho 3 danh mục), `controllers/cauHinhController.js`; 4 file route giữ tên bản gốc: `khoRoutes`, `toSanXuatRoutes`, `doiTacRoutes`, `cauHinhRoutes`; `validators/danhMucValidators.js` |
| Giao diện | `pages/CatalogPage.jsx` (đối tác, tổ — thêm cột + ô *Đang sử dụng*, modal chuyển sang `createPortal`), `pages/SettingsPage.jsx` (tab công ty, kho, hệ thống) |
| Kiểm thử | `tests/mod2.danhMuc.test.js` — 15 ca |

| API | Quyền |
|---|---|
| `GET /api/kho`, `/api/tosanxuat`, `/api/doitac`, `/api/cauhinh` | mọi vai trò (ô chọn trên phiếu, đầu phiếu in) |
| `POST/PUT/DELETE` kho, tổ · `PUT /api/cauhinh` · `GET /api/cauhinh/system-info` | ADMIN |
| `POST/PUT /api/doitac` | ADMIN, THU_KHO · xoá: ADMIN |

**Đối chiếu AC → ca kiểm thử**

| AC | Ca kiểm thử | |
|---|---|:-:|
| US-AD-05 AC1 | thêm kho → mã tự viết HOA, đang dùng, Quản đốc đọc thấy ngay trong danh sách cho ô chọn | ✅ |
| AC2 | sửa địa chỉ công ty → Thủ kho đọc được ngay; CSDL ghi người sửa | ✅ |
| AC3 | trùng mã kho / mã tổ / mã đối tác → câu báo đúng loại | ✅ |
| AC4 | kho có phiếu đề nghị dùng tới · tổ gắn mặt hàng + kế hoạch · đối tác có phiếu nhập → không xoá, nêu rõ dùng ở đâu, gợi ý ngừng sử dụng · chuyển ngừng dùng được · chưa ai dùng → xoá được | ✅ |
| F2.3 | đổi tên tổ đang dùng vẫn được · đổi mã sang mã đã có → 400 · dữ liệu sai → 400 · id không có → 404 | ✅ |
| F2.4 | chưa có dòng cấu hình → tự tạo mặc định · CSDL chặn dòng thứ hai · logo `javascript:` → 400, ảnh base64 → được · email sai → 400 | ✅ |
| F2.5 | Quản trị xem được phiên bản, CSDL, số liệu — chuỗi JSON **không chứa** mật khẩu CSDL, `JWT_SECRET` | ✅ |
| K7 | mọi vai trò xem được · kho, tổ, cấu hình, thông tin hệ thống chỉ Quản trị (3 vai trò còn lại × 8 route → 403) · Thủ kho thêm / sửa đối tác được nhưng không xoá · chưa đăng nhập → 401 | ✅ |

**Đã thử trên trình duyệt:** danh sách đối tác / tổ có cột trạng thái · xoá tổ *Tổ May bọc* → báo *"đang được sử dụng (2 kế hoạch sản xuất,
2 mặt hàng), hãy chuyển sang Ngừng sử dụng"* · bỏ chọn *Đang sử dụng* → tổ chuyển *Ngừng dùng* · tab công ty đọc / lưu địa chỉ ·
tab kho · tab hệ thống (SQL Server Express 15.0.2000.5, `localhost:1433`, 6 số liệu). Sau đó nạp lại dữ liệu mẫu.

## 5. Giải thích để phản biện (phần B)

1. **Ba danh mục, một hàm `taoDanhMuc()` — vì sao?** Kho, tổ, đối tác cùng một khuôn: mã duy nhất, tên, đang dùng / ngừng dùng, xoá phải kiểm
   đang dùng ở đâu. Viết một lần, mỗi danh mục chỉ khai báo phần khác (trường, câu SQL đếm nơi dùng) → sửa luật chung một chỗ, không lệch nhau.
   Route vẫn tách 4 file như bản gốc để đọc quyền của từng API cho dễ.
2. **Vì sao không cho xoá mà bắt "ngừng sử dụng"?** Phiếu cũ lưu tên kho / tổ; xoá danh mục thì không xoá được dấu vết trên phiếu, nhưng báo cáo theo
   kho / tổ sẽ mất "chủ". Ngừng sử dụng: không còn hiện trong ô chọn của phiếu **mới**, lịch sử vẫn nguyên.
3. **Kho, tổ lưu dạng tên — kiểm "đang dùng" thế nào?** Đếm theo tên ở mọi cột chứa tên (phiếu đề nghị, tồn kho, kế hoạch, lệnh, hàng hoá…) bằng
   một câu `UNION ALL`, rồi báo **dùng ở đâu, bao nhiêu**. Đây là hệ quả của S4 (chưa chuyển sang khoá ngoại — chờ GVHD); nếu chuyển sang khoá ngoại
   thì CSDL tự chặn như với đối tác ở phiếu QC, bỏ được các câu đếm.
   → **Đã chuyển sang khoá ngoại ngày 02/11/2026** — xem mục 7.
4. **Cấu hình chỉ một dòng — ai bảo đảm?** CSDL: `CHECK (Id = 1)` + khoá chính → không thể có dòng thứ hai kể cả khi gọi SQL trực tiếp (có ca kiểm thử).
   Backend: `findOrCreate` — CSDL mới chưa có dòng nào thì tự tạo với giá trị mặc định của schema.
5. **Vì sao kiểm logo?** Logo được gắn vào thẻ `<img>` của phiếu in. Chỉ nhận URL `http(s)` hoặc ảnh base64 để chuỗi lạ (vd `javascript:…`) không lọt vào trang.
6. **Thông tin hệ thống có lộ gì không?** Chỉ Quản trị xem được; không trả tên đăng nhập, mật khẩu CSDL hay `JWT_SECRET` — có ca kiểm thử dò chuỗi JSON.
7. **Modal phải dùng `createPortal` — sao lại sửa trang này?** Quy tắc giao diện của dự án (SYSTEM-PROMPT mục 5.12): phần tử cha có `backdrop-filter` / hiệu ứng
   `transform` làm `position: fixed` của modal bị "nhốt" trong khung cha. Trang Danh mục bản gốc chưa theo quy tắc → sửa khi chuyển trang.

## 6. Nội dung cho báo cáo
- [x] Phân biệt 2 loại giá vốn · ràng buộc dữ liệu · AC → ca kiểm thử (phần A, phần B)
- [x] S4 — vì sao đổi kho / tổ từ chuỗi tên sang khoá ngoại (mục 7)
- [ ] Ảnh: danh sách hàng hoá, form thêm / sửa, hộp thoại import (xem trước + báo cáo kết quả), trang Danh mục, Cài đặt (công ty, hệ thống)

## 7. S4 — Kho, tổ sản xuất chuyển sang khoá ngoại (02/11/2026, `schema.sql` v5)

> GVHD chọn phương án **khoá ngoại** cho câu hỏi S4 (SRS mục 0.5). Cả bộ kiểm thử **217/217**, `test_schema.sql` **43/43**, đã thử trên trình duyệt.

**Thay đổi CSDL** (B5 mục 8, S4):

| Bảng | Trước (chuỗi tên) | Sau (khoá ngoại) |
|---|---|---|
| `HangHoa` | `toSanXuat` | `toSanXuatId` NULL được (tổ phụ trách là tuỳ chọn) |
| `KeHoachSanXuat`, `LenhSanXuat` | `toSanXuat` | `toSanXuatId` NOT NULL |
| `PhieuNhapXuat` | `toSanXuat` | `toSanXuatId` NULL được (chỉ phiếu `*_SAN_XUAT`) |
| `PhieuDeNghi` | `boPhan`, `khoXuat`, `khoNhap` | `toSanXuatId`, `khoXuatId` NOT NULL, `khoNhapId` |

Thêm 2 CHECK: `CK_PDN_toBatBuoc` (xuất NVL / trả lại phải có tổ) và `CK_PDN_khoNhap` (chỉ điều chuyển có kho nhập, và khác kho xuất).
Tổng: **44 FK · 48 CHECK**. Giữ dạng chuỗi có chủ đích: `PhieuNhapXuat.doiTac` (đối tác ngoài, nhiều khi khách lẻ không có trong danh mục)
và `TonKho.viTri` (ô ghi chú vị trí).

**Code:** `utils/danhMucHopLe.js` (`layToSanXuat`, `layKho`) — kiểm tổ / kho có trong danh mục và **đang dùng**, trả câu tiếng Việt; dùng ở
hàng hoá, kế hoạch, lệnh, phiếu nhập xuất, phiếu đề nghị. API trả kèm `toSanXuat: { id, maTo, tenTo }`, `khoXuat`, `khoNhap` để giao diện hiện tên
không phải tra lại danh mục. Giao diện gửi **id**; ô *"Khác…"* gõ tay bộ phận / kho ở phiếu đề nghị bị bỏ.

### Giải thích để phản biện

1. **Chuỗi tên sai ở đâu?** (a) Đổi tên tổ thì phiếu cũ vẫn mang tên cũ, báo cáo theo tổ tách làm hai. (b) Gõ "Tổ may bọc" với "Tổ May Bọc" là hai tổ
   trong mắt người đọc báo cáo (dù SQL so không phân biệt hoa thường). (c) Ô *"Khác…"* cho gõ tay bất cứ gì → bộ phận / kho "ma" không có trong danh mục.
   (d) Xoá tổ phải tự đếm theo tên ở 5 bảng; quên một bảng là xoá mất "chủ" của chứng từ. Khoá ngoại xử lý cả bốn: CSDL tự chặn xoá, đổi tên hiện ngay mọi nơi.
2. **Thế còn "phiếu in phải giữ nguyên như lúc lập"?** Áp dụng cho **hàng hoá** trên dòng phiếu (mã / tên / ĐVT vẫn chụp lại lúc lập — F5.2). Tên tổ / kho
   là tên đơn vị nội bộ, đổi tên thường là sửa cho đúng → hiện tên mới là đúng ý. Ai cần tên lúc đó vẫn có `PhieuNhapXuat.doiTac` (chụp lúc ghi kho).
3. **Ngừng sử dụng tổ / kho thì chứng từ cũ ra sao?** Không chọn được cho chứng từ **mới**; chứng từ cũ đang trỏ tới vẫn sửa được phần khác (truyền
   `hienTai` = id đang lưu để không kiểm lại trạng thái). Kế hoạch đã duyệt của một tổ vừa ngừng vẫn phát lệnh được — tổ là của kế hoạch, đã duyệt rồi.
4. **Vì sao vẫn kiểm ở ứng dụng khi CSDL đã có FK?** FK chỉ biết "có / không tồn tại", không biết "đang dùng / ngừng dùng" và trả lỗi tiếng Anh.
   Ứng dụng kiểm trước để báo đúng câu; CSDL là chốt cuối (có ca `test_schema.sql` 39–43 gọi SQL trực tiếp).
5. **Lỗi lộ ra khi làm:** (a) Phần include dùng chung một object cho hai nhánh (`lenhSanXuat.toSanXuat` và `phieuDeNghi.toSanXuat`) → Sequelize sao chép
   giữ tham chiếu chung, hai nhánh thành một → 500 ở mọi API QC. Cùng bài học mục 3 ý 1 ("3 cột trỏ về 1 cột") — đổi sang hàm tạo `kemTo()`.
   (b) `sample_data.sql` xoá `ToSanXuat` trước `HangHoa` → nạp lại mẫu vào CSDL đã có dữ liệu bị FK chặn. `db:test` luôn tạo CSDL mới nên không thấy;
   nay `db:test` nạp mẫu **hai lần** để lần hai đi đúng đường đó.
6. **Chuyển dữ liệu thật của xưởng:** dữ liệu Mongo lưu tên → khi chuyển, tra `ToSanXuat` / `Kho` theo tên (không phân biệt hoa thường, bỏ khoảng trắng thừa);
   tên không khớp thì tạo tổ / kho mới ở trạng thái *ngừng sử dụng* để không mất dữ liệu, rồi Quản trị gộp tay. Script chuyển dữ liệu chưa viết (M8).
