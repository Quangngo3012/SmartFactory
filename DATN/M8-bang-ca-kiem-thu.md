# M8 — Bảng ca kiểm thử (sinh tự động)

> Sinh bởi `DATN/kiem-thu/bang-ca-kiem-thu.mjs` từ kết quả chạy lúc **2026-11-16 11:33:53 (UTC)**,
> Node v24.15.0, CSDL `SmartFactory_Test` tạo mới từ `schema.sql` + dữ liệu mẫu. **Không sửa tay** — chạy lại:
> `cd backend && npm run test:baocao`.

## 1. Tổng hợp

| Nhóm kiểm thử | Nguồn | Số ca | Đạt | Không đạt |
|---|---|---:|---:|---:|
| Kiểm thử chấp nhận (AC của B3) | `backend/tests/*.test.js` | 155 AC | 155 | 0 |
| Toàn bộ ca API + đơn vị (gồm cả ca bổ sung) | `backend/tests/*.test.js` | 353 | 353 | 0 |
| Ràng buộc CSDL + thuật toán bóc tách | `DATN/sql/test_schema.sql` | 52 | 52 | 0 |

- **K1** (mỗi AC có ít nhất một ca kiểm thử tự động và đạt): **155/155** AC — 155 AC có ca, 0 AC chưa có ca.
- **K5** (CSDL tự chặn dữ liệu sai nghiệp vụ): **52/52** ca.
- Tổng thời gian chạy các ca API: 22.0 giây (chạy tuần tự, một CSDL thật).

### 1.1. Theo tác nhân

| Tác nhân | Story | AC | Happy | Error | AC có ca | AC đạt |
|---|---:|---:|---:|---:|---:|---:|
| Nhóm dùng chung (mọi tác nhân) | 3 | 12 | 5 | 7 | 12 | 12 |
| Quản trị hệ thống (ADMIN) | 7 | 32 | 14 | 18 | 32 | 32 |
| Quản đốc (QUAN_DOC) | 7 | 43 | 19 | 24 | 43 | 43 |
| Thủ kho (THU_KHO) | 6 | 30 | 15 | 15 | 30 | 30 |
| Nhân viên QA/QC (QA_QC) | 5 | 23 | 9 | 14 | 23 | 23 |
| Tổ trưởng (TO_TRUONG) | 3 | 15 | 6 | 9 | 15 | 15 |
| **Cộng** | **31** | **155** | **68** | **87** | **155** | **155** |

### 1.2. Theo file kiểm thử

| File | Số ca | Đạt | Thời gian (giây) |
|---|---:|---:|---:|
| `baoMat.test.js` | 4 | 4 | 0.2 |
| `k7.maTranPhanQuyen.test.js` | 71 | 71 | 1.1 |
| `loi.test.js` | 6 | 6 | 0.0 |
| `mod1.gioiHanDangNhap.test.js` | 1 | 1 | 0.1 |
| `mod1.xacThuc.test.js` | 29 | 29 | 3.1 |
| `mod2.danhMuc.test.js` | 16 | 16 | 0.4 |
| `mod2.hangHoa.test.js` | 20 | 20 | 0.5 |
| `mod3.bom.test.js` | 8 | 8 | 0.4 |
| `mod3.keHoach.test.js` | 19 | 19 | 2.1 |
| `mod4.hangTraLai.test.js` | 10 | 10 | 2.4 |
| `mod4.lenhSanXuat.test.js` | 16 | 16 | 1.6 |
| `mod4.qaqc.test.js` | 21 | 21 | 1.5 |
| `mod4.suaLenh.test.js` | 7 | 7 | 1.0 |
| `mod4.suaXoaQC.test.js` | 6 | 6 | 0.5 |
| `mod5.giaVon.test.js` | 5 | 5 | 0.0 |
| `mod5.huyPhieuKho.test.js` | 8 | 8 | 0.5 |
| `mod5.phieuDeNghi.test.js` | 27 | 27 | 2.8 |
| `mod5.phieuNhapXuat.test.js` | 17 | 17 | 1.8 |
| `mod5.toTruong.test.js` | 10 | 10 | 0.5 |
| `mod5.xoaPhieuDeNghi.test.js` | 6 | 6 | 0.3 |
| `mod6.baoCao.test.js` | 10 | 10 | 0.3 |
| `mod6.tienDoTo.test.js` | 5 | 5 | 0.1 |
| `mod7.importKiemKe.test.js` | 17 | 17 | 0.4 |
| `nen.test.js` | 14 | 14 | 0.5 |

## 2. Ca kiểm thử chấp nhận — theo user story (B3)

Cột *Dữ liệu vào* = Given + When, *Kết quả mong đợi* = Then của AC; *Thực tế* = kết quả chạy ca kiểm thử mang đúng mã AC.

### Nhóm dùng chung (mọi tác nhân)

#### US-CH-01 · Đăng nhập

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** tài khoản *thukho@giathai.vn* đang *Hoạt động*; **When** nhập đúng email + mật khẩu, bấm **Đăng nhập** | hệ thống cấp token phiên làm việc, chuyển vào trang chính, thanh menu chỉ hiện các mục của vai trò *Thủ kho*. | `mod1.xacThuc.test.js` · US-CH-01 AC1 · đúng email + mật khẩu → cấp token, trả vai trò, không trả mật khẩu<br>`mod1.xacThuc.test.js` · US-CH-01 AC1 · email viết hoa / có khoảng trắng vẫn đăng nhập được | ✅ Đạt |
| AC2 | Error | **Given** màn hình đăng nhập; **When** nhập sai mật khẩu **hoặc** email không tồn tại | cùng một thông báo *"Email hoặc mật khẩu không hợp lệ"* — không tiết lộ email có tồn tại hay không. | `mod1.xacThuc.test.js` · US-CH-01 AC2 · sai mật khẩu và email không tồn tại → CÙNG một thông báo 401<br>`mod1.xacThuc.test.js` · US-CH-01 AC2 · sai định dạng email → 400, không tới bước so mật khẩu | ✅ Đạt |
| AC3 | Error | **Given** tài khoản đã bị Quản trị khoá; **When** nhập đúng email + mật khẩu | từ chối: *"Tài khoản của bạn đã bị khóa"*. | `mod1.xacThuc.test.js` · US-CH-01 AC3 · tài khoản bị khoá, nhập đúng mật khẩu → 401 "đã bị khóa"<br>`mod1.xacThuc.test.js` · US-CH-01 AC3 · tài khoản bị khoá nhưng nhập SAI mật khẩu → chỉ báo sai, không lộ là đang khoá | ✅ Đạt |
| AC4 | Error | **Given** cùng một máy gửi quá 100 lần đăng nhập trong 15 phút; **When** gửi lần tiếp theo | hệ thống tạm chặn, báo *"Đăng nhập quá nhiều lần, vui lòng thử lại sau."* 🔧 *(bản đang chạy ghi không dấu)*. | `mod1.gioiHanDangNhap.test.js` · US-CH-01 AC4 · quá 100 lần đăng nhập / 15 phút từ một máy → 429, câu có dấu | ✅ Đạt |
| AC5 | Error | **Given** người dùng đang trong phiên làm việc, token hết hạn hoặc tài khoản vừa bị khoá; **When** thao tác bất kỳ gọi tới máy chủ | máy chủ trả 401, giao diện **tự đăng xuất** và đưa về trang đăng nhập (không để trang trắng). | `mod1.xacThuc.test.js` · US-CH-01 AC5 · token hết hạn / sai chữ ký / không có token → 401<br>`mod1.xacThuc.test.js` · US-CH-01 AC5 · đang làm việc thì bị khoá → request kế tiếp bị 401 dù token còn hạn | ✅ Đạt |

#### US-CH-02 · Đổi mật khẩu và cập nhật họ tên

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** đã đăng nhập; **When** nhập đúng mật khẩu cũ và mật khẩu mới ≥ 6 ký tự | báo *"Đổi mật khẩu thành công"*, mật khẩu mới được **băm bcrypt** trước khi lưu. | `mod1.xacThuc.test.js` · US-CH-02 AC1 · đúng mật khẩu cũ → đổi được, lưu dạng băm bcrypt, mật khẩu cũ hết dùng được | ✅ Đạt |
| AC2 | Error | **Given** đã đăng nhập; **When** mật khẩu cũ sai | báo *"Mật khẩu cũ không đúng"*, không đổi. | `mod1.xacThuc.test.js` · US-CH-02 AC2 · sai mật khẩu cũ → 400, không đổi | ✅ Đạt |
| AC3 | Error | **Given** đã đăng nhập; **When** mật khẩu mới < 6 ký tự, hoặc để trống ô nào | báo *"Mật khẩu mới phải có ít nhất 6 ký tự"* / *"Vui lòng nhập mật khẩu cũ và mật khẩu mới"*. | `mod1.xacThuc.test.js` · US-CH-02 AC3 · mật khẩu mới < 6 ký tự hoặc để trống ô → 400 với câu tương ứng | ✅ Đạt |

#### US-CH-03 · Tra cứu tồn kho, thẻ kho và báo cáo nhập – xuất – tồn

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** mã *VT-001* có 4 giao dịch trong tháng; **When** mở thẻ kho của *VT-001* | hiện đủ 4 dòng theo thời gian, mỗi dòng có tồn trước, số giao dịch, tồn sau, phiếu tham chiếu, người thực hiện — **tồn sau dòng trước = tồn trước dòng sau**. | `mod6.baoCao.test.js` · US-CH-03 AC1 · thẻ kho 4 giao dịch: đủ dòng, mới ghi sổ trước, đủ thông tin, tồn sau dòng trước = tồn trước dòng sau | ✅ Đạt |
| AC2 | Happy | **Given** kỳ 01/09 – 30/09; **When** xem báo cáo NXT | mỗi mã có tồn đầu + nhập − xuất = tồn cuối; **hàng ở khu cách ly không bị tính vào** tồn đầu / cuối kỳ. | `mod6.baoCao.test.js` · US-CH-03 AC2 · kỳ 01/09 – 30/09: đầu 100 + nhập 50 − xuất 30 = cuối 120; hàng cách ly KHÔNG tính vào tồn | ✅ Đạt |
| AC3 | Happy | **Given** mã có hàng cách ly; **When** xem tồn kho | hiện tách **tồn thường** (xuất được) và **tồn cách ly** (không xuất được). | `mod6.baoCao.test.js` · US-CH-03 AC3 · tồn kho hiện tại tách tồn thường (xuất được) và tồn cách ly (không xuất được) | ✅ Đạt |
| AC4 | Error 🔧 | **Given** màn hình báo cáo; **When** chọn *từ ngày* sau *đến ngày*, hoặc ngày sai định dạng | báo *"Khoảng thời gian không hợp lệ"*, không chạy truy vấn. | `mod6.baoCao.test.js` · US-CH-03 AC4 🔧 · từ ngày sau đến ngày / ngày sai định dạng → "Khoảng thời gian không hợp lệ" | ✅ Đạt |

### Quản trị hệ thống (ADMIN)

#### US-AD-01 · Tạo tài khoản và gán vai trò

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** email *qc2@giathai.vn* chưa có trong hệ thống; **When** Quản trị nhập họ tên, email, mật khẩu ban đầu ≥ 6 ký tự, chọn vai trò *QA/QC*, bấm **Tạo** | tài khoản được tạo trạng thái *Hoạt động*, mật khẩu lưu dạng băm, danh sách tài khoản **không bao giờ** trả về mật khẩu. | `mod1.xacThuc.test.js` · US-AD-01 AC1 · tạo tài khoản → Hoạt động, mã NV theo Id, mật khẩu băm, danh sách không bao giờ có mật khẩu | ✅ Đạt |
| AC2 | Error | **Given** email đã có người dùng; **When** tạo tài khoản trùng email | báo *"Email đã tồn tại"*. | `mod1.xacThuc.test.js` · US-AD-01 AC2 · trùng email (kể cả khác chữ hoa) → 400 "Email đã tồn tại" | ✅ Đạt |
| AC3 | Error | **Given** form tạo tài khoản; **When** email sai định dạng, họ tên trống hoặc mật khẩu < 6 ký tự | báo lỗi dữ liệu, không tạo. | `mod1.xacThuc.test.js` · US-AD-01 AC3 · email sai / họ tên trống / mật khẩu < 6 ký tự / vai trò lạ → 400, không tạo | ✅ Đạt |
| AC4 | Error | **Given** người đăng nhập là *Thủ kho*; **When** gọi chức năng tạo tài khoản | 403 *"Chỉ Admin mới có quyền thực hiện hành động này"*. | `mod1.xacThuc.test.js` · US-AD-01 AC4 · Thủ kho gọi tạo tài khoản → 403 "Chỉ Admin…" | ✅ Đạt |
| AC5 | Happy | **Given** tổ *Composite* đang dùng; **When** Quản trị tạo tài khoản vai trò *Tổ trưởng* và chọn tổ *Composite* | tài khoản gắn với tổ đó, đăng nhập thấy tên tổ trên đầu trang và chỉ có menu *Tiến độ tổ*, *Phiếu đề nghị*; tổ đang có tổ trưởng thì không xoá được (*"… đang được sử dụng (1 tài khoản tổ trưởng) …"*). | `mod1.xacThuc.test.js` · US-AD-01 AC5 · tạo tài khoản Tổ trưởng gắn Tổ Composite → đăng nhập trả kèm tổ; tổ có tổ trưởng không xoá được | ✅ Đạt |
| AC6 | Error | **Given** form tài khoản; **When** chọn vai trò *Tổ trưởng* mà không chọn tổ (tạo mới hoặc đổi vai trò) | báo *"Tài khoản tổ trưởng phải chọn tổ sản xuất"*, không lưu. Vai trò khác gửi kèm tổ → không gắn; đổi tổ trưởng sang vai trò khác → tự bỏ gắn tổ. | `mod1.xacThuc.test.js` · US-AD-01 AC6 · Tổ trưởng không chọn tổ → 400; vai trò khác gửi kèm tổ → không gắn; đổi khỏi Tổ trưởng → tự bỏ tổ | ✅ Đạt |

#### US-AD-02 · Khoá / mở khoá tài khoản

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** tài khoản *A* đang *Hoạt động*; **When** Quản trị bấm **Khoá** | báo *"Đã Khóa tài khoản thành công"*; từ request kế tiếp, mọi thao tác của *A* đều bị từ chối 401 (kể cả token cũ chưa hết hạn), các phiếu *A* đã lập vẫn giữ nguyên tên người lập. | `mod1.xacThuc.test.js` · US-AD-02 AC1 · khoá → thông báo đúng; chứng từ người đó đã lập vẫn giữ tên người lập | ✅ Đạt |
| AC2 | Happy | **Given** *A* đang bị khoá; **When** bấm **Mở khoá** | *A* đăng nhập lại được bình thường. | `mod1.xacThuc.test.js` · US-AD-02 AC2 · mở khoá → đăng nhập lại bình thường | ✅ Đạt |
| AC3 | Error | **Given** Quản trị đang đăng nhập; **When** tự khoá tài khoản của chính mình | từ chối: *"Bạn không thể tự khóa tài khoản của chính mình"* (tránh khoá mất quản trị viên cuối cùng). | `mod1.xacThuc.test.js` · US-AD-02 AC3 · Quản trị tự khoá chính mình → 400 | ✅ Đạt |

#### US-AD-03 · Duyệt / từ chối kế hoạch sản xuất

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** kế hoạch `KHSX-012` *Chờ duyệt*; **When** Quản trị bấm **Duyệt** | trạng thái *Đã duyệt*, ghi người duyệt + ngày duyệt; vật tư của kế hoạch tiếp tục bị giữ chỗ khi các kế hoạch sau bóc tách. | `mod3.keHoach.test.js` · US-AD-03 AC1 · Quản trị duyệt kế hoạch Chờ duyệt → Đã duyệt, ghi người + ngày duyệt, vật tư vẫn bị giữ chỗ | ✅ Đạt |
| AC2 | Happy | **Given** kế hoạch *Chờ duyệt*; **When** Quản trị bấm **Huỷ** | trạng thái *Đã huỷ* và vật tư **thôi bị giữ chỗ** ngay (kế hoạch khác bóc tách lại sẽ thấy tồn khả dụng tăng). | `mod3.keHoach.test.js` · US-AD-03 AC2 · Quản trị huỷ kế hoạch Chờ duyệt → Đã huỷ, vật tư thôi bị giữ chỗ ngay | ✅ Đạt |
| AC3 | Error | **Given** người đăng nhập là *Quản đốc*; **When** gọi chức năng duyệt (kể cả gọi thẳng API) | 403. | `mod3.keHoach.test.js` · US-AD-03 AC3 · Quản đốc / Thủ kho gọi chức năng duyệt (kể cả gọi thẳng API) → 403, trạng thái giữ nguyên | ✅ Đạt |
| AC4 | Error 🔧 | **Given** kế hoạch đã *Hoàn thành* hoặc *Đã huỷ*; **When** Quản trị đổi sang *Đã duyệt* | từ chối: *"Không chuyển được từ trạng thái Hoàn thành sang Đã duyệt"* — chỉ cho đi theo sơ đồ trạng thái. | `mod3.keHoach.test.js` · US-AD-03 AC4 🔧 · Hoàn thành / Đã huỷ → Đã duyệt bị từ chối; không đặt Hoàn thành bằng tay | ✅ Đạt |

#### US-AD-04 · Quản lý hàng hoá và nhập giá vốn định mức

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** mã *VT-999* chưa có; **When** Quản trị nhập mã, tên, loại (Vật tư / Bán thành phẩm / Thành phẩm), ĐVT (Cái / Bộ / Met / Khác…), bấm **Lưu** | hàng hoá được tạo. | `mod2.hangHoa.test.js` · US-AD-04 AC1 · tạo hàng hoá mới → 201, đủ trường, mặc định không quy đổi<br>`mod2.hangHoa.test.js` · US-AD-04 AC1 · quy đổi cố định: đủ đơn vị mua + hệ số thì lưu; thiếu hệ số → 400 | ✅ Đạt |
| AC2 | Happy | **Given** file CSV 480 dòng `maHangHoa, giaVon`, trong đó 3 mã không tồn tại; **When** chọn **Import giá vốn** | báo *"Đã cập nhật 477 mã hàng."* và liệt kê 3 mã không tìm thấy. | `mod2.hangHoa.test.js` · US-AD-04 AC2 · file có mã không tồn tại → cập nhật các mã có, liệt kê mã không tìm thấy | ✅ Đạt |
| AC3 | Error | **Given** mã *VT-001* đã có; **When** tạo hàng hoá mới mã *VT-001* | báo *"Mã hàng hoá đã tồn tại"*. | `mod2.hangHoa.test.js` · US-AD-04 AC3 · trùng mã (kể cả khác chữ hoa) → 400 "Mã hàng hoá đã tồn tại"<br>`mod2.hangHoa.test.js` · US-AD-04 AC3 · thiếu tên / loại lạ / số âm → 400 kèm lý do từng ô | ✅ Đạt |
| AC4 | Error | **Given** *VT-001* đang nằm trong một BOM, hoặc đang còn tồn kho; **When** bấm **Xoá** | từ chối: *"Không thể xóa: hàng hoá đang được dùng trong BOM"* / *"Không thể xóa: hàng hoá đang có tồn kho. Hãy xuất hết tồn kho trước."* | `mod2.hangHoa.test.js` · US-AD-04 AC4 · đang nằm trong BOM → không xoá được<br>`mod2.hangHoa.test.js` · US-AD-04 AC4 · còn tồn kho → không xoá được; tồn về 0 (chưa có chứng từ) → xoá được<br>`mod2.hangHoa.test.js` · US-AD-04 AC4 · đã có chứng từ (dòng phiếu kho) → CSDL chặn, báo không xoá được 🔧 | ✅ Đạt |
| AC5 | Error 🔧 | **Given** file CSV có dòng giá âm hoặc chữ (*"abc"*); **When** import | các dòng đó được **liệt kê là lỗi** kèm số dòng — không âm thầm bỏ qua; file có dấu phẩy trong ngoặc kép vẫn đọc đúng cột. | `mod2.hangHoa.test.js` · US-AD-04 AC5 · dòng giá âm / chữ / "15.000" / thiếu mã / mã lặp → liệt kê lỗi kèm số dòng, dòng đúng vẫn ghi<br>`mod2.hangHoa.test.js` · US-AD-04 AC5 · gọi thẳng API (bỏ qua giao diện) với dữ liệu sai → máy chủ vẫn tự kiểm<br>`mod2.hangHoa.test.js` · ô có dấu phẩy / ngoặc kép kép / xuống dòng trong ngoặc kép → đúng cột, đúng số dòng<br>`mod2.hangHoa.test.js` · bỏ BOM đầu file, bỏ dòng trống, tự nhận dấu phân cách ";" của Excel tiếng Việt<br>`mod2.hangHoa.test.js` · thiếu cột bắt buộc → báo lỗi cả file | ✅ Đạt |

#### US-AD-05 · Cấu hình danh mục kho, tổ sản xuất và thông tin công ty

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** chưa có kho *KHO-TP*; **When** Quản trị thêm kho *KHO-TP – Kho Thành Phẩm* | kho này xuất hiện ngay trong ô chọn *Kho xuất / Kho nhập* của phiếu đề nghị. | `mod2.danhMuc.test.js` · US-AD-05 AC1 · thêm kho → mã tự viết HOA, đang dùng, xuất hiện ngay trong danh sách cho ô chọn của phiếu | ✅ Đạt |
| AC2 | Happy | **Given** công ty đổi địa chỉ; **When** Quản trị sửa thông tin công ty và lưu | mọi phiếu in sau đó dùng địa chỉ mới ở phần đầu phiếu. | `mod2.danhMuc.test.js` · US-AD-05 AC2 · sửa địa chỉ → mọi vai trò đọc được ngay (đầu phiếu in), ghi người sửa | ✅ Đạt |
| AC3 | Error | **Given** mã kho / mã tổ đã có; **When** tạo trùng | báo *"Mã kho đã tồn tại"* / *"Mã tổ đã tồn tại"*. | `mod2.danhMuc.test.js` · US-AD-05 AC3 · trùng mã kho / mã tổ / mã đối tác → câu báo đúng loại | ✅ Đạt |
| AC4 | Error 🔧 | **Given** kho *KHO-TP* đã có phiếu dùng tới; **When** Quản trị bấm **Xoá** | từ chối và gợi ý **ngừng sử dụng** thay vì xoá (giữ lịch sử phiếu cũ). | `mod2.danhMuc.test.js` · US-AD-05 AC4 · kho đã có phiếu dùng tới → không xoá, gợi ý Ngừng sử dụng; ngừng rồi thì phiếu mới không chọn được (S4)<br>`mod2.danhMuc.test.js` · US-AD-05 AC4 · tổ đang gắn với mặt hàng, đối tác đang có phiếu nhập → không xoá được, nêu rõ dùng ở đâu<br>`mod2.danhMuc.test.js` · US-AD-05 AC4 · chưa ai dùng → xoá được (kho, tổ, đối tác) | ✅ Đạt |

#### US-AD-06 · Huỷ phiếu kho lập sai bằng phiếu đảo

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** *VT-001* tồn 100 cái, giá 10.000 đ; Thủ kho nhập mua thêm 50 cái nhưng gõ sai giá 13.000 đ (tồn 150, bình quân 11.000 đ); **When** Quản trị bấm **Huỷ phiếu**, ghi lý do *Nhập sai đơn giá* | hệ thống sinh phiếu *Xuất đảo* `PX-xxxx` 50 cái × **13.000 đ** (đúng giá đã nhập) trong một transaction; tồn về **100**, giá trị **1.000.000 đ**, bình quân **10.000 đ** — y như chưa có phiếu sai; danh sách hiện nhãn *Đã huỷ → PX-xxxx* ở phiếu gốc. | `mod5.huyPhieuKho.test.js` · US-AD-06 AC1 · huỷ phiếu nhập mua sai giá → phiếu xuất đảo đúng 50 × 13.000; tồn, giá trị, giá bình quân về như trước khi nhập | ✅ Đạt |
| AC2 | Happy | **Given** phiếu xuất 30 cái theo giá vốn 10.000 đ lập nhầm mã; **When** Quản trị huỷ phiếu đó | hệ thống sinh phiếu *Nhập đảo* `PN-xxxx` 30 cái × **10.000 đ** (đúng giá vốn lúc xuất) — giá trị quay về kho đúng 300.000 đ, phiếu nhập lập sau phiếu xuất không cản việc huỷ. | `mod5.huyPhieuKho.test.js` · US-AD-06 AC2 · huỷ phiếu xuất → phiếu nhập đảo đúng đơn giá vốn lúc xuất; giá trị quay về đúng 30 × 10.000 | ✅ Đạt |
| AC3 | Error | **Given** phiếu đã huỷ bằng `PX-0012`; **When** huỷ lần nữa | báo *"Phiếu PN-0005 đã được huỷ bằng phiếu PX-0012"*, không sinh thêm phiếu (CSDL chặn lần nữa bằng chỉ mục duy nhất). | `mod5.huyPhieuKho.test.js` · US-AD-06 AC3 · huỷ lại phiếu đã huỷ → đúng câu, không sinh thêm phiếu | ✅ Đạt |
| AC4 | Error | **Given** sau phiếu nhập `PN-0005` đã có phiếu xuất `PX-0013` của cùng mặt hàng; **When** huỷ `PN-0005` | báo *"[VT-001] …: đã có phiếu xuất PX-0013 sau phiếu PN-0005 — giá vốn của lần xuất đó đã tính cả phiếu này, huỷ sẽ làm sai giá vốn. Hãy lập phiếu điều chỉnh"*, kho không đổi. | `mod5.huyPhieuKho.test.js` · US-AD-06 AC4 · phiếu nhập đã có phiếu xuất sau nó → đúng câu, kho không đổi | ✅ Đạt |
| AC5 | Error | **Given** màn hình huỷ phiếu; **When** để trống lý do | báo *"Phải ghi lý do huỷ phiếu"*. | `mod5.huyPhieuKho.test.js` · US-AD-06 AC5 · thiếu lý do → đúng câu | ✅ Đạt |
| AC6 | Error | **Given** phiếu kho do hoàn tất phiếu đề nghị `PDNX-0015` sinh ra; **When** huỷ phiếu đó | báo *"Phiếu PX-0014 sinh từ phiếu đề nghị PDNX-0015 — không huỷ ở đây; hãy lập phiếu đề nghị trả lại / nhập lại"* (giữ đúng hạn mức trả lại của phiếu đề nghị). | `mod5.huyPhieuKho.test.js` · US-AD-06 AC6 · phiếu kho sinh từ phiếu đề nghị → đúng câu (sửa ở phiếu đề nghị nguồn) | ✅ Đạt |

#### US-AD-07 · Nạp danh mục hàng hoá từ file Excel

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** file mẫu `.xlsx` có 4 dòng mã chưa tồn tại, cột *Loại* ghi tiếng Việt (*Thành phẩm*, *BTP*, *vật tư*), cột *Tổ sản xuất* ghi mã hoặc tên tổ; **When** Quản trị chọn file và bấm **Nạp** | hệ thống thêm đủ 4 mã, đổi *Loại* về đúng mã loại, gắn đúng tổ, báo *"Đã thêm 4 mã mới, cập nhật 0 mã."*. | `mod7.importKiemKe.test.js` · US-AD-07 AC1 · file hợp lệ → thêm mã mới, nhận tên loại tiếng Việt và tổ theo mã hoặc tên | ✅ Đạt |
| AC2 | Happy | **Given** mã *VT-001* đã có, tồn tối thiểu 20; **When** nạp file có dòng `vt-001` (viết thường) chỉ điền tên mới và giá vốn 32.500 | cập nhật tên + giá vốn của *VT-001*, **ô để trống giữ giá trị cũ** (ĐVT, tồn tối thiểu), không sinh mã trùng. | `mod7.importKiemKe.test.js` · US-AD-07 AC2 · mã đã có → cập nhật; ô để trống giữ giá trị cũ; mã không phân biệt hoa thường | ✅ Đạt |
| AC3 | Error | **Given** file 6 dòng, trong đó 5 dòng sai (thiếu tên, loại không hợp lệ, mã lặp lại, giá vốn ghi `15.000`, tổ không có); **When** nạp | báo *"File có 5 dòng lỗi — chưa ghi dòng nào. Hãy sửa file rồi nạp lại."* kèm bảng **số dòng – mã – lý do**; dòng đúng duy nhất **cũng không được ghi**. | `mod7.importKiemKe.test.js` · US-AD-07 AC3 · có dòng lỗi → 400, liệt kê từng dòng, KHÔNG ghi dòng nào (kể cả dòng đúng) | ✅ Đạt |
| AC4 | Error | **Given** file chỉ có dòng tiêu đề; **When** nạp | báo *"File không có dòng dữ liệu nào"*. Thủ kho gọi thẳng API → **403**. | `mod7.importKiemKe.test.js` · US-AD-07 AC4 · file rỗng → 400; không phải Quản trị → 403 | ✅ Đạt |

### Quản đốc (QUAN_DOC)

#### US-QD-01 · Khai báo định mức vật tư (BOM) đa cấp

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** thành phẩm *Lưng ghế A* chưa có BOM; **When** Quản đốc chọn *Lưng ghế A*, thêm 2 dòng vật tư (số lượng > 0, hao hụt 0–100 %) rồi bấm **Lưu** | hệ thống tạo BOM trạng thái *Đang sử dụng* và báo lưu thành công. | `mod3.bom.test.js` · US-QD-01 AC1 · sản phẩm chưa có BOM, lưu 2 dòng → tạo BOM Đang sử dụng (201) | ✅ Đạt |
| AC2 | Happy | **Given** *Lưng ghế A* đã có BOM; **When** Quản đốc sửa danh sách vật tư và bấm **Lưu** | BOM cũ được **thay thế** (mỗi sản phẩm chỉ có một BOM đang dùng), không sinh BOM thứ hai. | `mod3.bom.test.js` · US-QD-01 AC2 · lưu lại → THAY THẾ BOM cũ (200, cùng id), không sinh BOM thứ hai | ✅ Đạt |
| AC3 | Error | **Given** Quản đốc ở màn hình BOM; **When** chọn một mặt hàng loại *Vật tư* làm sản phẩm | hệ thống từ chối với thông báo *"Sản phẩm không hợp lệ (phải là Thành phẩm hoặc Bán thành phẩm)"*, không lưu gì. | `mod3.bom.test.js` · US-QD-01 AC3 · chọn Vật tư (hoặc mã không tồn tại) làm sản phẩm → 400 đúng câu, không lưu | ✅ Đạt |
| AC4 | Error | **Given** đang nhập dòng vật tư; **When** nhập số lượng ≤ 0, hoặc hao hụt < 0 / > 100, hoặc không có dòng nào | hệ thống báo lỗi dữ liệu và không lưu. | `mod3.bom.test.js` · US-QD-01 AC4 · số lượng ≤ 0, hao hụt < 0 / > 100, không có dòng → 400 lỗi dữ liệu | ✅ Đạt |
| AC5 | Error 🔧 | **Given** *Bán thành phẩm B* là thành phần của *Lưng ghế A*; **When** Quản đốc khai báo BOM của *B* có chứa *A* (hoặc chứa chính *B*) | hệ thống từ chối và chỉ rõ đường vòng, bắt đầu từ sản phẩm đang lưu: *"Định mức tạo vòng lặp: B → A → B"*. | `mod3.bom.test.js` · US-QD-01 AC5 🔧 · A chứa B, khai BOM của B chứa A (hoặc chứa chính B) → từ chối, chỉ rõ đường vòng | ✅ Đạt |

#### US-QD-02 · Bóc tách nhu cầu vật tư theo tồn khả dụng

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** vật tư *Vải simili* tồn kho 100 m, và một kế hoạch khác đang chờ duyệt / đã duyệt đã giữ chỗ 60 m; **When** Quản đốc chọn thành phẩm cần tổng 70 m vải và bấm **Bóc tách** | dòng *Vải simili* hiển thị: cần **70** · tồn **100** · đã cam kết **60** · khả dụng **40** · cần mua **30**. | `mod3.keHoach.test.js` · US-QD-02 AC1 · tồn 100, kế hoạch khác giữ 60, cần 70 → cần 70 · tồn 100 · cam kết 60 · khả dụng 40 · mua 30 | ✅ Đạt |
| AC2 | Happy | **Given** BOM có 2 cấp (thành phẩm → bán thành phẩm → NVL); **When** chọn chế độ *Chỉ cấp 1* | bảng chỉ dừng ở bán thành phẩm. **When** chọn *Nổ hết*; | `mod3.keHoach.test.js` · US-QD-02 AC2 · chỉ cấp 1 dừng ở bán thành phẩm; nổ hết đi tới NVL gốc, vật tư dùng chung cộng dồn một dòng | ✅ Đạt |
| AC3 | Happy | **Given** 3 thành phẩm khác nhau, mỗi cái cần 0,4 m vải và 0,4 cái nẹp; **When** bóc tách | vải = **1,2 m** (ĐVT đo lường giữ số lẻ), nẹp = **2 cái** (ĐVT đếm làm tròn **lên một lần ở cuối**, không phải 3). | `mod3.keHoach.test.js` · US-QD-02 AC3 · 3 thành phẩm × (0,4 m vải + 0,4 cái nẹp) → vải 1,2 m, nẹp 2 cái (làm tròn một lần ở cuối) | ✅ Đạt |
| AC4 | Happy | **Given** kết quả có cả dòng đủ và dòng thiếu; **When** bảng hiển thị | các dòng **thiếu nhiều nhất xếp lên đầu**. | `mod3.keHoach.test.js` · US-QD-02 AC4 · có cả dòng đủ và dòng thiếu → thiếu nhiều nhất xếp đầu | ✅ Đạt |
| AC5 | Error | **Given** Quản đốc chưa chọn thành phẩm nào; **When** bấm **Bóc tách** | hệ thống báo *"Vui lòng chọn ít nhất một thành phẩm để sản xuất"*. Số lượng không phải số nguyên dương → báo lỗi dữ liệu. | `mod3.keHoach.test.js` · US-QD-02 AC5 · chưa chọn thành phẩm → đúng câu; số lượng không nguyên dương / chọn vật tư → 400 | ✅ Đạt |
| AC6 | Error | **Given** dữ liệu BOM cũ lỡ có vòng lặp (A → B → A); **When** bóc tách | hệ thống **dừng nhánh lặp**, vẫn trả kết quả các nhánh còn lại, ghi cảnh báo vào log — không treo máy chủ. | `mod3.keHoach.test.js` · US-QD-02 AC6 · BOM cũ lỡ có vòng lặp → dừng nhánh lặp, vẫn trả các nhánh khác, kèm cảnh báo | ✅ Đạt |

#### US-QD-03 · Lưu và gửi duyệt kế hoạch sản xuất

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** đã bóc tách xong; **When** Quản đốc chọn tổ sản xuất và bấm **Gửi duyệt** | hệ thống cấp mã tự động `KHSX-xxx`, trạng thái *Chờ duyệt*, và **tự bóc tách lại cả hai cấp** ở máy chủ để làm số giữ chỗ (không dùng bảng do trình duyệt gửi lên). | `mod3.keHoach.test.js` · US-QD-03 AC1 · gửi duyệt → mã KHSX-xxx, Chờ duyệt, máy chủ tự bóc tách CẢ HAI cấp (bỏ bảng trình duyệt gửi) | ✅ Đạt |
| AC2 | Happy | **Given** kế hoạch đang *Đang lập* hoặc *Chờ duyệt*; **When** Quản đốc sửa số lượng rồi lưu | nhu cầu vật tư được tính lại theo số mới. | `mod3.keHoach.test.js` · US-QD-03 AC2 · sửa số lượng khi Đang lập / Chờ duyệt → nhu cầu tính lại theo số mới | ✅ Đạt |
| AC3 | Error | **Given** đã bóc tách; **When** bấm lưu mà chưa chọn tổ sản xuất | báo *"Vui lòng chọn tổ sản xuất"*, không lưu. | `mod3.keHoach.test.js` · US-QD-03 AC3 · chưa chọn tổ sản xuất → đúng câu, không lưu | ✅ Đạt |
| AC4 | Error | **Given** kế hoạch đã *Đã duyệt* hoặc *Hoàn thành*; **When** Quản đốc sửa hoặc xoá | từ chối: *"Không thể sửa kế hoạch đã duyệt hoặc hoàn thành"* / *"Không thể xóa kế hoạch đã duyệt hoặc hoàn thành"*. | `mod3.keHoach.test.js` · US-QD-03 AC4 · kế hoạch Đã duyệt / Hoàn thành → không sửa, không xoá được | ✅ Đạt |
| AC5 | Error 🔧 | **Given** Quản đốc đăng nhập; **When** gửi kế hoạch với trạng thái *Đã duyệt* (qua lưu mới hoặc sửa — kể cả gọi thẳng API, bỏ qua giao diện) | hệ thống từ chối **403**: chỉ Quản trị được duyệt. | `mod3.keHoach.test.js` · US-QD-03 AC5 🔧 · Quản đốc tự đặt Đã duyệt (lập mới hoặc sửa, gọi thẳng API) → 403 | ✅ Đạt |
| AC6 | Error 🔧 | **Given** đã từng xoá một kế hoạch; **When** lập kế hoạch mới | mã mới **không trùng** mã đã cấp, lưu thành công. | `mod3.keHoach.test.js` · US-QD-03 AC6 🔧 · xoá kế hoạch rồi lập mới → mã mới không trùng mã đã cấp | ✅ Đạt |

#### US-QD-04 · Phát lệnh và sửa lệnh sản xuất

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** kế hoạch `KHSX-012` đã được duyệt; **When** Quản đốc chọn kế hoạch, tổ sản xuất, ngày yêu cầu và bấm **Phát lệnh** | hệ thống tạo lệnh `LS-xxxx` trạng thái *Chưa thực hiện*, sản phẩm và số lượng lấy theo kế hoạch, ghi người phát lệnh. | `mod4.lenhSanXuat.test.js` · US-QD-04 AC1 · từ kế hoạch đã duyệt → LS-xxxx Chưa thực hiện, sản phẩm + số lượng LẤY THEO KẾ HOẠCH, ghi người phát lệnh | ✅ Đạt |
| AC2 | Happy | **Given** đơn gấp không qua kế hoạch; **When** Quản đốc tự nhập sản phẩm + số lượng và phát lệnh | lệnh được tạo, không gắn kế hoạch. | `mod4.lenhSanXuat.test.js` · US-QD-04 AC2 · đơn gấp không qua kế hoạch → tạo được, không gắn kế hoạch; một sản phẩm nhập 2 dòng thì cộng dồn | ✅ Đạt |
| AC3 | Error | **Given** màn hình phát lệnh; **When** bấm **Phát lệnh** mà chưa có sản phẩm nào | báo *"Cần có ít nhất một sản phẩm"*. | `mod4.lenhSanXuat.test.js` · US-QD-04 AC3 · chưa có sản phẩm nào → đúng câu; số lượng yêu cầu không nguyên dương → 400 | ✅ Đạt |
| AC4 | Error 🔧 | **Given** kế hoạch còn *Đang lập* / *Chờ duyệt*; **When** Quản đốc phát lệnh từ kế hoạch đó | từ chối: *"Chỉ phát lệnh từ kế hoạch đã duyệt"*. | `mod4.lenhSanXuat.test.js` · US-QD-04 AC4 🔧 · kế hoạch còn Đang lập / Chờ duyệt → "Chỉ phát lệnh từ kế hoạch đã duyệt"; kế hoạch không có → 404 | ✅ Đạt |
| AC5 | Happy | **Given** lệnh `LS-0021` phát từ kế hoạch, *Chưa thực hiện*; **When** Quản đốc bấm **Sửa**, đổi ngày yêu cầu, tổ, ghi chú và lưu | lệnh được cập nhật; sản phẩm và số lượng **giữ đúng theo kế hoạch** (gửi danh sách sản phẩm khác bị từ chối). | `mod4.suaLenh.test.js` · US-QD-04 AC5 · lệnh từ kế hoạch: sửa ngày yêu cầu, ghi chú, tổ → lưu; sản phẩm và số lượng giữ đúng kế hoạch | ✅ Đạt |
| AC6 | Happy | **Given** lệnh độc lập (đơn gấp) *Chưa thực hiện*, chưa có phiếu QC; **When** đổi sản phẩm / số lượng | dòng sản phẩm được thay toàn bộ, số đã làm = 0. | `mod4.suaLenh.test.js` · US-QD-04 AC6 · lệnh độc lập: đổi sản phẩm và số lượng → thay toàn bộ dòng, số đã làm = 0 | ✅ Đạt |
| AC7 | Error | **Given** lệnh đã báo tiến độ (*Đang thực hiện*); **When** sửa lệnh | báo *"Lệnh LS-0021 đã bắt đầu thực hiện — chỉ sửa được lệnh chưa thực hiện"*, lệnh không đổi. | `mod4.suaLenh.test.js` · US-QD-04 AC7 · lệnh đã báo tiến độ (Đang thực hiện) → đúng câu, lệnh không đổi | ✅ Đạt |

#### US-QD-05 · Cập nhật tiến độ sản xuất

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** lệnh yêu cầu 30 cái, trạng thái *Chưa thực hiện*; **When** Quản đốc nhập đã làm 12 | lệnh chuyển *Đang thực hiện*. | `mod4.lenhSanXuat.test.js` · US-QD-05 AC1 · lệnh 30, Chưa thực hiện, nhập đã làm 12 → Đang thực hiện | ✅ Đạt |
| AC2 | Happy | **Given** lệnh đang thực hiện; **When** nhập đã làm đủ 30 | lệnh chuyển **Chờ QC** — **không** tự hoàn thành; lệnh chỉ hoàn thành khi QC kết luận đủ (đạt + huỷ ≥ đã làm). | `mod4.lenhSanXuat.test.js` · US-QD-05 AC2 · nhập đủ 30 → Chờ QC, KHÔNG tự hoàn thành | ✅ Đạt |
| AC3 | Error | **Given** lệnh *Chờ QC*, QC mới kết luận 20/30; **When** Quản đốc tự bấm **Hoàn thành** | từ chối: *"Chưa thể hoàn thành: còn hàng chưa có kết luận QC. Hãy nhập phiếu kiểm định đầu ra cho lệnh này."* | `mod4.lenhSanXuat.test.js` · US-QD-05 AC3 · QC mới kết luận 20/30, Quản đốc bấm Hoàn thành → từ chối đúng câu | ✅ Đạt |
| AC4 | Error | **Given** lệnh đã *Hoàn thành* hoặc *Đã huỷ*; **When** cập nhật tiến độ | báo *"Không thể cập nhật lệnh đã hoàn thành hoặc bị hủy"*. | `mod4.lenhSanXuat.test.js` · US-QD-05 AC4 · lệnh Hoàn thành / Đã huỷ → cập nhật tiến độ bị từ chối | ✅ Đạt |
| AC5 | Error 🔧 | **Given** lệnh yêu cầu 30; **When** nhập đã làm là số âm hoặc lớn hơn 30 | báo *"Số lượng đã làm phải từ 0 đến số lượng yêu cầu"*, không lưu (bản đang chạy **âm thầm cắt về 30**, người dùng không biết). | `mod4.lenhSanXuat.test.js` · US-QD-05 AC5 🔧 · đã làm âm hoặc > yêu cầu → báo đúng câu, KHÔNG lưu (bản gốc âm thầm cắt về 30) | ✅ Đạt |

#### US-QD-06 · Đề nghị xuất NVL và trả lại NVL lỗi

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** tổ *May 1* cần 50 m vải; **When** Quản đốc lập phiếu *Xuất NVL*, chọn bộ phận, kho xuất, thêm dòng hàng, bấm **Lưu** | phiếu có mã `PDNX-xxxx`, trạng thái *Chờ duyệt*, chưa động tới tồn kho. | `mod5.phieuDeNghi.test.js` · US-QD-06 AC1 · lập phiếu Xuất NVL 50 m → PDNX-xxxx Chờ duyệt, chụp mã / tên / ĐVT, CHƯA động kho | ✅ Đạt |
| AC2 | Happy | **Given** phiếu `PDNX-0012` đã xuất 50 m vải (*Hoàn thành*); **When** lập phiếu *Trả lại SX* chọn phiếu gốc `PDNX-0012`, trả 8 m, ghi lý do *"Vải loang màu"* | phiếu `PDTL-xxxx` *Chờ duyệt* được tạo, nối với phiếu gốc. | `mod5.phieuDeNghi.test.js` · US-QD-06 AC2 · phiếu gốc đã xuất 50 m, trả 8 m "Vải loang màu" → PDTL-xxxx Chờ duyệt, nối với phiếu gốc | ✅ Đạt |
| AC3 | Error | **Given** màn hình lập phiếu; **When** lưu phiếu không có dòng hàng nào | báo *"Danh sách hàng không được để trống"*. | `mod5.phieuDeNghi.test.js` · US-QD-06 AC3 · không có dòng hàng / dòng chưa chọn hàng / số ≤ 0 → 400 lỗi dữ liệu | ✅ Đạt |
| AC4 | Error | **Given** phiếu trả lại; **When** để trống lý do | báo *"Phiếu trả lại phải ghi lý do / mô tả lỗi"*. | `mod5.phieuDeNghi.test.js` · US-QD-06 AC4 · phiếu trả lại để trống lý do (hoặc không chọn phiếu gốc) → đúng câu | ✅ Đạt |
| AC5 | Error | **Given** `PDNX-0012` đã xuất 50 m, đã/đang trả 45 m; **When** lập phiếu trả thêm 8 m | từ chối: *"[VT-001] Vải simili: trả 8 vượt số còn trả được 5 (đã xuất 50, đã/đang trả 45)"*. | `mod5.phieuDeNghi.test.js` · US-QD-06 AC5 · đã xuất 50, đã/đang trả 45 → trả thêm 8 bị chặn đúng câu; mặt hàng không có trong phiếu gốc → 400 | ✅ Đạt |
| AC6 | Error | **Given** phiếu gốc chưa hoàn tất xuất kho; **When** lập phiếu trả lại từ phiếu đó | báo *"Phiếu PDNX-0012 chưa hoàn tất xuất kho — chưa có hàng để trả lại"*. | `mod5.phieuDeNghi.test.js` · US-QD-06 AC6 · phiếu gốc chưa hoàn tất xuất kho → đúng câu | ✅ Đạt |
| AC7 | Happy | **Given** Quản đốc vừa lập nhầm `PDNX-0020`, phiếu còn *Chờ duyệt*; **When** bấm **Xoá** | phiếu và dòng hàng bị xoá hẳn, tồn kho không đổi; mã `PDNX-0020` **không cấp lại** cho phiếu sau. | `mod5.xoaPhieuDeNghi.test.js` · US-QD-06 AC7 · người lập xoá phiếu Chờ duyệt → phiếu và dòng hàng mất hẳn, tồn kho không đổi, mã không cấp lại | ✅ Đạt |
| AC8 | Error | **Given** phiếu đã được duyệt (hoặc đã bị từ chối); **When** xoá | báo *"Phiếu PDNX-0020 không còn chờ duyệt — phiếu đã duyệt / từ chối giữ lại làm chứng từ, không xoá được"*. | `mod5.xoaPhieuDeNghi.test.js` · US-QD-06 AC8 · phiếu đã duyệt (hoặc đã từ chối) → đúng câu, phiếu vẫn còn | ✅ Đạt |
| AC9 | Error | **Given** phiếu do Quản đốc lập; **When** Thủ kho bấm xoá | từ chối *"Chỉ người lập phiếu hoặc Quản trị được xoá phiếu đề nghị"* — Thủ kho bỏ phiếu bằng **Từ chối** (có ghi lý do). | `mod5.xoaPhieuDeNghi.test.js` · US-QD-06 AC9 · Thủ kho xoá phiếu do Quản đốc lập → 403 đúng câu, phiếu vẫn còn | ✅ Đạt |

#### US-QD-07 · Nạp định mức BOM từ file Excel

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** file có 3 dòng: thành phẩm *TP1* gồm phôi *BTP1* × 1 và vải × 1,2 (hao hụt 5 %), phôi *BTP1* gồm keo × 2,5; **When** nạp | tạo 2 định mức, báo *"Đã thêm 2 định mức mới, thay thế 0 định mức."*; bóc tách 10 *TP1* ra đúng **12,6** vải và **25** keo. | `mod7.importKiemKe.test.js` · US-QD-07 AC1 · mỗi dòng một vật tư, gộp theo sản phẩm → tạo BOM nhiều cấp, bóc tách đúng | ✅ Đạt |
| AC2 | Happy | **Given** *BTP1* đã có định mức; **When** nạp file có 2 dòng cùng *BTP1* – keo (1 và 0,5, cùng hao hụt) | định mức cũ bị **thay thế toàn bộ**, hai dòng cùng vật tư **cộng dồn** thành 1,5. | `mod7.importKiemKe.test.js` · US-QD-07 AC2 · sản phẩm đã có BOM → THAY THẾ toàn bộ dòng; hai dòng cùng vật tư cùng hao hụt → cộng dồn | ✅ Đạt |
| AC3 | Error | **Given** file có dòng mã vật tư không tồn tại, dòng sản phẩm là *Vật tư*, dòng số lượng 0, dòng sản phẩm tự chứa chính nó; **When** nạp | báo *"File có 4 dòng lỗi — chưa ghi định mức nào. Hãy sửa file rồi nạp lại."* kèm số dòng và lý do; số dòng định mức trong CSDL không đổi. | `mod7.importKiemKe.test.js` · US-QD-07 AC3 · dòng lỗi (mã không có, sản phẩm là vật tư, số lượng 0, tự chứa) → 400, không ghi định mức nào | ✅ Đạt |
| AC4 | Error | **Given** *TP1* đang chứa *BTP1*; **When** nạp file khai *BTP1* chứa *TP1* | báo dòng đó *"Định mức tạo vòng lặp: …"*, định mức cũ của *BTP1* còn nguyên. | `mod7.importKiemKe.test.js` · US-QD-07 AC4 · file tạo vòng lặp (phôi chứa lại thành phẩm) → 400 "vòng lặp", định mức cũ còn nguyên | ✅ Đạt |
| AC5 | Error | **Given** Thủ kho hoặc QC; **When** gọi API nạp định mức | **403**. | `mod7.importKiemKe.test.js` · US-QD-07 AC5 · Thủ kho / QC không import được BOM → 403 | ✅ Đạt |

### Thủ kho (THU_KHO)

#### US-TK-01 · Nhập mua có đơn giá — tính giá vốn bình quân

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** *VT-001* đang tồn 100 cái, giá vốn bình quân 10.000 đ (giá trị 1.000.000 đ); **When** nhập mua 50 cái giá 13.000 đ | tồn = **150**, giá trị = **1.650.000 đ**, giá vốn bình quân = **11.000 đ**; thẻ kho ghi 1 dòng *Nhập* tồn trước 100 → tồn sau 150, đơn giá vốn 13.000. | `mod5.giaVon.test.js` · US-TK-01 AC1 · tồn 100 × 10.000 + nhập 50 × 13.000 → 150 / 1.650.000 / bình quân 11.000<br>`mod5.phieuNhapXuat.test.js` · US-TK-01 AC1 · tồn 100 × 10.000, nhập 50 × 13.000 → 150 / 1.650.000 / BQ 11.000; thẻ kho 100 → 150 | ✅ Đạt |
| AC2 | Happy | **Given** phiếu có 3 dòng hàng; **When** bấm **Lưu** | cả 3 dòng cùng được ghi trong **một giao dịch** (transaction) — tồn kho, thẻ kho và phiếu khớp nhau; mã phiếu tự sinh. | `mod5.phieuNhapXuat.test.js` · US-TK-01 AC2 · phiếu 3 dòng ghi trong MỘT giao dịch: tồn, thẻ kho, phiếu khớp nhau | ✅ Đạt |
| AC3 | Error | **Given** phiếu nhập mua; **When** một dòng để đơn giá 0 hoặc trống | báo *"Phiếu nhập mua bắt buộc nhập đơn giá lớn hơn 0"*, không ghi dòng nào. | `mod5.phieuNhapXuat.test.js` · US-TK-01 AC3 · một dòng đơn giá 0 → 400, KHÔNG dòng nào được ghi, không sinh phiếu | ✅ Đạt |
| AC4 | Error | **Given** phiếu; **When** số lượng ≤ 0 hoặc danh sách hàng trống | báo *"Số lượng phải lớn hơn 0"* / *"Danh sách hàng hóa không được để trống"*. | `mod5.phieuNhapXuat.test.js` · US-TK-01 AC4 · số lượng ≤ 0 / danh sách trống → 400 đúng câu | ✅ Đạt |

#### US-TK-02 · Xuất kho trực tiếp

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** *VT-001* tồn 150 cái, giá vốn bình quân 11.000 đ; **When** xuất 30 cái | tồn = **120**, giá trị = **1.320.000 đ**, giá vốn bình quân **giữ nguyên 11.000 đ**; thẻ kho ghi dòng *Xuất* thành tiền 330.000 đ. | `mod5.giaVon.test.js` · US-TK-02 AC1 · xuất 30 theo bình quân 11.000 → 120 / 1.320.000, bình quân KHÔNG đổi<br>`mod5.phieuNhapXuat.test.js` · US-TK-02 AC1 · xuất 30 → 120 / 1.320.000, bình quân giữ 11.000; thẻ kho XUAT 330.000; dòng phiếu ghi giá vốn thực | ✅ Đạt |
| AC2 | Happy | **Given** tồn còn 120; **When** xuất hết 120 | tồn = 0 và giá trị tồn = **0 đ tròn** (không đọng số lẻ do làm tròn). | `mod5.giaVon.test.js` · US-TK-02 AC2 · xuất hết → giá trị tồn đúng 0 đ, không đọng số lẻ<br>`mod5.phieuNhapXuat.test.js` · US-TK-02 AC2 · xuất hết 120 → tồn 0 và giá trị 0 đ tròn | ✅ Đạt |
| AC3 | Error | **Given** phiếu xuất 3 dòng, dòng thứ 2 *VT-002* chỉ còn 5 mà cần 8; **When** bấm **Lưu** | báo *"Hàng hoá [VT-002] … không đủ tồn kho (Hiện có: 5, Cần: 8)"* và **huỷ toàn bộ** — dòng 1 cũng không bị trừ. | `mod5.phieuNhapXuat.test.js` · US-TK-02 AC3 · phiếu 3 dòng, dòng 2 thiếu tồn → 400 nêu rõ, HUỶ TOÀN BỘ (dòng 1 không bị trừ) | ✅ Đạt |
| AC4 | Error | **Given** Thủ kho lập phiếu; **When** chọn loại phiếu do hệ thống tự sinh (*Nhập trả lại*, *Giải phóng cách ly*, *Xuất huỷ*, *Xuất trả NCC*) | báo *"Loại phiếu không hợp lệ"* — các loại này chỉ sinh ra từ phiếu đề nghị / phiếu QC. | `mod5.phieuNhapXuat.test.js` · US-TK-02 AC4 · loại phiếu chỉ hệ thống sinh / loại cũ KHAC → 400 "Loại phiếu không hợp lệ" | ✅ Đạt |

#### US-TK-03 · Duyệt / từ chối phiếu đề nghị

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** `PDNX-0015` *Chờ duyệt* đề nghị 50 m vải, kho chỉ cắt được 45 m; **When** Thủ kho ghi thực xuất 45 rồi bấm **Duyệt** | phiếu *Đã duyệt*, ghi người duyệt + ngày duyệt; **tồn kho chưa đổi** (chỉ đổi khi hoàn tất). | `mod5.phieuDeNghi.test.js` · US-TK-03 AC1 · đề nghị 50, ghi thực xuất 45 rồi duyệt → Đã duyệt, người + ngày duyệt; tồn CHƯA đổi | ✅ Đạt |
| AC2 | Happy | **Given** phiếu *Chờ duyệt*; **When** bấm **Từ chối**, ghi lý do | phiếu *Từ chối*, không bao giờ động tới kho, không tính vào hạn mức trả lại / xuất bù. | `mod5.phieuDeNghi.test.js` · US-TK-03 AC2 · từ chối kèm lý do → Từ chối, không động kho, KHÔNG tính vào hạn mức trả lại | ✅ Đạt |
| AC3 | Error | **Given** phiếu đã *Đã duyệt* hoặc *Hoàn thành*; **When** bấm **Duyệt** lần nữa | báo *"Phiếu không ở trạng thái chờ duyệt"*. | `mod5.phieuDeNghi.test.js` · US-TK-03 AC3 · phiếu Đã duyệt / Hoàn thành → duyệt lần nữa bị từ chối đúng câu | ✅ Đạt |
| AC4 | Error | **Given** phiếu đã *Hoàn thành*; **When** bấm **Từ chối** | báo *"Không thể từ chối phiếu đã hoàn thành"*. | `mod5.phieuDeNghi.test.js` · US-TK-03 AC4 · phiếu Hoàn thành → từ chối bị chặn đúng câu | ✅ Đạt |
| AC5 | Error 🔧 | **Given** người đăng nhập là *QA/QC* hoặc *Quản đốc*; **When** gọi chức năng duyệt / từ chối / hoàn tất (kể cả gọi thẳng API) | 403. | `mod5.phieuDeNghi.test.js` · US-TK-03 AC5 🔧 · QA/QC, Quản đốc gọi duyệt / từ chối / hoàn tất (kể cả gọi thẳng API) → 403 | ✅ Đạt |

#### US-TK-04 · Hoàn tất phiếu đề nghị — ghi kho

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** `PDNX-0015` *Đã duyệt*, thực xuất 45 m; **When** bấm **Hoàn tất** | trong **một transaction**: trừ 45 m theo giá vốn bình quân, ghi thẻ kho, tự sinh phiếu kho tham chiếu `PDNX-0015` → phiếu *Hoàn thành*, in được A4 (đầu phiếu lấy từ cấu hình công ty, ≥ 10 dòng, 4 ô ký). | `mod5.phieuDeNghi.test.js` · US-TK-04 AC1 · thực xuất 45 → MỘT transaction: trừ 45 theo bình quân, thẻ kho, phiếu kho tham chiếu PDNX → Hoàn thành | ✅ Đạt |
| AC2 | Happy | **Given** dòng chưa ghi thực xuất (= 0); **When** hoàn tất | dùng **số đề nghị** của dòng đó. | `mod5.phieuDeNghi.test.js` · US-TK-04 AC2 · dòng chưa ghi thực xuất (= 0) → dùng số đề nghị | ✅ Đạt |
| AC3 | Error | **Given** phiếu 3 dòng, dòng 3 thiếu tồn; **When** hoàn tất | báo *"Hàng hoá [VT-003] … không đủ tồn kho (Hiện có: …, Cần: …)"*, **rollback toàn bộ**, phiếu vẫn *Đã duyệt*. | `mod5.phieuDeNghi.test.js` · US-TK-04 AC3 · 3 dòng, dòng 3 thiếu tồn → đúng câu, rollback TOÀN BỘ, phiếu vẫn Đã duyệt | ✅ Đạt |
| AC4 | Error | **Given** phiếu *Chờ duyệt* / đã *Hoàn thành*; **When** hoàn tất | báo *"Chỉ hoàn tất được phiếu đã duyệt"* / *"Phiếu đã hoàn tất"* — bấm hai lần không trừ kho hai lần. | `mod5.phieuDeNghi.test.js` · US-TK-04 AC4 · Chờ duyệt → "Chỉ hoàn tất được phiếu đã duyệt"; đã Hoàn thành → "Phiếu đã hoàn tất", không trừ kho lần hai<br>`mod5.phieuDeNghi.test.js` · US-TK-04 AC4 · bấm Hoàn tất hai lần CÙNG LÚC: lần sau chờ lần trước xong, thấy Hoàn thành → không trừ kho hai lần | ✅ Đạt |
| AC5 | Error 🔧 | **Given** phiếu đã *Đã duyệt*; **When** người lập sửa số lượng | từ chối: *"Chỉ sửa được phiếu đang chờ duyệt"* (bản đang chạy cho sửa cả phiếu đã duyệt → số đã duyệt bị thay mà không ai duyệt lại). | `mod5.phieuDeNghi.test.js` · US-TK-04 AC5 🔧 · phiếu Đã duyệt → sửa bị từ chối; Chờ duyệt thì sửa được, nhưng không đổi được loại / phiếu liên kết | ✅ Đạt |

#### US-TK-05 · Nhận hàng trả lại vào khu cách ly và xuất bù

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** `PDTL-0003` trả 8 m vải từ `PDNX-0012` (xuất lúc giá 11.000 đ) đã duyệt; **When** hoàn tất | **tồn cách ly** +8 m theo **đúng giá lúc xuất gốc** 11.000 đ, tồn thường **không đổi**, giá vốn bình quân của tồn thường **không bị pha**. | `mod5.phieuDeNghi.test.js` · US-TK-05 AC1 · hoàn tất trả lại 8 m → tồn CÁCH LY +8 theo giá lúc xuất gốc 11.000; tồn thường và giá bình quân KHÔNG đổi | ✅ Đạt |
| AC2 | Happy | **Given** `PDTL-0003` đã hoàn tất; **When** lập phiếu xuất bù 8 m gắn `PDTL-0003` | được lập ngay, **không cần chờ QC** kết luận. | `mod5.phieuDeNghi.test.js` · US-TK-05 AC2 · lập phiếu xuất bù gắn phiếu trả lại → được ngay, KHÔNG chờ QC; hoàn tất trừ ô tồn thường | ✅ Đạt |
| AC3 | Happy | **Given** mở theo dõi `PDTL-0003`; **When** xem | thấy đã trả / đã xuất bù / QC đạt – huỷ – trả NCC / còn chờ QC và các phiếu kho sinh ra. | `mod5.phieuDeNghi.test.js` · US-TK-05 AC3 · theo dõi phiếu trả lại: đã trả / đã xuất bù / QC / chờ QC / còn bù + phiếu kho sinh ra; theo dõi phiếu gốc | ✅ Đạt |
| AC4 | Error | **Given** `PDTL-0003` đã trả 8, đã xuất bù 5; **When** lập phiếu xuất bù thêm 4 | từ chối: *"[VT-001] Vải simili: xuất bù 4 vượt số còn bù được 3 (đã trả 8, đã/đang bù 5)"*. | `mod5.phieuDeNghi.test.js` · US-TK-05 AC4 · đã trả 8, đã bù 5 → bù thêm 4 bị chặn đúng câu | ✅ Đạt |
| AC5 | Error | **Given** `PDTL-0003` chưa hoàn tất; **When** lập phiếu xuất bù | báo *"Phiếu PDTL-0003 chưa hoàn tất nhập hàng trả lại — chưa xuất bù được"*. | `mod5.phieuDeNghi.test.js` · US-TK-05 AC5 · phiếu trả lại chưa hoàn tất → xuất bù bị chặn đúng câu | ✅ Đạt |
| AC6 | Error | **Given** hai phiếu trả lại cùng phiếu gốc được duyệt song song, tổng vượt số đã xuất; **When** hoàn tất phiếu thứ hai | hạn mức được **kiểm lại ngay trong transaction** → từ chối phiếu thứ hai. | `mod5.phieuDeNghi.test.js` · US-TK-05 AC6 · hai phiếu trả lại cùng gốc đã duyệt song song, tổng vượt số xuất → phiếu hoàn tất SAU bị từ chối | ✅ Đạt |

#### US-TK-06 · Kiểm kê — điều chỉnh tồn kho

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** *VT-001* chưa có tồn; **When** Thủ kho nhập số thực tế **10**, lý do *Tồn đầu kỳ* | hệ thống sinh phiếu *Nhập khác* `PN-xxxx` 10 đơn vị, thẻ kho ghi **0 → 10** với diễn giải `Kiểm kê: Tồn đầu kỳ`. | `mod7.importKiemKe.test.js` · US-TK-06 AC1 · mã chưa có tồn, nhập số thực tế → sinh phiếu NHẬP KHÁC, có thẻ kho 0 → 10 | ✅ Đạt |
| AC2 | Happy | **Given** tồn *VT-001* = 10, *VT-002* = 8, *BTP-01* = 3; **When** nạp file kiểm kê 12,5 / 6 / 3 | **một** phiếu *Nhập khác* (+2,5) và **một** phiếu *Xuất khác* (−2); *BTP-01* trùng số nên không sinh dòng nào; báo số mã tăng 1, giảm 1, không đổi 1. | `mod7.importKiemKe.test.js` · US-TK-06 AC2 · một file: mã thừa, mã thiếu, mã trùng số → 1 phiếu nhập + 1 phiếu xuất, mã trùng số bỏ qua | ✅ Đạt |
| AC3 | Happy | **Given** *VT-002* tồn 6; **When** Quản trị bấm **Xoá tồn** (đưa về 0), lý do *Hàng hỏng, loại bỏ* | sinh phiếu *Xuất khác* đúng 6; thẻ kho liên hoàn 0 → 8 → 6 → 0. | `mod7.importKiemKe.test.js` · US-TK-06 AC3 · đưa tồn về 0 ("xoá tồn") → phiếu XUẤT KHÁC đúng số đang có; thẻ kho liên hoàn | ✅ Đạt |
| AC4 | Happy | **Given** tồn *VT-001* = 12,5; **When** nhập số thực tế 12,5 | báo *"Số thực tế trùng với tồn trên hệ thống — không có gì để điều chỉnh."*, không sinh phiếu. | `mod7.importKiemKe.test.js` · US-TK-06 AC4 · số trùng tồn hệ thống → 200, không sinh phiếu nào | ✅ Đạt |
| AC5 | Error | **Given** màn hình điều chỉnh; **When** để trống lý do | báo *"Phải ghi lý do điều chỉnh tồn kho"*. File có mã không tồn tại, số âm hoặc mã lặp lại → *"Có 3 dòng lỗi — chưa điều chỉnh dòng nào. Hãy sửa rồi nạp lại."*, tồn không đổi. | `mod7.importKiemKe.test.js` · US-TK-06 AC5 · thiếu lý do / mã không có / số âm / mã lặp → 400, không điều chỉnh dòng nào | ✅ Đạt |
| AC6 | Error | **Given** Quản đốc hoặc QC; **When** gọi API điều chỉnh tồn | **403**. | `mod7.importKiemKe.test.js` · US-TK-06 AC6 · Quản đốc / QC không điều chỉnh tồn được → 403 | ✅ Đạt |

### Nhân viên QA/QC (QA_QC)

#### US-QC-01 · Kiểm tra chất lượng đầu vào

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** lô 500 cái nẹp vừa nhập; **When** QC chọn *Kiểm xác suất*, cỡ lô 500, kiểm mẫu 50: đạt 48, sửa lại 0, huỷ 2, kết luận *Duyệt một phần* | phiếu được lưu, số lỗi tự tính = 2 (không nhập tay). | `mod4.qaqc.test.js` · US-QC-01 AC1 · kiểm xác suất lô 500, mẫu 50: đạt 48, huỷ 2, duyệt một phần → lưu, số lỗi máy chủ tự tính = 2, kho không đổi | ✅ Đạt |
| AC2 | Happy | **Given** phiếu mới lập, chưa kiểm xong; **When** lưu với kết quả *Chờ kiểm tra* | được phép để trống số đạt / lỗi. | `mod4.qaqc.test.js` · US-QC-01 AC2 · phiếu nháp Chờ kiểm tra được để trống số đạt / lỗi | ✅ Đạt |
| AC3 | Error | **Given** phiếu kết luận *Đạt*; **When** dòng có kiểm 50 mà đạt 45 + sửa lại 0 + huỷ 2 | báo *"Dòng 1: đạt (45) + sửa lại (0) + huỷ (2) phải bằng số kiểm tra (50)"*. | `mod4.qaqc.test.js` · US-QC-01 AC3 · kết luận Đạt mà 45 + 0 + 2 ≠ 50 → đúng câu, không lưu | ✅ Đạt |
| AC4 | Error | **Given** kiểm xác suất; **When** cỡ lô 30 < số mẫu 50 | báo *"Dòng 1: cỡ lô (30) phải lớn hơn hoặc bằng số mẫu kiểm (50)"*. | `mod4.qaqc.test.js` · US-QC-01 AC4 · kiểm xác suất, cỡ lô 30 < mẫu 50 → đúng câu | ✅ Đạt |
| AC5 | Error | **Given** phiếu *đầu vào*; **When** gắn một lệnh sản xuất | báo *"Chỉ phiếu kiểm ĐẦU RA mới gắn được với lệnh sản xuất"* (CSDL cũng chặn bằng ràng buộc CHECK). | `mod4.qaqc.test.js` · US-QC-01 AC5 · phiếu đầu vào gắn lệnh sản xuất → đúng câu | ✅ Đạt |

#### US-QC-02 · Kiểm hàng xuất kho cho sản xuất

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** `PDNX-0015` đã duyệt; **When** QC lập phiếu *Kiểm hàng xuất kho* chọn `PDNX-0015`, kiểm mẫu 10/45 m, kết luận *Đạt* | phiếu được lưu, gắn `PDNX-0015`; **tồn kho không đổi** (phiếu này không động kho). | `mod4.qaqc.test.js` · US-QC-02 AC1 · PDNX đã duyệt, kiểm mẫu 10/45 m, Đạt → lưu, gắn đúng phiếu, tồn kho không đổi | ✅ Đạt |
| AC2 | Error | **Given** phiếu *Kiểm hàng xuất kho*; **When** không chọn phiếu đề nghị nào | báo *"Phiếu kiểm hàng xuất kho phải chọn phiếu Xuất NVL"*. | `mod4.qaqc.test.js` · US-QC-02 AC2 · không chọn phiếu đề nghị → đúng câu | ✅ Đạt |
| AC3 | Error | **Given** chọn một phiếu không phải loại Xuất NVL, hoặc phiếu còn *Chờ duyệt*; **When** lưu | báo *"Phiếu được kiểm phải là phiếu Xuất NVL"* / *"Phiếu PDNX-0016 chưa được duyệt xuất"*. | `mod4.qaqc.test.js` · US-QC-02 AC3 · phiếu không phải Xuất NVL / còn Chờ duyệt → đúng câu | ✅ Đạt |

#### US-QC-03 · Nghiệm thu lệnh sản xuất (QC đầu ra)

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** lệnh `LS-0020` đã làm 30, *Chờ QC*; **When** QC lập phiếu đầu ra gắn `LS-0020`: đạt 25, sửa lại 3, huỷ 2, kết luận *Duyệt một phần* | lệnh ghi đạt 25 / huỷ 2 / sửa lại 3, **vẫn Chờ QC** vì 25 + 2 < 30. | `mod4.qaqc.test.js` · US-QC-03 AC1 · lệnh làm 30: đạt 25, sửa lại 3, huỷ 2 → lệnh ghi 25 / 2 / 3, VẪN Chờ QC | ✅ Đạt |
| AC2 | Happy | **Given** tiếp AC1, tổ sửa xong 3 cái; **When** QC lập phiếu kiểm lại 3: đạt 3, kết luận *Đạt* | lệnh đạt 28 + huỷ 2 = 30 → **tự chuyển Hoàn thành**. Hàng sửa lại được kiểm hai lần nhưng **chỉ tính một lần** vào đạt / huỷ. | `mod4.qaqc.test.js` · US-QC-03 AC2 · kiểm lại 3 cái đã sửa: đạt 3 → 28 + 2 = 30 → TỰ Hoàn thành; kế hoạch Hoàn thành, thôi giữ chỗ | ✅ Đạt |
| AC3 | Error | **Given** phiếu kết luận; **When** đạt + sửa lại + huỷ ≠ số kiểm tra | báo *"Dòng 1: đạt (…) + sửa lại (…) + huỷ (…) phải bằng số kiểm tra (…)"*. | `mod4.qaqc.test.js` · US-QC-03 AC3 · đã kết luận mà đạt + sửa + huỷ ≠ số kiểm → đúng câu | ✅ Đạt |
| AC4 | Error | **Given** lệnh không tồn tại; **When** gắn vào phiếu | báo *"Không tìm thấy lệnh sản xuất được tham chiếu"*. | `mod4.qaqc.test.js` · US-QC-03 AC4 · lệnh không tồn tại → đúng câu | ✅ Đạt |
| AC5 | Error 🔧 | **Given** QC lưu nháp phiếu (*Chờ kiểm tra*) đã gõ sẵn đạt 30; **When** lưu | lệnh **không đổi** — chỉ phiếu **đã kết luận** mới được cộng vào lệnh (bản đang chạy cộng cả phiếu nháp → lệnh có thể tự đóng khi QC chưa kết luận). | `mod4.qaqc.test.js` · US-QC-03 AC5 🔧 · phiếu NHÁP đã gõ sẵn đạt 30 → lệnh KHÔNG đổi; kết luận phiếu đó (sửa) → lệnh mới Hoàn thành | ✅ Đạt |

#### US-QC-04 · Xử lý NVL lỗi trả lại

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** `PDTL-0003` đã nhập 8 m vào cách ly; **When** QC kết luận: đạt 3, trả NCC 4 (chọn nhà cung cấp *Cty Vải ABC*), huỷ 1 | trong **một transaction** hệ thống sinh 3 phiếu kho: *Giải phóng cách ly* (`PCL-xxxx`, 3 m về tồn thường), *Xuất trả NCC* 4 m, *Xuất huỷ* 1 m; tồn cách ly về 0; phiếu QC bị **khoá**. | `mod4.hangTraLai.test.js` · US-QC-04 AC1 · 8 m cách ly → đạt 3, trả NCC 4, huỷ 1: MỘT transaction sinh 3 phiếu kho, cách ly về 0, phiếu bị khoá | ✅ Đạt |
| AC2 | Happy | **Given** QC chưa chắc chắn; **When** dồn hết vào *sửa lại* | **không sinh phiếu kho nào**, hàng vẫn nằm cách ly, chờ phiếu kiểm lại (mặc định giao diện chọn hướng này để lỡ bấm lưu cũng không xả hàng lỗi). | `mod4.hangTraLai.test.js` · US-QC-04 AC2 · dồn hết vào "sửa lại" → KHÔNG sinh phiếu kho, hàng nằm lại cách ly; kiểm lại sau thì mới về tồn thường | ✅ Đạt |
| AC3 | Error | **Given** có số lượng *trả NCC*; **When** lưu mà chưa chọn nhà cung cấp | báo *"Có hàng trả nhà cung cấp — phải chọn nhà cung cấp"*. | `mod4.hangTraLai.test.js` · US-QC-04 AC3 · có trả NCC mà chưa chọn nhà cung cấp → đúng câu; chọn đối tác không phải NCC → 400 | ✅ Đạt |
| AC4 | Error | **Given** `PDTL-0003` còn chờ QC 5 m; **When** QC kiểm 6 m | báo *"[VT-001] Vải simili: kiểm 6 vượt số đang chờ xử lý 5"*. | `mod4.hangTraLai.test.js` · US-QC-04 AC4 · còn chờ QC 5 mà kiểm 6 → đúng câu | ✅ Đạt |
| AC5 | Error | **Given** phiếu QC đã ghi kho; **When** sửa số lượng | báo *"Phiếu đã ghi kho (đã sinh phiếu nhập/xuất) — chỉ sửa được ghi chú. Sai sót thì lập phiếu kho điều chỉnh."* | `mod4.hangTraLai.test.js` · US-QC-04 AC5 · phiếu đã ghi kho: đổi số liệu → đúng câu; gửi lại đúng số cũ thì chỉ cập nhật ghi chú | ✅ Đạt |
| AC6 | Error | **Given** phiếu kiểm *đầu vào* / *đầu ra*; **When** ghi số *trả NCC* | báo *"Dòng 1: chỉ phiếu xử lý hàng trả lại mới ghi được trả nhà cung cấp"*. | `mod4.hangTraLai.test.js` · US-QC-04 AC6 · phiếu đầu vào / đầu ra ghi số trả NCC → đúng câu | ✅ Đạt |

#### US-QC-05 · Lưu nháp, sửa và xoá phiếu kiểm định

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** lệnh `LS-0030` đã làm 10, *Chờ QC*; QC bấm **Lưu nháp** phiếu đầu ra gắn lệnh (*Chờ kiểm tra*) → lệnh chưa đổi; **When** mở phiếu, bấm **Sửa**, ghi đạt 10 và **Lưu phiếu** | phiếu thành *Đạt*, lúc này mới cộng vào lệnh → lệnh **tự Hoàn thành**. | `mod4.suaXoaQC.test.js` · US-QC-05 AC1 · lưu nháp gắn lệnh → lệnh không đổi; sửa nháp thành kết luận đạt 10 → lúc đó mới cộng, lệnh tự Hoàn thành | ✅ Đạt |
| AC2 | Happy | **Given** phiếu nháp `QC-0041`; **When** bấm **Xoá** | phiếu và các dòng kiểm bị xoá hẳn; số đạt / huỷ của lệnh và tồn kho không đổi. | `mod4.suaXoaQC.test.js` · US-QC-05 AC2 · xoá phiếu nháp → phiếu và dòng chi tiết mất hẳn, lệnh không đổi | ✅ Đạt |
| AC3 | Error | **Given** phiếu `QC-0042` đã kết luận; **When** xoá | báo *"Phiếu QC-0042 đã kết luận — chỉ xoá được phiếu nháp (Chờ kiểm tra)"*, phiếu vẫn còn. | `mod4.suaXoaQC.test.js` · US-QC-05 AC3 · xoá phiếu đã kết luận → đúng câu, phiếu vẫn còn, số của lệnh giữ nguyên | ✅ Đạt |
| AC4 | Error | **Given** lệnh của phiếu đã *Hoàn thành*; **When** sửa số đạt / huỷ của phiếu | báo *"Lệnh LS-0030 đã hoàn thành — không thêm / sửa kết quả QC được nữa"* (phiếu đã ghi kho thì chỉ sửa được ghi chú — US-QC-04 AC5). | `mod4.suaXoaQC.test.js` · US-QC-05 AC4 · sửa phiếu của lệnh đã Hoàn thành → đúng câu, phiếu không đổi | ✅ Đạt |

### Tổ trưởng (TO_TRUONG)

#### US-TT-01 · Lập phiếu đề nghị xuất NVL / trả lại hàng lỗi cho tổ mình

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** tổ trưởng *Tổ May bọc* đăng nhập; **When** lập phiếu *Xuất NVL* 30 m vải, **không chọn bộ phận** | phiếu `PDNX-xxxx` *Chờ duyệt*, bộ phận = *Tổ May bọc* (tổ của tài khoản), người tạo = tổ trưởng; chưa động kho. | `mod5.toTruong.test.js` · US-TT-01 AC1 · lập phiếu Xuất NVL, KHÔNG chọn bộ phận → PDNX Chờ duyệt, bộ phận = tổ của tài khoản, người tạo = tổ trưởng | ✅ Đạt |
| AC2 | Happy | **Given** phiếu xuất NVL của tổ đã hoàn tất; **When** lập phiếu *Trả lại SX* 5 m, ghi lý do | `PDTL-xxxx` *Chờ duyệt* nối phiếu gốc (hạn mức như US-QD-06); sau khi Thủ kho hoàn tất, tổ trưởng lập được phiếu **xuất bù** gắn phiếu trả lại. | `mod5.toTruong.test.js` · US-TT-01 AC2 · trả lại 5 m từ phiếu đã xuất của tổ mình → PDTL nối phiếu gốc; hoàn tất rồi xuất bù được | ✅ Đạt |
| AC3 | Error | **Given** tổ trưởng; **When** lập phiếu *xuất bán*, *điều chuyển* hoặc *nhập NVL* (kể cả gọi thẳng API) | 403 *"Tổ trưởng chỉ lập phiếu xuất NVL hoặc trả lại hàng lỗi"*, không lưu. | `mod5.toTruong.test.js` · US-TT-01 AC3 · loại phiếu khác (xuất bán, điều chuyển, nhập NVL) → 403, không lưu | ✅ Đạt |
| AC4 | Error | **Given** tổ trưởng *Tổ May bọc*; **When** chọn bộ phận là *Tổ Composite* | 403 *"Tổ trưởng chỉ lập phiếu cho tổ của mình"* — không âm thầm đổi về tổ mình, không lưu. | `mod5.toTruong.test.js` · US-TT-01 AC4 · chọn bộ phận là tổ khác → 403, không âm thầm đổi về tổ mình | ✅ Đạt |
| AC5 | Error | **Given** phiếu xuất NVL của *Tổ Composite* đã hoàn tất; **When** tổ trưởng *Tổ May bọc* lập phiếu trả lại từ phiếu đó | 403 *"Phiếu liên kết thuộc tổ khác — tổ trưởng chỉ trả lại / xuất bù hàng của tổ mình"*. | `mod5.toTruong.test.js` · US-TT-01 AC5 · trả lại hàng từ phiếu xuất của tổ khác → 403 | ✅ Đạt |
| AC6 | Error | **Given** phiếu của tổ mình đang *Chờ duyệt*; **When** tổ trưởng gọi duyệt / từ chối / hoàn tất | 403 — người lập không tự duyệt, phiếu giữ nguyên *Chờ duyệt*. | `mod5.toTruong.test.js` · US-TT-01 AC6 · duyệt / từ chối / hoàn tất phiếu (kể cả của tổ mình) → 403 | ✅ Đạt |

#### US-TT-02 · Theo dõi phiếu đề nghị của tổ mình

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** tổ có phiếu do tổ trưởng và do Quản đốc lập; tổ khác cũng có phiếu; **When** tổ trưởng mở danh sách phiếu đề nghị | chỉ thấy phiếu có bộ phận = tổ mình (kể cả phiếu Quản đốc lập cho tổ); tìm theo tên tổ khác → rỗng. | `mod5.toTruong.test.js` · US-TT-02 AC1 · danh sách chỉ có phiếu của tổ mình — kể cả phiếu Quản đốc lập cho tổ; tìm tên tổ khác ra rỗng | ✅ Đạt |
| AC2 | Happy | **Given** phiếu của tổ đang *Chờ duyệt*; **When** sửa số lượng | lưu được. Theo dõi phiếu xuất của tổ → thấy đã xuất / đã trả / còn trả được theo từng mã. | `mod5.toTruong.test.js` · US-TT-02 AC2 · sửa phiếu Chờ duyệt của tổ mình → được; theo dõi phiếu đã xuất của tổ → thấy số đã trả | ✅ Đạt |
| AC3 | Error | **Given** phiếu của tổ khác; **When** xem chi tiết, theo dõi hoặc sửa (kể cả gọi thẳng API bằng id) | 403 *"Tổ trưởng chỉ xem và sửa được phiếu của tổ mình"*. Phiếu xuất bán của tổ mình (Quản đốc lập) → xem được nhưng sửa bị 403 *"Tổ trưởng chỉ sửa phiếu xuất NVL hoặc trả lại hàng lỗi"*. | `mod5.toTruong.test.js` · US-TT-02 AC3 · xem / theo dõi / sửa phiếu của tổ khác → 403; sửa phiếu loại khác của tổ mình → 403 | ✅ Đạt |
| AC4 | Error | **Given** tổ trưởng; **When** gọi API ngoài phạm vi (tồn kho, trang chủ chung, lệnh, kế hoạch, BOM, QC, đối tác, phiếu kho, tài khoản) | 403. Danh sách hàng hoá (để chọn hàng cho phiếu) vẫn đọc được nhưng **không có giá vốn**. | `mod5.toTruong.test.js` · US-TT-02 AC4 · API ngoài phạm vi → 403; được đọc hàng hoá (KHÔNG có giá vốn), kho, tổ, thông tin công ty | ✅ Đạt |

#### US-TT-03 · Xem tiến độ sản xuất của tổ mình

| AC | Loại | Dữ liệu vào | Kết quả mong đợi | Ca kiểm thử | Thực tế |
|---|---|---|---|---|---|
| AC1 | Happy | **Given** lệnh của tổ yêu cầu 20, đã làm 12, QC đạt 8 / huỷ 1 / sửa lại 1; **When** mở *Tiến độ tổ* | thấy lệnh đó với từng sản phẩm: yêu cầu / đã làm / đạt / huỷ / đang sửa lại, **đã làm 60 % · QC đạt 40 %**; 4 thẻ số: lệnh đang làm, chờ QC, hoàn thành trong tháng, phiếu chờ duyệt; lệnh của tổ khác không có. | `mod6.tienDoTo.test.js` · US-TT-03 AC1 · lệnh đang mở của tổ: yêu cầu / đã làm / QC đạt / huỷ / sửa lại + % theo lệnh; thẻ số đếm đúng | ✅ Đạt |
| AC2 | Happy | **Given** lệnh có hạn đã qua; phiếu trả lại của tổ đã nhập 3 m vào cách ly, chưa QC; **When** xem trang | lệnh được đánh dấu **quá hạn**; phiếu trả lại hiện *"còn 3 chờ QC"*. | `mod6.tienDoTo.test.js` · US-TT-03 AC2 · lệnh quá hạn được đánh dấu; phiếu trả lại đã nhập cách ly hiện số còn chờ QC | ✅ Đạt |
| AC3 | Error | **Given** tổ trưởng *Tổ May bọc*; **When** gọi API kèm `?toSanXuatId=` của tổ khác | máy chủ **bỏ qua** tham số, vẫn chỉ trả *Tổ May bọc* — không xem được tổ khác. | `mod6.tienDoTo.test.js` · US-TT-03 AC3 · tổ trưởng gửi ?toSanXuatId= của tổ khác → máy chủ bỏ qua, vẫn chỉ trả tổ mình | ✅ Đạt |
| AC4 | Error | **Given** tổ trưởng; **When** gọi báo tiến độ, đổi trạng thái hoặc xem chi tiết lệnh | 403 — số đã làm không đổi (tổ trưởng chỉ xem, SV chốt). | `mod6.tienDoTo.test.js` · US-TT-03 AC4 · tổ trưởng báo tiến độ / đổi trạng thái / xem chi tiết lệnh → 403 | ✅ Đạt |
| AC5 | Error | **Given** Quản đốc / Quản trị xem tiến độ một tổ; **When** không chọn tổ / tổ không tồn tại / vai trò Thủ kho, QA/QC gọi API | lần lượt *"Vui lòng chọn tổ sản xuất"* (400), *"Không tìm thấy tổ sản xuất"* (404), 403. | `mod6.tienDoTo.test.js` · US-TT-03 AC5 · Quản đốc / Quản trị: chọn tổ bằng ?toSanXuatId=; thiếu → 400, tổ không có → 404; Thủ kho, QA/QC → 403 | ✅ Đạt |

## 3. Ca bổ sung (ngoài AC)

Các ca kiểm chức năng chi tiết (F*x.y* của B5), phân quyền gọi thẳng API (K7), toàn vẹn kho (K4), nền tảng (M1)…
không gắn với một AC cụ thể. Nhóm theo khối `describe`.

**`baoMat.test.js`** › M8 · Bảo mật — chèn SQL qua ô tìm kiếm / tham số

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 1 | từ khoá chứa câu SQL → được hiểu là chữ thường: không lỗi, không trả thêm dòng, không bảng nào bị xoá | ✅ Đạt |
| 2 | mã hàng hoá / email chứa câu SQL → 404 / 401 như dữ liệu sai bình thường | ✅ Đạt |

**`baoMat.test.js`** › M8 · Bảo mật — token giả và tiêu đề HTTP

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 3 | token tự ký bằng khoá khác, token alg "none", token của tài khoản không tồn tại → 401 | ✅ Đạt |
| 4 | Helmet: chặn đoán kiểu nội dung, chặn nhúng khung, có chính sách nội dung; không lộ "X-Powered-By: Express" | ✅ Đạt |

**`k7.maTranPhanQuyen.test.js`** › K7 · Ma trận phân quyền — mọi route × 5 vai trò (M0 mục 4.1)

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 5 | mọi route của app đều có mã trong ma trận, mỗi mã đều có trong bảng M0 — không route nào "quên" khai quyền | ✅ Đạt |
| 6 | chưa đăng nhập → 401 ở mọi route trừ /login | ✅ Đạt |
| 7 | PUT /api/auth/profile · P01 Đổi mật khẩu, cập nhật họ tên của chính mình → được: ADMIN, QUAN_DOC, THU_KHO, QA_QC, TO_TRUONG | ✅ Đạt |
| 8 | PUT /api/auth/doi-mat-khau · P01 Đổi mật khẩu, cập nhật họ tên của chính mình → được: ADMIN, QUAN_DOC, THU_KHO, QA_QC, TO_TRUONG | ✅ Đạt |
| 9 | POST /api/auth/register · P02 Tài khoản người dùng (tạo, sửa, khoá, xoá) → được: ADMIN | ✅ Đạt |
| 10 | GET /api/auth/users · P02 Tài khoản người dùng (tạo, sửa, khoá, xoá) → được: ADMIN | ✅ Đạt |
| 11 | PUT /api/auth/users/:id · P02 Tài khoản người dùng (tạo, sửa, khoá, xoá) → được: ADMIN | ✅ Đạt |
| 12 | DELETE /api/auth/users/:id · P02 Tài khoản người dùng (tạo, sửa, khoá, xoá) → được: ADMIN | ✅ Đạt |
| 13 | PUT /api/auth/users/:id/status · P02 Tài khoản người dùng (tạo, sửa, khoá, xoá) → được: ADMIN | ✅ Đạt |
| 14 | GET /api/hanghoa · P03 Xem hàng hoá (danh sách để chọn) → được: ADMIN, QUAN_DOC, THU_KHO, QA_QC, TO_TRUONG | ✅ Đạt |
| 15 | POST /api/hanghoa · P04 Thêm/sửa/xoá hàng hoá, import giá vốn, import danh mục từ Excel → được: ADMIN | ✅ Đạt |
| 16 | POST /api/hanghoa/import-gia · P04 Thêm/sửa/xoá hàng hoá, import giá vốn, import danh mục từ Excel → được: ADMIN | ✅ Đạt |
| 17 | POST /api/hanghoa/import · P04 Thêm/sửa/xoá hàng hoá, import giá vốn, import danh mục từ Excel → được: ADMIN | ✅ Đạt |
| 18 | PUT /api/hanghoa/:id · P04 Thêm/sửa/xoá hàng hoá, import giá vốn, import danh mục từ Excel → được: ADMIN | ✅ Đạt |
| 19 | DELETE /api/hanghoa/:id · P04 Thêm/sửa/xoá hàng hoá, import giá vốn, import danh mục từ Excel → được: ADMIN | ✅ Đạt |
| 20 | GET /api/kho · P05 Xem kho, tổ sản xuất, thông tin công ty → được: ADMIN, QUAN_DOC, THU_KHO, QA_QC, TO_TRUONG | ✅ Đạt |
| 21 | POST /api/kho · P06 Kho, tổ sản xuất, cấu hình công ty, thông tin hệ thống → được: ADMIN | ✅ Đạt |
| 22 | PUT /api/kho/:id · P06 Kho, tổ sản xuất, cấu hình công ty, thông tin hệ thống → được: ADMIN | ✅ Đạt |
| 23 | DELETE /api/kho/:id · P06 Kho, tổ sản xuất, cấu hình công ty, thông tin hệ thống → được: ADMIN | ✅ Đạt |
| 24 | GET /api/tosanxuat · P05 Xem kho, tổ sản xuất, thông tin công ty → được: ADMIN, QUAN_DOC, THU_KHO, QA_QC, TO_TRUONG | ✅ Đạt |
| 25 | POST /api/tosanxuat · P06 Kho, tổ sản xuất, cấu hình công ty, thông tin hệ thống → được: ADMIN | ✅ Đạt |
| 26 | PUT /api/tosanxuat/:id · P06 Kho, tổ sản xuất, cấu hình công ty, thông tin hệ thống → được: ADMIN | ✅ Đạt |
| 27 | DELETE /api/tosanxuat/:id · P06 Kho, tổ sản xuất, cấu hình công ty, thông tin hệ thống → được: ADMIN | ✅ Đạt |
| 28 | GET /api/doitac · P07 Xem tồn kho, báo cáo, dashboard, BOM, đối tác → được: ADMIN, QUAN_DOC, THU_KHO, QA_QC | ✅ Đạt |
| 29 | POST /api/doitac · P08 Thêm/sửa đối tác → được: ADMIN, THU_KHO | ✅ Đạt |
| 30 | PUT /api/doitac/:id · P08 Thêm/sửa đối tác → được: ADMIN, THU_KHO | ✅ Đạt |
| 31 | DELETE /api/doitac/:id · P09 Xoá đối tác → được: ADMIN | ✅ Đạt |
| 32 | GET /api/cauhinh/system-info · P06 Kho, tổ sản xuất, cấu hình công ty, thông tin hệ thống → được: ADMIN | ✅ Đạt |
| 33 | GET /api/cauhinh · P05 Xem kho, tổ sản xuất, thông tin công ty → được: ADMIN, QUAN_DOC, THU_KHO, QA_QC, TO_TRUONG | ✅ Đạt |
| 34 | PUT /api/cauhinh · P06 Kho, tổ sản xuất, cấu hình công ty, thông tin hệ thống → được: ADMIN | ✅ Đạt |
| 35 | GET /api/phieunhapxuat · P21 Xem phiếu nhập/xuất kho → được: ADMIN, QUAN_DOC, THU_KHO | ✅ Đạt |
| 36 | POST /api/phieunhapxuat · P22 Phiếu nhập/xuất kho (tạo) → được: ADMIN, THU_KHO | ✅ Đạt |
| 37 | GET /api/phieunhapxuat/:id · P21 Xem phiếu nhập/xuất kho → được: ADMIN, QUAN_DOC, THU_KHO | ✅ Đạt |
| 38 | POST /api/phieunhapxuat/:id/huy · P27 Huỷ phiếu nhập/xuất kho lập sai bằng phiếu đảo → được: ADMIN | ✅ Đạt |
| 39 | GET /api/bom · P07 Xem tồn kho, báo cáo, dashboard, BOM, đối tác → được: ADMIN, QUAN_DOC, THU_KHO, QA_QC | ✅ Đạt |
| 40 | POST /api/bom · P10 Thêm/sửa BOM, import BOM từ Excel → được: ADMIN, QUAN_DOC | ✅ Đạt |
| 41 | POST /api/bom/import · P10 Thêm/sửa BOM, import BOM từ Excel → được: ADMIN, QUAN_DOC | ✅ Đạt |
| 42 | GET /api/bom/:id · P07 Xem tồn kho, báo cáo, dashboard, BOM, đối tác → được: ADMIN, QUAN_DOC, THU_KHO, QA_QC | ✅ Đạt |
| 43 | DELETE /api/bom/:id · P11 Xoá BOM → được: ADMIN | ✅ Đạt |
| 44 | POST /api/khsx/boc-tach · P13 Lập / sửa / xoá kế hoạch, bóc tách → được: ADMIN, QUAN_DOC | ✅ Đạt |
| 45 | GET /api/khsx · P12 Xem kế hoạch sản xuất → được: ADMIN, QUAN_DOC, THU_KHO, QA_QC | ✅ Đạt |
| 46 | POST /api/khsx · P13 Lập / sửa / xoá kế hoạch, bóc tách → được: ADMIN, QUAN_DOC | ✅ Đạt |
| 47 | PATCH /api/khsx/:id/status · P14 Duyệt kế hoạch (đổi trạng thái) → được: ADMIN | ✅ Đạt |
| 48 | PUT /api/khsx/:id · P13 Lập / sửa / xoá kế hoạch, bóc tách → được: ADMIN, QUAN_DOC | ✅ Đạt |
| 49 | DELETE /api/khsx/:id · P13 Lập / sửa / xoá kế hoạch, bóc tách → được: ADMIN, QUAN_DOC | ✅ Đạt |
| 50 | GET /api/lenhsx · P17 Xem danh sách lệnh SX → được: ADMIN, QUAN_DOC, THU_KHO, QA_QC | ✅ Đạt |
| 51 | POST /api/lenhsx · P16 Phát lệnh, sửa lệnh chưa thực hiện, cập nhật tiến độ, đổi trạng thái lệnh → được: ADMIN, QUAN_DOC | ✅ Đạt |
| 52 | PATCH /api/lenhsx/:id/tiendo · P16 Phát lệnh, sửa lệnh chưa thực hiện, cập nhật tiến độ, đổi trạng thái lệnh → được: ADMIN, QUAN_DOC | ✅ Đạt |
| 53 | PATCH /api/lenhsx/:id/trangthai · P16 Phát lệnh, sửa lệnh chưa thực hiện, cập nhật tiến độ, đổi trạng thái lệnh → được: ADMIN, QUAN_DOC | ✅ Đạt |
| 54 | GET /api/lenhsx/:id · P18 Xem chi tiết lệnh SX → được: ADMIN, QUAN_DOC, THU_KHO | ✅ Đạt |
| 55 | PUT /api/lenhsx/:id · P16 Phát lệnh, sửa lệnh chưa thực hiện, cập nhật tiến độ, đổi trạng thái lệnh → được: ADMIN, QUAN_DOC | ✅ Đạt |
| 56 | DELETE /api/lenhsx/:id · P19 Xoá lệnh SX → được: ADMIN | ✅ Đạt |
| 57 | GET /api/qaqc · P23 Phiếu kiểm tra chất lượng (lập, lưu nháp, sửa, xoá phiếu nháp) → được: ADMIN, QA_QC | ✅ Đạt |
| 58 | POST /api/qaqc · P23 Phiếu kiểm tra chất lượng (lập, lưu nháp, sửa, xoá phiếu nháp) → được: ADMIN, QA_QC | ✅ Đạt |
| 59 | PUT /api/qaqc/:id · P23 Phiếu kiểm tra chất lượng (lập, lưu nháp, sửa, xoá phiếu nháp) → được: ADMIN, QA_QC | ✅ Đạt |
| 60 | DELETE /api/qaqc/:id · P23 Phiếu kiểm tra chất lượng (lập, lưu nháp, sửa, xoá phiếu nháp) → được: ADMIN, QA_QC | ✅ Đạt |
| 61 | GET /api/phieudenghi · P25 Xem / theo dõi phiếu đề nghị → được: ADMIN, QUAN_DOC, THU_KHO, QA_QC, TO_TRUONG | ✅ Đạt |
| 62 | POST /api/phieudenghi · P24 Lập / sửa / xoá phiếu đề nghị chờ duyệt → được: ADMIN, QUAN_DOC, THU_KHO, TO_TRUONG | ✅ Đạt |
| 63 | GET /api/phieudenghi/:id/theo-doi · P25 Xem / theo dõi phiếu đề nghị → được: ADMIN, QUAN_DOC, THU_KHO, QA_QC, TO_TRUONG | ✅ Đạt |
| 64 | PUT /api/phieudenghi/:id/duyet · P26 Duyệt / từ chối / hoàn tất phiếu đề nghị → được: ADMIN, THU_KHO | ✅ Đạt |
| 65 | PUT /api/phieudenghi/:id/tuchoi · P26 Duyệt / từ chối / hoàn tất phiếu đề nghị → được: ADMIN, THU_KHO | ✅ Đạt |
| 66 | PUT /api/phieudenghi/:id/hoantat · P26 Duyệt / từ chối / hoàn tất phiếu đề nghị → được: ADMIN, THU_KHO | ✅ Đạt |
| 67 | GET /api/phieudenghi/:id · P25 Xem / theo dõi phiếu đề nghị → được: ADMIN, QUAN_DOC, THU_KHO, QA_QC, TO_TRUONG | ✅ Đạt |
| 68 | PUT /api/phieudenghi/:id · P24 Lập / sửa / xoá phiếu đề nghị chờ duyệt → được: ADMIN, QUAN_DOC, THU_KHO, TO_TRUONG | ✅ Đạt |
| 69 | DELETE /api/phieudenghi/:id · P24 Lập / sửa / xoá phiếu đề nghị chờ duyệt → được: ADMIN, QUAN_DOC, THU_KHO, TO_TRUONG | ✅ Đạt |
| 70 | GET /api/tonkho · P07 Xem tồn kho, báo cáo, dashboard, BOM, đối tác → được: ADMIN, QUAN_DOC, THU_KHO, QA_QC | ✅ Đạt |
| 71 | GET /api/tonkho/lichsu · P07 Xem tồn kho, báo cáo, dashboard, BOM, đối tác → được: ADMIN, QUAN_DOC, THU_KHO, QA_QC | ✅ Đạt |
| 72 | GET /api/tonkho/baocao · P07 Xem tồn kho, báo cáo, dashboard, BOM, đối tác → được: ADMIN, QUAN_DOC, THU_KHO, QA_QC | ✅ Đạt |
| 73 | POST /api/tonkho/kiem-ke · P28 Kiểm kê / điều chỉnh tồn kho (sinh phiếu nhập khác / xuất khác), kể cả nạp file Excel → được: ADMIN, THU_KHO | ✅ Đạt |
| 74 | GET /api/dashboard · P07 Xem tồn kho, báo cáo, dashboard, BOM, đối tác → được: ADMIN, QUAN_DOC, THU_KHO, QA_QC | ✅ Đạt |
| 75 | GET /api/dashboard/tien-do-to · P20 Xem tiến độ tổ (F6.4) → được: ADMIN, QUAN_DOC, TO_TRUONG | ✅ Đạt |

**`loi.test.js`** › M1 · Ánh xạ lỗi tập trung

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 76 | lỗi nghiệp vụ giữ nguyên mã và câu thông báo | ✅ Đạt |
| 77 | JSON hỏng / quá 1 MB → 400 | ✅ Đạt |
| 78 | vi phạm CHECK có trong danh sách → câu tiếng Việt dễ hiểu | ✅ Đạt |
| 79 | THROW 5xxxx từ thủ tục của đồ án → 400 kèm câu gốc | ✅ Đạt |
| 80 | mất kết nối CSDL → 503 | ✅ Đạt |
| 81 | lỗi không lường trước → 500, không lộ nội dung lỗi gốc trong message | ✅ Đạt |

**`mod1.xacThuc.test.js`** › US-CH-02 · Đổi mật khẩu và cập nhật họ tên

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 82 | US-CH-02 · cập nhật họ tên của chính mình; họ tên trống → 400 | ✅ Đạt |

**`mod1.xacThuc.test.js`** › US-AD-01 · Tạo tài khoản và gán vai trò

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 83 | US-AD-01 · mã nhân viên của người đã xoá KHÔNG bị cấp lại cho người mới 🔧 | ✅ Đạt |

**`mod1.xacThuc.test.js`** › F1.4 · Sửa tài khoản (API mới 🔧)

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 84 | đổi vai trò + họ tên; đặt lại mật khẩu → đăng nhập bằng mật khẩu mới | ✅ Đạt |
| 85 | để trống mật khẩu = giữ mật khẩu cũ | ✅ Đạt |
| 86 | Quản trị tự hạ vai trò của chính mình → 400 | ✅ Đạt |
| 87 | đổi sang email của người khác → 400; id không có → 404; id không phải số → 400 | ✅ Đạt |

**`mod1.xacThuc.test.js`** › US-AD-02 · Khoá / mở khoá / xoá tài khoản

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 88 | F1.5 · xoá: tài khoản đã có chứng từ → 400 gợi ý khoá; tự xoá mình → 400; chưa có chứng từ → xoá được | ✅ Đạt |

**`mod1.xacThuc.test.js`** › Phân quyền MOD-1 — gọi thẳng API bằng vai trò sai (chỉ số K7)

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 89 | 3 vai trò không phải Quản trị → 403 ở mọi route quản lý tài khoản | ✅ Đạt |
| 90 | chưa đăng nhập → 401 ở mọi route trừ /login | ✅ Đạt |

**`mod2.danhMuc.test.js`** › US-AD-05 · Kho, tổ sản xuất, đối tác

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 91 | S4 · tổ ngừng sử dụng: không gắn MỚI được; mặt hàng đang gắn vẫn sửa được phần khác; tổ không có → 400 | ✅ Đạt |
| 92 | đổi tên tổ đang được dùng → mọi nơi trỏ khoá ngoại hiện tên mới ngay (S4); mã đổi sang mã đã có → 400 | ✅ Đạt |
| 93 | dữ liệu sai: tên trống / loại đối tác lạ / email sai / trạng thái không phải đúng-sai → 400; id không có → 404 | ✅ Đạt |

**`mod2.danhMuc.test.js`** › US-AD-05 · Cấu hình công ty (F2.4)

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 94 | chưa có dòng cấu hình (CSDL mới) → tự tạo với giá trị mặc định; CSDL chặn dòng thứ hai | ✅ Đạt |
| 95 | logo: chỉ nhận http(s) hoặc ảnh base64; email sai → 400 | ✅ Đạt |

**`mod2.danhMuc.test.js`** › F2.5 · Thông tin hệ thống

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 96 | Quản trị xem được phiên bản, CSDL, số liệu — KHÔNG lộ mật khẩu CSDL | ✅ Đạt |

**`mod2.danhMuc.test.js`** › Phân quyền MOD-2 danh mục — gọi thẳng API bằng vai trò sai (K7)

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 97 | mọi vai trò XEM được kho, tổ, đối tác, cấu hình | ✅ Đạt |
| 98 | kho, tổ, cấu hình, thông tin hệ thống: chỉ Quản trị — 3 vai trò còn lại → 403 | ✅ Đạt |
| 99 | đối tác: Thủ kho thêm / sửa được nhưng không xoá; Quản đốc, QA/QC không ghi được | ✅ Đạt |
| 100 | chưa đăng nhập → 401 | ✅ Đạt |

**`mod2.hangHoa.test.js`** › US-AD-04 · Quản lý hàng hoá

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 101 | sửa hàng hoá: đổi tên, loại, tồn tối thiểu; KHÔNG đổi được mã; bỏ quy đổi thì xoá đơn vị mua | ✅ Đạt |

**`mod2.hangHoa.test.js`** › F2.1 · Danh sách, tìm kiếm, phân trang

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 102 | có ?page → { data, total, page, pages }; không có → mảng (cho ô chọn) | ✅ Đạt |
| 103 | tìm theo tên có dấu, không phân biệt hoa thường; lọc theo loại | ✅ Đạt |
| 104 | từ khoá có ký tự đặc biệt của LIKE (%, _, [) được hiểu là chữ thường, không khớp bừa | ✅ Đạt |

**`mod2.hangHoa.test.js`** › US-AD-04 · Import giá vốn định mức từ CSV (F2.2)

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 105 | docGiaVon · số thường, số lẻ 4 chữ số, số kiểu JSON | ✅ Đạt |

**`mod2.hangHoa.test.js`** › Phân quyền MOD-2 hàng hoá — gọi thẳng API bằng vai trò sai (K7)

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 106 | 3 vai trò không phải Quản trị: XEM được, nhưng thêm / sửa / xoá / import → 403 | ✅ Đạt |
| 107 | chưa đăng nhập → 401 | ✅ Đạt |

**`mod3.bom.test.js`** › US-QD-01 · Khai báo định mức vật tư (BOM) đa cấp

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 108 | một vật tư nhập 2 dòng: cùng hao hụt → cộng dồn; khác hao hụt → 400 yêu cầu tự gộp | ✅ Đạt |

**`mod3.bom.test.js`** › F3.1 · Phân quyền và xoá BOM

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 109 | QA/QC, Thủ kho không lưu được BOM (403); 4 vai trò văn phòng xem được, tổ trưởng không (403) | ✅ Đạt |
| 110 | chỉ Quản trị xoá được; xoá xong dòng chi tiết đi theo, xem lại → 404 | ✅ Đạt |

**`mod3.keHoach.test.js`** › US-QD-02 · Bóc tách nhu cầu vật tư theo tồn khả dụng

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 111 | phân quyền: Thủ kho, QA/QC không bóc tách được (403) | ✅ Đạt |

**`mod3.keHoach.test.js`** › US-QD-03 · Lưu và gửi duyệt kế hoạch sản xuất

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 112 | F3.3 · danh sách lọc theo trạng thái + phân trang; QA/QC và Thủ kho xem được nhưng không lập được | ✅ Đạt |

**`mod3.keHoach.test.js`** › US-AD-03 · Duyệt / huỷ kế hoạch sản xuất

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 113 | F3.4 · kế hoạch cũ chưa có nhu cầu 2 cấp, gửi duyệt → máy chủ tự bổ sung để giữ chỗ | ✅ Đạt |

**`mod4.hangTraLai.test.js`** › US-QC-04 · Xử lý NVL lỗi trả lại

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 114 | F5.6 · theo dõi phiếu trả lại sau QC: đạt 3 / trả NCC 4 / huỷ 1, chờ QC 0, đủ 4 phiếu kho | ✅ Đạt |
| 115 | F4.6 · điều kiện phiếu: kiểm xác suất, thiếu / sai loại / chưa hoàn tất phiếu trả lại, mặt hàng lạ, tổng ≠ số kiểm → 400 | ✅ Đạt |
| 116 | F4.6 · phiếu NHÁP không động kho; sửa thành kết luận thì ghi kho đúng lúc đó (một lần) | ✅ Đạt |
| 117 | F4.6 · hai phiếu QC cùng lúc trên một phiếu trả lại: người sau chờ người trước (khoá PDTL), không vượt số chờ QC | ✅ Đạt |

**`mod4.lenhSanXuat.test.js`** › US-QD-04 · Phát lệnh sản xuất

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 118 | S4 · tổ của kế hoạch đã duyệt bị ngừng sử dụng → vẫn phát lệnh theo kế hoạch được; đơn gấp chọn tổ đó thì bị chặn | ✅ Đạt |
| 119 | phân quyền: QA/QC, Thủ kho không phát lệnh (403) · mọi vai trò xem danh sách · chi tiết chỉ Quản trị, Quản đốc, Thủ kho | ✅ Đạt |

**`mod4.lenhSanXuat.test.js`** › F4.3 · Đổi trạng thái lệnh bằng tay, huỷ, xoá — và kế hoạch đi theo lệnh (Q1)

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 120 | chỉ đặt tay được Hoàn thành / Đã huỷ; hai trạng thái đó là trạng thái cuối | ✅ Đạt |
| 121 | chưa làm sản phẩm nào → không hoàn thành được (phải huỷ) | ✅ Đạt |
| 122 | làm thiếu số nhưng QC đã kết luận hết → đóng tay được; kế hoạch Hoàn thành, vật tư thôi giữ chỗ (Q1) | ✅ Đạt |
| 123 | huỷ lệnh → kế hoạch vẫn Đã duyệt (vẫn giữ chỗ), phát lại được · đang có lệnh chạy thì không huỷ được kế hoạch | ✅ Đạt |
| 124 | xoá: chỉ Quản trị, chỉ lệnh Chưa thực hiện / Đã huỷ; lệnh đã có phiếu QC thì giữ lại | ✅ Đạt |

**`mod4.qaqc.test.js`** › US-QC-01 · Kiểm tra chất lượng đầu vào

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 125 | kiểm toàn bộ: cỡ lô do máy chủ đặt = số kiểm (bỏ số trình duyệt gửi) | ✅ Đạt |
| 126 | dữ liệu sai: danh sách rỗng, loại lạ, trả NCC, nhà cung cấp ở phiếu đầu vào → 400 | ✅ Đạt |
| 127 | phân quyền + danh sách: chỉ Quản trị, QA/QC · lọc loại / kết quả · phân trang · khoảng ngày ngược → 400 | ✅ Đạt |

**`mod4.qaqc.test.js`** › US-QC-03 · Nghiệm thu lệnh sản xuất (QC đầu ra)

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 128 | lệnh đã Hoàn thành → khoá: không thêm phiếu mới, không sửa phiếu cũ gắn lệnh đó | ✅ Đạt |
| 129 | mặt hàng không thuộc lệnh → 400 (bản gốc âm thầm bỏ qua dòng đó) | ✅ Đạt |
| 130 | QC không vượt số tổ đã làm: làm 10, QC đạt 15 → lệnh ghi đạt 10, vẫn Đang thực hiện (chưa làm đủ 30) | ✅ Đạt |
| 131 | sửa phiếu chuyển sang lệnh khác → cả lệnh cũ lẫn lệnh mới được tính lại | ✅ Đạt |

**`mod4.qaqc.test.js`** › F4.5 · Hai phiếu QC cùng lúc cho một lệnh

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 132 | A đang ghi phiếu đạt 15 (giữ khoá lệnh) thì B gửi phiếu đạt 15 → B chờ A xong rồi mới cộng: lệnh 30/30 Hoàn thành | ✅ Đạt |

**`mod4.suaLenh.test.js`** › US-QD-04 · Sửa lệnh sản xuất chưa thực hiện

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 133 | lệnh từ kế hoạch: gửi danh sách sản phẩm → đúng câu (sản phẩm theo kế hoạch) | ✅ Đạt |
| 134 | lệnh đã có phiếu QC (kể cả nháp) → không đổi sản phẩm được | ✅ Đạt |
| 135 | không đổi được kế hoạch của lệnh; sản phẩm là vật tư → đúng câu như khi phát lệnh | ✅ Đạt |
| 136 | Thủ kho sửa lệnh → 403; lệnh không tồn tại → 404 | ✅ Đạt |

**`mod4.suaXoaQC.test.js`** › US-QC-05 · Lưu nháp, sửa và xoá phiếu kiểm định

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 137 | xoá phiếu không tồn tại → 404 | ✅ Đạt |
| 138 | Quản trị cũng xoá được phiếu nháp; xoá không động kho (nháp chưa bao giờ ghi kho) | ✅ Đạt |

**`mod5.giaVon.test.js`** › MOD-5 · tinhGiaVon()

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 139 | nhập không kèm đơn giá (nhập khác, nhập từ sản xuất) → kế thừa bình quân, không pha loãng về 0 | ✅ Đạt |
| 140 | số lẻ: đơn giá 4 chữ số thập phân, tiền 2 chữ số; tồn sau làm tròn đúng kiểu DECIMAL(18,4) | ✅ Đạt |

**`mod5.huyPhieuKho.test.js`** › US-AD-06 · Huỷ phiếu kho lập sai bằng phiếu đảo

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 141 | không huỷ được phiếu đảo; Thủ kho huỷ → 403; phiếu không tồn tại → 404 | ✅ Đạt |
| 142 | danh sách lọc theo loại phiếu đảo; người dùng không tự lập phiếu đảo được | ✅ Đạt |

**`mod5.phieuDeNghi.test.js`** › US-QD-06 · Đề nghị xuất NVL và trả lại NVL lỗi

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 143 | F5.2 · đổi tên mặt hàng trong danh mục → phiếu đã lập vẫn giữ tên lúc lập (phiếu in không đổi) | ✅ Đạt |
| 144 | S4 · bộ phận (tổ) và kho là khoá ngoại: thiếu / sai / trùng theo loại phiếu → đúng câu, không lưu | ✅ Đạt |

**`mod5.phieuDeNghi.test.js`** › US-TK-04 · Hoàn tất phiếu đề nghị — ghi kho

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 145 | F5.5 · ánh xạ loại phiếu: xuất bán → XUAT_BAN, điều chuyển → XUAT_KHAC (S5), nhập NVL → NHAP_MUA với đơn giá THẬT | ✅ Đạt |

**`mod5.phieuDeNghi.test.js`** › F5.2 · Danh sách phiếu đề nghị

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 146 | lọc loại + trạng thái + từ khoá, luôn phân trang; khoảng ngày ngược → 400; không có → 404 | ✅ Đạt |

**`mod5.phieuNhapXuat.test.js`** › US-TK-01 · Nhập mua có đơn giá — giá vốn bình quân

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 147 | quy đổi đơn vị mua: 2 cuộn × 1.500.000 đ, đo 98 m → máy chủ tự tính 30.612,2449 đ/m (bỏ qua giá trình duyệt gửi) | ✅ Đạt |
| 148 | S5 · nhập khác không đơn giá → CỘNG kho, theo giá bình quân hiện hành, mã PN | ✅ Đạt |

**`mod5.phieuNhapXuat.test.js`** › US-TK-02 · Xuất kho trực tiếp

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 149 | S5 · xuất khác → TRỪ kho, mã PX | ✅ Đạt |

**`mod5.phieuNhapXuat.test.js`** › SRS D7 · Hai người thao tác cùng lúc trên một mặt hàng

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 150 | A đang xuất 80 từ tồn 100 thì B gửi phiếu xuất 80 → B phải chờ, rồi bị từ chối vì chỉ còn 20 (không trừ trùng) | ✅ Đạt |
| 151 | A đang nhập LẦN ĐẦU (chưa có dòng tồn) thì B cũng nhập → B chờ, rồi cộng tiếp vào đúng một dòng tồn | ✅ Đạt |

**`mod5.phieuNhapXuat.test.js`** › Ngày chứng từ

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 152 | ghi lùi ngày được (phiếu giấy nhập sau) — thẻ kho mang đúng ngày đó; ngày tương lai → 400 | ✅ Đạt |

**`mod5.phieuNhapXuat.test.js`** › F5.1 · Danh sách và chi tiết phiếu

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 153 | lọc Nhập / Xuất (Xuất gồm cả XUAT_KHAC), tìm theo mã, phân trang; khoảng ngày ngược → 400; id không có → 404 | ✅ Đạt |

**`mod5.phieuNhapXuat.test.js`** › K4 · Toàn vẹn kho

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 154 | mọi mặt hàng: tồn kho = tồn sau ở dòng thẻ kho cuối cùng; không mã nào tồn âm | ✅ Đạt |

**`mod5.phieuNhapXuat.test.js`** › Phân quyền MOD-5 phiếu nhập / xuất (K7)

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 155 | Quản đốc xem được nhưng không lập; QA/QC không xem, không lập; chưa đăng nhập → 401 | ✅ Đạt |

**`mod5.xoaPhieuDeNghi.test.js`** › US-QD-06 · Xoá phiếu đề nghị chưa duyệt

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 156 | Quản trị xoá được phiếu người khác lập | ✅ Đạt |
| 157 | tổ trưởng xoá được phiếu mình lập; phiếu tổ khác → 403 | ✅ Đạt |
| 158 | phiếu không tồn tại → 404 | ✅ Đạt |

**`mod6.baoCao.test.js`** › US-CH-03 · Tra cứu tồn kho, thẻ kho và báo cáo nhập – xuất – tồn

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 159 | F6.2 · thẻ kho lọc theo ngày chứng từ, phân trang, theo ô tồn; mã không có → 404 | ✅ Đạt |
| 160 | F6.3 · bỏ mã không có số liệu gì trong kỳ | ✅ Đạt |
| 161 | F6.1 · mã chưa từng nhập vẫn hiện (tồn 0); đánh dấu dưới tồn tối thiểu; lọc loại; phân trang | ✅ Đạt |

**`mod6.baoCao.test.js`** › K4 · Báo cáo khớp tồn kho trên TOÀN CSDL

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 162 | báo cáo từ đầu tới hôm nay: tồn cuối kỳ = TonKho.soLuong của mọi mặt hàng; không mã nào có tồn mà thiếu trong báo cáo | ✅ Đạt |

**`mod6.baoCao.test.js`** › Dashboard + phân quyền

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 163 | trang chủ: top 10 tồn, đếm dưới tồn tối thiểu (kể cả mã chưa từng nhập), kế hoạch / lệnh theo trạng thái, chất lượng | ✅ Đạt |
| 164 | 4 vai trò văn phòng xem được báo cáo và trang chủ; tổ trưởng → 403 (Q3); chưa đăng nhập → 401 | ✅ Đạt |

**`mod7.importKiemKe.test.js`** › Đọc số từ file

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 165 | số Excel, chuỗi số, dấu phẩy thập phân kiểu Việt đều đọc được; làm tròn 4 số lẻ | ✅ Đạt |
| 166 | chặn "15.000" (dấu chấm hàng nghìn), chữ, số âm, 0 khi cần dương, ô trống khi bắt buộc | ✅ Đạt |

**`nen.test.js`** › M1 · Kết nối SQL Server

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 167 | kết nối đúng CSDL kiểm thử bằng login riêng của ứng dụng | ✅ Đạt |
| 168 | ngày giờ không lệch 7 tiếng giữa ứng dụng và SYSDATETIME() của CSDL | ✅ Đạt |
| 169 | tiếng Việt có dấu giữ nguyên khi ghi và đọc | ✅ Đạt |
| 170 | DECIMAL(18,4) giữ đủ 4 số lẻ | ✅ Đạt |

**`nen.test.js`** › M1 · Sinh mã chứng từ (sp_SinhMa)

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 171 | mã đúng dạng tiền tố + số, hai lần gọi không trùng | ✅ Đạt |
| 172 | loại mã lạ → 400 kèm câu tiếng Việt từ thủ tục | ✅ Đạt |

**`nen.test.js`** › M1 · Ràng buộc của CSDL được chuyển thành lỗi 400 (lớp chặn cuối — K5)

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 173 | trùng mã hàng hoá | ✅ Đạt |
| 174 | tồn kho âm | ✅ Đạt |
| 175 | khoá ngoại tới mặt hàng không tồn tại | ✅ Đạt |

**`nen.test.js`** › M1 · API nền

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 176 | GET /api/health → 200 khi CSDL trả lời | ✅ Đạt |
| 177 | đường dẫn không có → 404 dạng JSON | ✅ Đạt |
| 178 | thân request không phải JSON hợp lệ → 400 | ✅ Đạt |
| 179 | gọi từ nguồn lạ (CORS) → 403 | ✅ Đạt |

**`nen.test.js`** › M1 · Model Sequelize khớp bảng trong schema.sql

| # | Ca kiểm thử | Thực tế |
|---:|---|---|
| 180 | mọi model đã đăng ký có đúng tên bảng và đúng cột | ✅ Đạt |

## 4. Kiểm thử ràng buộc CSDL (`test_schema.sql`)

Mỗi ca chạy một câu lệnh SQL trực tiếp (bỏ qua backend). *Phải chặn* = đạt khi CSDL báo lỗi;
*phải cho* = đạt khi KHÔNG lỗi. Toàn bộ chạy trong một transaction và ROLLBACK ở cuối.

| # | Ca kiểm thử | Mong đợi | Ràng buộc / lỗi CSDL trả về | Thực tế |
|---:|---|---|---|---|
| 1 | Vai trò ngoài danh sách | Phải chặn | CK_NguoiDung_vaiTro | ✅ Đạt |
| 2 | Trùng mã hàng hoá | Phải chặn | UQ_HangHoa_ma | ✅ Đạt |
| 3 | Tồn kho âm | Phải chặn | CK_TonKho_khongAm | ✅ Đạt |
| 4 | Thẻ kho sai tính liên hoàn (xuất 10 mà tồn sau không giảm 10) | Phải chặn | CK_TheKho_lienHoan | ✅ Đạt |
| 5 | Thẻ kho đúng liên hoàn | Phải cho | — | ✅ Đạt |
| 6 | Định mức BOM = 0 | Phải chặn | CK_BOMCT_soLuong | ✅ Đạt |
| 7 | Hao hụt 150% | Phải chặn | CK_BOMCT_haoHut | ✅ Đạt |
| 8 | BOM hiệu lực thứ 2 cho cùng thành phẩm | Phải chặn | UX_BOM_MotBanHieuLuc | ✅ Đạt |
| 9 | BOM cũ đã ngừng → được giữ thêm | Phải cho | — | ✅ Đạt |
| 10 | Dòng cấu hình công ty thứ 2 | Phải chặn | CK_CauHinh_singleton | ✅ Đạt |
| 11 | QC đầu vào gắn lệnh SX | Phải chặn | CK_QC_lenhChiDauRa | ✅ Đạt |
| 12 | QC đầu ra gắn lệnh SX | Phải cho | — | ✅ Đạt |
| 13 | QC xuất kho thiếu phiếu đề nghị | Phải chặn | CK_QC_xuatKhoCanPDN | ✅ Đạt |
| 14 | QC hàng trả lại kiểm xác suất | Phải chặn | CK_QC_traLaiToanBo | ✅ Đạt |
| 15 | Dòng QC: số lỗi ≠ sửa lại + huỷ + trả NCC | Phải chặn | CK_QCCT_soLuongLoi | ✅ Đạt |
| 16 | Phiếu trả lại SX thiếu phiếu xuất gốc | Phải chặn | CK_PDN_traLaiBatBuoc | ✅ Đạt |
| 17 | Phiếu trả lại SX thiếu lý do | Phải chặn | CK_PDN_traLaiBatBuoc | ✅ Đạt |
| 18 | Phiếu trả lại SX hợp lệ | Phải cho | — | ✅ Đạt |
| 19 | Phiếu xuất bán lại gắn phiếu xuất gốc | Phải chặn | CK_PDN_xuatGoc | ✅ Đạt |
| 20 | Xoá hàng hoá đang dùng trong BOM / tồn kho | Phải chặn | FK_KHSXNC_HH | ✅ Đạt |
| 21 | Xoá BOM → dòng chi tiết tự xoá theo (ON DELETE CASCADE) | Phải cho | — | ✅ Đạt |
| 22 | Kết quả kịch bản tồn khả dụng: KH2 phải mua thêm 88 kg keo | Phải cho | Thực tế: 88.0000 | ✅ Đạt |
| 23 | Chống vòng lặp: tạo BOM vòng tròn Phôi 135 → Lưng ghế 135 → Phôi 135 ... | Phải cho | Trả về 8 dòng | ✅ Đạt |
| 24 | Làm tròn: ĐVT rời rạc làm tròn LÊN, ĐVT đo lường giữ số lẻ | Phải cho | — | ✅ Đạt |
| 25 | Hồi quy lỗi 2026-10-05: bảng hiển thị của KH1 (cấp 1) KHÔNG có keo, nhưng keo vẫn bị giữ chỗ | Phải cho | Dòng keo trong bảng hiển thị: 0, đã cam kết: 408.0000 | ✅ Đạt |
| 26 | Chế độ cấp 1: kho có 120 phôi, KH1 đã giữ 100 → lập thêm 50 lưng ghế 90 phải làm thêm 30 phôi | Phải cho | Thực tế: 30.0000 | ✅ Đạt |
| 27 | Phôi 135 (4) thêm vật tư Lưng ghế 135 (2) — mà Lưng ghế 135 đã chứa Phôi 135 → vòng 2 bước | Phải chặn | GT03-DEMO2 → GT01-10014 → GT03-DEMO2 | ✅ Đạt |
| 28 | Sản phẩm tự chứa chính nó | Phải chặn | GT01-10014 → GT01-10014 | ✅ Đạt |
| 29 | Vòng 3 bước: Keo (5) thêm Lưng ghế 90 (1) — Lưng ghế 90 → Phôi 90 → Keo | Phải chặn | GT05-50001 → GT01-10004 → GT03-50001 → GT05-50001 | ✅ Đạt |
| 30 | Không báo nhầm: vật tư dùng chung ở nhiều BOM (Keo) không phải là vòng | Phải cho | — | ✅ Đạt |
| 31 | Hai lần gọi liên tiếp → hai mã liên tiếp, đúng định dạng PDNX-dddd | Phải cho | PDNX-0049, PDNX-0050 | ✅ Đạt |
| 32 | Xoá chứng từ rồi tạo mới → KHÔNG trùng mã đã xoá (lỗi của cách "đếm + 1") | Phải cho | Đã xoá KHSX-024, mới KHSX-025 | ✅ Đạt |
| 33 | Loại mã không khai báo → báo lỗi, không sinh bừa | Phải chặn | Loại mã không có trong DanhMucMa | ✅ Đạt |
| 34 | Đồng bộ sau khi chuyển dữ liệu cũ: đã có PDXB-0957 → mã kế tiếp phải là PDXB-0958 | Phải cho | Thực tế: PDXB-0958 | ✅ Đạt |
| 35 | Đơn giá âm bị chặn | Phải chặn | CK_PDNCT_khongAm | ✅ Đạt |
| 36 | Dòng phiếu xuất không ghi đơn giá → mặc định 0 (xuất theo giá bình quân) | Phải cho | — | ✅ Đạt |
| 37 | Loại cũ 'KHAC' (mơ hồ nhập hay xuất) không còn hợp lệ | Phải chặn | CK_PNX_loai | ✅ Đạt |
| 38 | Nhập khác / xuất khác là hai loại riêng | Phải cho | — | ✅ Đạt |
| 39 | Xoá tổ đang được kế hoạch / lệnh / mặt hàng dùng → CSDL chặn (trước đây lưu tên: xoá được, chứng từ cũ trỏ vào tên không còn) | Phải chặn | FK_Lenh_To | ✅ Đạt |
| 40 | Kế hoạch trỏ tới tổ không tồn tại → chặn | Phải chặn | FK_KHSX_To | ✅ Đạt |
| 41 | Phiếu xuất NVL không ghi tổ nhận hàng → chặn (CK_PDN_toBatBuoc) | Phải chặn | CK_PDN_toBatBuoc | ✅ Đạt |
| 42 | Điều chuyển: thiếu kho nhập / kho nhập trùng kho xuất → chặn (CK_PDN_khoNhap) | Phải chặn | CK_PDN_khoNhap | ✅ Đạt |
| 43 | Điều chuyển sang kho khác → cho | Phải cho | — | ✅ Đạt |
| 44 | Tổ trưởng không gắn tổ → chặn (CK_NguoiDung_toTruong) | Phải chặn | CK_NguoiDung_toTruong | ✅ Đạt |
| 45 | Vai trò khác mà gắn tổ → chặn (tổ chỉ dùng để giới hạn phạm vi của tổ trưởng) | Phải chặn | CK_NguoiDung_toTruong | ✅ Đạt |
| 46 | Tổ trưởng gắn đúng một tổ → cho | Phải cho | — | ✅ Đạt |
| 47 | Xoá tổ đang có tổ trưởng → chặn (FK_NguoiDung_To) | Phải chặn | FK_NguoiDung_To | ✅ Đạt |
| 48 | Phiếu đảo đứng một mình, không trỏ phiếu bị huỷ → chặn (CK_PNX_dao) | Phải chặn | CK_PNX_dao | ✅ Đạt |
| 49 | Phiếu thường (nhập mua) mà trỏ phiếu gốc → chặn (CK_PNX_dao) | Phải chặn | CK_PNX_dao | ✅ Đạt |
| 50 | Phiếu xuất đảo huỷ phiếu nhập PN-DEMO-0001 → cho | Phải cho | — | ✅ Đạt |
| 51 | Huỷ CÙNG phiếu đó lần thứ hai → chặn (UX_PNX_PhieuGoc — hai người bấm Huỷ cùng lúc) | Phải chặn | UX_PNX_PhieuGoc | ✅ Đạt |
| 52 | Phiếu đảo trỏ chính nó → chặn (CK_PNX_khacGoc). Tạo phiếu trước rồi sửa cho nó trỏ về mình: khoá ngoại thoả | Phải chặn | CK_PNX_khacGoc | ✅ Đạt |
