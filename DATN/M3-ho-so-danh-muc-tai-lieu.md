# M3 — Quản lý danh mục (SRS: MOD-2 · Danh mục)

> **Trạng thái (28/10/2026):** **Phần A — Hàng hoá + import giá vốn: ✅ xong** (5/5 API, 20 ca kiểm thử, cả bộ 68/68, đã thử trên trình duyệt) ·
> **Phần B — kho, tổ sản xuất, đối tác, cấu hình công ty, thông tin hệ thống: ⬜ chưa làm.**
> Đặc tả: `SRS.md` Bước 5 F2.1–F2.5 · story US-AD-04, US-AD-05.

## 1. Các danh mục

| Danh mục | Bảng | Chức năng | Phần |
|---|---|---|:-:|
| Hàng hoá | `HangHoa` | CRUD, phân loại (Vật tư / Bán thành phẩm / Thành phẩm), ĐVT, quy đổi đơn vị mua, giá vốn định mức, **import giá vốn từ CSV** | A ✅ |
| Kho | `Kho` | CRUD, ngừng sử dụng | B |
| Tổ sản xuất | `ToSanXuat` | CRUD, dùng cho ô chọn "bộ phận" | B |
| Đối tác | `DoiTac` | CRUD nhà cung cấp / đại lý / khách lẻ | B |
| Cấu hình công ty | `CauHinhHeThong` | Thông tin đầu phiếu in (tên, MST, địa chỉ, logo) — đúng 1 dòng | B |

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

## 4. Nội dung cho báo cáo
- [x] Phân biệt 2 loại giá vốn · ràng buộc dữ liệu · AC → ca kiểm thử (phần A)
- [ ] Ảnh: danh sách hàng hoá, form thêm / sửa, hộp thoại import (xem trước + báo cáo kết quả)
- [ ] Phần B
