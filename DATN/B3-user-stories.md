# Bước 3 — User Stories & Acceptance Criteria

> Theo khung *"6 bước triển khai dự án phần mềm"* của GVHD: mỗi tác nhân **3–5 story**, mỗi story **100% có AC**
> dạng **Given – When – Then**, tối thiểu 1 luồng chuẩn (happy) + 1 luồng lỗi (error).
>
> **Trạng thái:** ✅ Đủ 4 tác nhân + nhóm story dùng chung — chờ GVHD duyệt.

## Quy ước

- **Mã story:** `US-<nhóm>-<số>` — `CH` dùng chung mọi tác nhân, `AD` Quản trị, `QD` Quản đốc, `TK` Thủ kho, `QC` QA/QC,
  `TT` Tổ trưởng *(thêm 02/11/2026 — trả lời câu hỏi mở 3)*.
- **Truy vết:** mỗi story ghi use case (bảng 4.2 trong `M0-phan-tich-thiet-ke.md`) và API → để Bước 5 (I-P-O) và kiểm thử đối chiếu được.
- **Nguồn AC:** lấy từ code đang chạy thật (`backend/controllers`, `validators`, `routes`, `utils`), câu thông báo lỗi giữ nguyên văn.
- **🔧 Khác bản đang chạy:** AC đánh dấu này là hành vi **bản đồ án sẽ sửa cho đúng** — bản MongoDB hiện tại chưa làm
  hoặc làm sai. Gom ở mục *"Khác biệt so với bản đang chạy"* cuối file để trình bày khi bảo vệ.
- **403 / 401:** gọi API khi chưa đăng nhập → 401; đăng nhập nhưng sai vai trò → 403
  *"Quyền truy cập bị từ chối. Chỉ vai trò … mới được phép."* Áp dụng cho **mọi** story, không nhắc lại từng chỗ.

## Tổng hợp

| Tác nhân | Story riêng | + Dùng chung | Tổng | Số AC |
|---|:-:|:-:|:-:|:-:|
| Quản trị (`ADMIN`) | 7 | 3 | 10 | 32 + 12 |
| Quản đốc (`QUAN_DOC`) | 7 | 3 | 10 | 43 + 12 |
| Thủ kho (`THU_KHO`) | 6 | 3 | 9 | 30 + 12 |
| QA/QC (`QA_QC`) | 5 | 3 | 8 | 23 + 12 |
| Tổ trưởng (`TO_TRUONG`) | 3 | 2 | 5 | 15 + 8 |
| **Cộng (không đếm trùng)** | **28** | **3** | **31** | **155** (68 happy · 87 error) |

> Kiểm tra tự động: cả 31 story đều có ≥ 1 AC happy **và** ≥ 1 AC error (đúng yêu cầu "100% đầy đủ AC").
>
> *04/11/2026 — bổ sung sửa / xoá theo yêu cầu SV:* US-AD-06 (huỷ phiếu kho bằng phiếu đảo), US-QC-05 (nháp / sửa / xoá phiếu QC),
> US-QD-04 AC5–AC7 (sửa lệnh), US-QD-06 AC7–AC9 (xoá phiếu đề nghị chờ duyệt) — +2 story, +16 AC.

> Quản trị được làm mọi chức năng của các vai trò khác; bảng chỉ đếm story **riêng** của từng vai trò.
> Tổ trưởng chỉ dùng chung US-CH-01, CH-02 — **không** xem tồn kho / báo cáo (US-CH-03).

---

## Nhóm dùng chung (mọi tác nhân)

> US-CH-03 (tồn kho, báo cáo) chỉ áp dụng cho 4 vai trò văn phòng — tổ trưởng chỉ thấy dữ liệu của tổ mình (US-TT-02 AC4).

### US-CH-01 · Đăng nhập
*Use case: UC01 · API: `POST /api/auth/login`*

> **Là** nhân viên của xưởng, **tôi muốn** đăng nhập bằng email và mật khẩu,
> **để** chỉ thấy và chỉ làm được đúng những chức năng của vai trò mình.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** tài khoản *thukho@giathai.vn* đang *Hoạt động*; **When** nhập đúng email + mật khẩu, bấm **Đăng nhập**; **Then** hệ thống cấp token phiên làm việc, chuyển vào trang chính, thanh menu chỉ hiện các mục của vai trò *Thủ kho*. |
| AC2 | Error | **Given** màn hình đăng nhập; **When** nhập sai mật khẩu **hoặc** email không tồn tại; **Then** cùng một thông báo *"Email hoặc mật khẩu không hợp lệ"* — không tiết lộ email có tồn tại hay không. |
| AC3 | Error | **Given** tài khoản đã bị Quản trị khoá; **When** nhập đúng email + mật khẩu; **Then** từ chối: *"Tài khoản của bạn đã bị khóa"*. |
| AC4 | Error | **Given** cùng một máy gửi quá 100 lần đăng nhập trong 15 phút; **When** gửi lần tiếp theo; **Then** hệ thống tạm chặn, báo *"Đăng nhập quá nhiều lần, vui lòng thử lại sau."* 🔧 *(bản đang chạy ghi không dấu)*. |
| AC5 | Error | **Given** người dùng đang trong phiên làm việc, token hết hạn hoặc tài khoản vừa bị khoá; **When** thao tác bất kỳ gọi tới máy chủ; **Then** máy chủ trả 401, giao diện **tự đăng xuất** và đưa về trang đăng nhập (không để trang trắng). |

### US-CH-02 · Đổi mật khẩu và cập nhật họ tên
*Use case: UC01 · API: `PUT /api/auth/doi-mat-khau`, `PUT /api/auth/profile`*

> **Là** nhân viên, **tôi muốn** tự đổi mật khẩu của mình,
> **để** không phải dùng mãi mật khẩu do Quản trị cấp ban đầu.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** đã đăng nhập; **When** nhập đúng mật khẩu cũ và mật khẩu mới ≥ 6 ký tự; **Then** báo *"Đổi mật khẩu thành công"*, mật khẩu mới được **băm bcrypt** trước khi lưu. |
| AC2 | Error | **Given** đã đăng nhập; **When** mật khẩu cũ sai; **Then** báo *"Mật khẩu cũ không đúng"*, không đổi. |
| AC3 | Error | **Given** đã đăng nhập; **When** mật khẩu mới < 6 ký tự, hoặc để trống ô nào; **Then** báo *"Mật khẩu mới phải có ít nhất 6 ký tự"* / *"Vui lòng nhập mật khẩu cũ và mật khẩu mới"*. |

### US-CH-03 · Tra cứu tồn kho, thẻ kho và báo cáo nhập – xuất – tồn
*Use case: UC14 · API: `GET /api/tonkho`, `GET /api/tonkho/lichsu`, `GET /api/tonkho/baocao`*

> **Là** nhân viên bất kỳ, **tôi muốn** xem tồn kho hiện tại, lịch sử biến động của từng mã và báo cáo nhập – xuất – tồn theo kỳ,
> **để** trả lời ngay câu "còn bao nhiêu, đi đâu rồi" mà không phải hỏi thủ kho.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** mã *VT-001* có 4 giao dịch trong tháng; **When** mở thẻ kho của *VT-001*; **Then** hiện đủ 4 dòng theo thời gian, mỗi dòng có tồn trước, số giao dịch, tồn sau, phiếu tham chiếu, người thực hiện — **tồn sau dòng trước = tồn trước dòng sau**. |
| AC2 | Happy | **Given** kỳ 01/09 – 30/09; **When** xem báo cáo NXT; **Then** mỗi mã có tồn đầu + nhập − xuất = tồn cuối; **hàng ở khu cách ly không bị tính vào** tồn đầu / cuối kỳ. |
| AC3 | Happy | **Given** mã có hàng cách ly; **When** xem tồn kho; **Then** hiện tách **tồn thường** (xuất được) và **tồn cách ly** (không xuất được). |
| AC4 | Error 🔧 | **Given** màn hình báo cáo; **When** chọn *từ ngày* sau *đến ngày*, hoặc ngày sai định dạng; **Then** báo *"Khoảng thời gian không hợp lệ"*, không chạy truy vấn. |

---

## Tác nhân: Quản trị hệ thống (`ADMIN`)

### US-AD-01 · Tạo tài khoản và gán vai trò
*Use case: UC02 · API: `POST /api/auth/register`, `PUT /api/auth/users/:id`, `GET /api/auth/users`*

> **Là** Quản trị, **tôi muốn** tạo tài khoản cho từng nhân viên và gán đúng một vai trò,
> **để** mỗi người chỉ làm được phần việc của mình (xưởng không cho tự đăng ký).

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** email *qc2@giathai.vn* chưa có trong hệ thống; **When** Quản trị nhập họ tên, email, mật khẩu ban đầu ≥ 6 ký tự, chọn vai trò *QA/QC*, bấm **Tạo**; **Then** tài khoản được tạo trạng thái *Hoạt động*, mật khẩu lưu dạng băm, danh sách tài khoản **không bao giờ** trả về mật khẩu. |
| AC2 | Error | **Given** email đã có người dùng; **When** tạo tài khoản trùng email; **Then** báo *"Email đã tồn tại"*. |
| AC3 | Error | **Given** form tạo tài khoản; **When** email sai định dạng, họ tên trống hoặc mật khẩu < 6 ký tự; **Then** báo lỗi dữ liệu, không tạo. |
| AC4 | Error | **Given** người đăng nhập là *Thủ kho*; **When** gọi chức năng tạo tài khoản; **Then** 403 *"Chỉ Admin mới có quyền thực hiện hành động này"*. |
| AC5 | Happy | **Given** tổ *Composite* đang dùng; **When** Quản trị tạo tài khoản vai trò *Tổ trưởng* và chọn tổ *Composite*; **Then** tài khoản gắn với tổ đó, đăng nhập thấy tên tổ trên đầu trang và chỉ có menu *Tiến độ tổ*, *Phiếu đề nghị*; tổ đang có tổ trưởng thì không xoá được (*"… đang được sử dụng (1 tài khoản tổ trưởng) …"*). |
| AC6 | Error | **Given** form tài khoản; **When** chọn vai trò *Tổ trưởng* mà không chọn tổ (tạo mới hoặc đổi vai trò); **Then** báo *"Tài khoản tổ trưởng phải chọn tổ sản xuất"*, không lưu. Vai trò khác gửi kèm tổ → không gắn; đổi tổ trưởng sang vai trò khác → tự bỏ gắn tổ. |

### US-AD-02 · Khoá / mở khoá tài khoản
*Use case: UC02 · API: `PUT /api/auth/users/:id/status`*

> **Là** Quản trị, **tôi muốn** khoá ngay tài khoản của nhân viên nghỉ việc,
> **để** người đó không còn truy cập dữ liệu xưởng — nhưng vẫn giữ lịch sử họ đã làm.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** tài khoản *A* đang *Hoạt động*; **When** Quản trị bấm **Khoá**; **Then** báo *"Đã Khóa tài khoản thành công"*; từ request kế tiếp, mọi thao tác của *A* đều bị từ chối 401 (kể cả token cũ chưa hết hạn), các phiếu *A* đã lập vẫn giữ nguyên tên người lập. |
| AC2 | Happy | **Given** *A* đang bị khoá; **When** bấm **Mở khoá**; **Then** *A* đăng nhập lại được bình thường. |
| AC3 | Error | **Given** Quản trị đang đăng nhập; **When** tự khoá tài khoản của chính mình; **Then** từ chối: *"Bạn không thể tự khóa tài khoản của chính mình"* (tránh khoá mất quản trị viên cuối cùng). |

### US-AD-03 · Duyệt / từ chối kế hoạch sản xuất
*Use case: UC08 · API: `PATCH /api/khsx/:id/status`*

> **Là** Quản trị, **tôi muốn** xem nhu cầu vật tư của kế hoạch rồi duyệt hoặc từ chối,
> **để** chỉ kế hoạch được chấp thuận mới giữ chỗ vật tư và được phát lệnh.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** kế hoạch `KHSX-012` *Chờ duyệt*; **When** Quản trị bấm **Duyệt**; **Then** trạng thái *Đã duyệt*, ghi người duyệt + ngày duyệt; vật tư của kế hoạch tiếp tục bị giữ chỗ khi các kế hoạch sau bóc tách. |
| AC2 | Happy | **Given** kế hoạch *Chờ duyệt*; **When** Quản trị bấm **Huỷ**; **Then** trạng thái *Đã huỷ* và vật tư **thôi bị giữ chỗ** ngay (kế hoạch khác bóc tách lại sẽ thấy tồn khả dụng tăng). |
| AC3 | Error | **Given** người đăng nhập là *Quản đốc*; **When** gọi chức năng duyệt (kể cả gọi thẳng API); **Then** 403. |
| AC4 | Error 🔧 | **Given** kế hoạch đã *Hoàn thành* hoặc *Đã huỷ*; **When** Quản trị đổi sang *Đã duyệt*; **Then** từ chối: *"Không chuyển được từ trạng thái Hoàn thành sang Đã duyệt"* — chỉ cho đi theo sơ đồ trạng thái. |

### US-AD-04 · Quản lý hàng hoá và nhập giá vốn định mức
*Use case: UC04 · API: `POST/PUT/DELETE /api/hanghoa`, `POST /api/hanghoa/import-gia`*

> **Là** Quản trị, **tôi muốn** quản lý danh mục hàng hoá và nhập giá vốn định mức hàng loạt từ file CSV,
> **để** mọi phiếu, BOM, báo giá đều dùng chung một danh mục chuẩn.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** mã *VT-999* chưa có; **When** Quản trị nhập mã, tên, loại (Vật tư / Bán thành phẩm / Thành phẩm), ĐVT (Cái / Bộ / Met / Khác…), bấm **Lưu**; **Then** hàng hoá được tạo. |
| AC2 | Happy | **Given** file CSV 480 dòng `maHangHoa, giaVon`, trong đó 3 mã không tồn tại; **When** chọn **Import giá vốn**; **Then** báo *"Đã cập nhật 477 mã hàng."* và liệt kê 3 mã không tìm thấy. |
| AC3 | Error | **Given** mã *VT-001* đã có; **When** tạo hàng hoá mới mã *VT-001*; **Then** báo *"Mã hàng hoá đã tồn tại"*. |
| AC4 | Error | **Given** *VT-001* đang nằm trong một BOM, hoặc đang còn tồn kho; **When** bấm **Xoá**; **Then** từ chối: *"Không thể xóa: hàng hoá đang được dùng trong BOM"* / *"Không thể xóa: hàng hoá đang có tồn kho. Hãy xuất hết tồn kho trước."* |
| AC5 | Error 🔧 | **Given** file CSV có dòng giá âm hoặc chữ (*"abc"*); **When** import; **Then** các dòng đó được **liệt kê là lỗi** kèm số dòng — không âm thầm bỏ qua; file có dấu phẩy trong ngoặc kép vẫn đọc đúng cột. |

### US-AD-05 · Cấu hình danh mục kho, tổ sản xuất và thông tin công ty
*Use case: UC03 · API: `/api/kho`, `/api/tosanxuat`, `PUT /api/cauhinh`*

> **Là** Quản trị, **tôi muốn** tự khai báo danh sách kho, tổ sản xuất và thông tin công ty,
> **để** các ô chọn trên phiếu và phần đầu phiếu in luôn đúng, không phải nhờ lập trình viên sửa code.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** chưa có kho *KHO-TP*; **When** Quản trị thêm kho *KHO-TP – Kho Thành Phẩm*; **Then** kho này xuất hiện ngay trong ô chọn *Kho xuất / Kho nhập* của phiếu đề nghị. |
| AC2 | Happy | **Given** công ty đổi địa chỉ; **When** Quản trị sửa thông tin công ty và lưu; **Then** mọi phiếu in sau đó dùng địa chỉ mới ở phần đầu phiếu. |
| AC3 | Error | **Given** mã kho / mã tổ đã có; **When** tạo trùng; **Then** báo *"Mã kho đã tồn tại"* / *"Mã tổ đã tồn tại"*. |
| AC4 | Error 🔧 | **Given** kho *KHO-TP* đã có phiếu dùng tới; **When** Quản trị bấm **Xoá**; **Then** từ chối và gợi ý **ngừng sử dụng** thay vì xoá (giữ lịch sử phiếu cũ). |

### US-AD-06 · Huỷ phiếu kho lập sai bằng phiếu đảo
*Use case: UC11 · API: `POST /api/phieunhapxuat/:id/huy` · thêm 04/11/2026 (schema v7)*

> **Là** Quản trị, **tôi muốn** huỷ một phiếu nhập / xuất kho lập sai bằng cách sinh **phiếu đảo** ngược lại đúng số lượng và đơn giá,
> **để** sửa sai mà sổ kho vẫn đủ dấu vết — không xoá hay sửa phiếu đã ghi sổ, tồn kho và giá vốn vẫn khớp thẻ kho.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** *VT-001* tồn 100 cái, giá 10.000 đ; Thủ kho nhập mua thêm 50 cái nhưng gõ sai giá 13.000 đ (tồn 150, bình quân 11.000 đ); **When** Quản trị bấm **Huỷ phiếu**, ghi lý do *Nhập sai đơn giá*; **Then** hệ thống sinh phiếu *Xuất đảo* `PX-xxxx` 50 cái × **13.000 đ** (đúng giá đã nhập) trong một transaction; tồn về **100**, giá trị **1.000.000 đ**, bình quân **10.000 đ** — y như chưa có phiếu sai; danh sách hiện nhãn *Đã huỷ → PX-xxxx* ở phiếu gốc. |
| AC2 | Happy | **Given** phiếu xuất 30 cái theo giá vốn 10.000 đ lập nhầm mã; **When** Quản trị huỷ phiếu đó; **Then** hệ thống sinh phiếu *Nhập đảo* `PN-xxxx` 30 cái × **10.000 đ** (đúng giá vốn lúc xuất) — giá trị quay về kho đúng 300.000 đ, phiếu nhập lập sau phiếu xuất không cản việc huỷ. |
| AC3 | Error | **Given** phiếu đã huỷ bằng `PX-0012`; **When** huỷ lần nữa; **Then** báo *"Phiếu PN-0005 đã được huỷ bằng phiếu PX-0012"*, không sinh thêm phiếu (CSDL chặn lần nữa bằng chỉ mục duy nhất). |
| AC4 | Error | **Given** sau phiếu nhập `PN-0005` đã có phiếu xuất `PX-0013` của cùng mặt hàng; **When** huỷ `PN-0005`; **Then** báo *"[VT-001] …: đã có phiếu xuất PX-0013 sau phiếu PN-0005 — giá vốn của lần xuất đó đã tính cả phiếu này, huỷ sẽ làm sai giá vốn. Hãy lập phiếu điều chỉnh"*, kho không đổi. |
| AC5 | Error | **Given** màn hình huỷ phiếu; **When** để trống lý do; **Then** báo *"Phải ghi lý do huỷ phiếu"*. |
| AC6 | Error | **Given** phiếu kho do hoàn tất phiếu đề nghị `PDNX-0015` sinh ra; **When** huỷ phiếu đó; **Then** báo *"Phiếu PX-0014 sinh từ phiếu đề nghị PDNX-0015 — không huỷ ở đây; hãy lập phiếu đề nghị trả lại / nhập lại"* (giữ đúng hạn mức trả lại của phiếu đề nghị). |

---

### US-AD-07 · Nạp danh mục hàng hoá từ file Excel
*Use case: UC04 · API: `POST /api/hanghoa/import` · thêm 16/11/2026*

> **Là** Quản trị, **tôi muốn** nạp cả danh mục hàng hoá từ một file Excel, **để** không phải gõ tay hàng trăm mã khi khởi tạo hoặc
> cập nhật hàng loạt — và nếu file có chỗ sai thì biết rõ sai ở dòng nào trước khi dữ liệu bị ghi dở dang.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** file mẫu `.xlsx` có 4 dòng mã chưa tồn tại, cột *Loại* ghi tiếng Việt (*Thành phẩm*, *BTP*, *vật tư*), cột *Tổ sản xuất* ghi mã hoặc tên tổ; **When** Quản trị chọn file và bấm **Nạp**; **Then** hệ thống thêm đủ 4 mã, đổi *Loại* về đúng mã loại, gắn đúng tổ, báo *"Đã thêm 4 mã mới, cập nhật 0 mã."*. |
| AC2 | Happy | **Given** mã *VT-001* đã có, tồn tối thiểu 20; **When** nạp file có dòng `vt-001` (viết thường) chỉ điền tên mới và giá vốn 32.500; **Then** cập nhật tên + giá vốn của *VT-001*, **ô để trống giữ giá trị cũ** (ĐVT, tồn tối thiểu), không sinh mã trùng. |
| AC3 | Error | **Given** file 6 dòng, trong đó 5 dòng sai (thiếu tên, loại không hợp lệ, mã lặp lại, giá vốn ghi `15.000`, tổ không có); **When** nạp; **Then** báo *"File có 5 dòng lỗi — chưa ghi dòng nào. Hãy sửa file rồi nạp lại."* kèm bảng **số dòng – mã – lý do**; dòng đúng duy nhất **cũng không được ghi**. |
| AC4 | Error | **Given** file chỉ có dòng tiêu đề; **When** nạp; **Then** báo *"File không có dòng dữ liệu nào"*. Thủ kho gọi thẳng API → **403**. |

---

## Tác nhân: Quản đốc (`QUAN_DOC`)

### US-QD-01 · Khai báo định mức vật tư (BOM) đa cấp
*Use case: UC06 · API: `POST /api/bom`*

> **Là** Quản đốc, **tôi muốn** khai báo mỗi thành phẩm / bán thành phẩm cần những vật tư nào, bao nhiêu, hao hụt bao nhiêu %,
> **để** hệ thống tự tính được nhu cầu vật tư khi lập kế hoạch thay vì tra file Excel.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** thành phẩm *Lưng ghế A* chưa có BOM; **When** Quản đốc chọn *Lưng ghế A*, thêm 2 dòng vật tư (số lượng > 0, hao hụt 0–100 %) rồi bấm **Lưu**; **Then** hệ thống tạo BOM trạng thái *Đang sử dụng* và báo lưu thành công. |
| AC2 | Happy | **Given** *Lưng ghế A* đã có BOM; **When** Quản đốc sửa danh sách vật tư và bấm **Lưu**; **Then** BOM cũ được **thay thế** (mỗi sản phẩm chỉ có một BOM đang dùng), không sinh BOM thứ hai. |
| AC3 | Error | **Given** Quản đốc ở màn hình BOM; **When** chọn một mặt hàng loại *Vật tư* làm sản phẩm; **Then** hệ thống từ chối với thông báo *"Sản phẩm không hợp lệ (phải là Thành phẩm hoặc Bán thành phẩm)"*, không lưu gì. |
| AC4 | Error | **Given** đang nhập dòng vật tư; **When** nhập số lượng ≤ 0, hoặc hao hụt < 0 / > 100, hoặc không có dòng nào; **Then** hệ thống báo lỗi dữ liệu và không lưu. |
| AC5 | Error 🔧 | **Given** *Bán thành phẩm B* là thành phần của *Lưng ghế A*; **When** Quản đốc khai báo BOM của *B* có chứa *A* (hoặc chứa chính *B*); **Then** hệ thống từ chối và chỉ rõ đường vòng, bắt đầu từ sản phẩm đang lưu: *"Định mức tạo vòng lặp: B → A → B"*. |

### US-QD-02 · Bóc tách nhu cầu vật tư theo tồn khả dụng
*Use case: UC07 · API: `POST /api/khsx/boc-tach`*

> **Là** Quản đốc, **tôi muốn** nhập thành phẩm và số lượng định sản xuất để hệ thống tính ra tổng vật tư cần, tồn còn dùng được và lượng phải mua thêm,
> **để** biết trước có đủ vật tư hay không, kể cả khi nhiều kế hoạch chạy song song cùng dùng chung vật tư.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** vật tư *Vải simili* tồn kho 100 m, và một kế hoạch khác đang chờ duyệt / đã duyệt đã giữ chỗ 60 m; **When** Quản đốc chọn thành phẩm cần tổng 70 m vải và bấm **Bóc tách**; **Then** dòng *Vải simili* hiển thị: cần **70** · tồn **100** · đã cam kết **60** · khả dụng **40** · cần mua **30**. |
| AC2 | Happy | **Given** BOM có 2 cấp (thành phẩm → bán thành phẩm → NVL); **When** chọn chế độ *Chỉ cấp 1*; **Then** bảng chỉ dừng ở bán thành phẩm. **When** chọn *Nổ hết*; **Then** bảng đi tới NVL gốc, vật tư dùng chung ở nhiều nhánh được **cộng dồn** thành một dòng. |
| AC3 | Happy | **Given** 3 thành phẩm khác nhau, mỗi cái cần 0,4 m vải và 0,4 cái nẹp; **When** bóc tách; **Then** vải = **1,2 m** (ĐVT đo lường giữ số lẻ), nẹp = **2 cái** (ĐVT đếm làm tròn **lên một lần ở cuối**, không phải 3). |
| AC4 | Happy | **Given** kết quả có cả dòng đủ và dòng thiếu; **When** bảng hiển thị; **Then** các dòng **thiếu nhiều nhất xếp lên đầu**. |
| AC5 | Error | **Given** Quản đốc chưa chọn thành phẩm nào; **When** bấm **Bóc tách**; **Then** hệ thống báo *"Vui lòng chọn ít nhất một thành phẩm để sản xuất"*. Số lượng không phải số nguyên dương → báo lỗi dữ liệu. |
| AC6 | Error | **Given** dữ liệu BOM cũ lỡ có vòng lặp (A → B → A); **When** bóc tách; **Then** hệ thống **dừng nhánh lặp**, vẫn trả kết quả các nhánh còn lại, ghi cảnh báo vào log — không treo máy chủ. |

### US-QD-03 · Lưu và gửi duyệt kế hoạch sản xuất
*Use case: UC07 · API: `POST /api/khsx`, `PUT /api/khsx/:id`, `DELETE /api/khsx/:id`*

> **Là** Quản đốc, **tôi muốn** lưu nháp rồi gửi kế hoạch sản xuất cho Quản trị duyệt,
> **để** vật tư của kế hoạch được giữ chỗ, không bị kế hoạch khác "hứa" trùng.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** đã bóc tách xong; **When** Quản đốc chọn tổ sản xuất và bấm **Gửi duyệt**; **Then** hệ thống cấp mã tự động `KHSX-xxx`, trạng thái *Chờ duyệt*, và **tự bóc tách lại cả hai cấp** ở máy chủ để làm số giữ chỗ (không dùng bảng do trình duyệt gửi lên). |
| AC2 | Happy | **Given** kế hoạch đang *Đang lập* hoặc *Chờ duyệt*; **When** Quản đốc sửa số lượng rồi lưu; **Then** nhu cầu vật tư được tính lại theo số mới. |
| AC3 | Error | **Given** đã bóc tách; **When** bấm lưu mà chưa chọn tổ sản xuất; **Then** báo *"Vui lòng chọn tổ sản xuất"*, không lưu. |
| AC4 | Error | **Given** kế hoạch đã *Đã duyệt* hoặc *Hoàn thành*; **When** Quản đốc sửa hoặc xoá; **Then** từ chối: *"Không thể sửa kế hoạch đã duyệt hoặc hoàn thành"* / *"Không thể xóa kế hoạch đã duyệt hoặc hoàn thành"*. |
| AC5 | Error 🔧 | **Given** Quản đốc đăng nhập; **When** gửi kế hoạch với trạng thái *Đã duyệt* (qua lưu mới hoặc sửa — kể cả gọi thẳng API, bỏ qua giao diện); **Then** hệ thống từ chối **403**: chỉ Quản trị được duyệt. |
| AC6 | Error 🔧 | **Given** đã từng xoá một kế hoạch; **When** lập kế hoạch mới; **Then** mã mới **không trùng** mã đã cấp, lưu thành công. |

### US-QD-04 · Phát lệnh và sửa lệnh sản xuất
*Use case: UC09 · API: `POST /api/lenhsx`, `PUT /api/lenhsx/:id` (sửa — thêm 04/11/2026)*

> **Là** Quản đốc, **tôi muốn** phát lệnh sản xuất cho tổ từ kế hoạch đã duyệt, và sửa lệnh khi tổ chưa bắt đầu làm,
> **để** tổ sản xuất biết phải làm gì, bao nhiêu, hạn khi nào — đổi hạn hay đổi tổ không phải xoá lệnh phát lại.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** kế hoạch `KHSX-012` đã được duyệt; **When** Quản đốc chọn kế hoạch, tổ sản xuất, ngày yêu cầu và bấm **Phát lệnh**; **Then** hệ thống tạo lệnh `LS-xxxx` trạng thái *Chưa thực hiện*, sản phẩm và số lượng lấy theo kế hoạch, ghi người phát lệnh. |
| AC2 | Happy | **Given** đơn gấp không qua kế hoạch; **When** Quản đốc tự nhập sản phẩm + số lượng và phát lệnh; **Then** lệnh được tạo, không gắn kế hoạch. |
| AC3 | Error | **Given** màn hình phát lệnh; **When** bấm **Phát lệnh** mà chưa có sản phẩm nào; **Then** báo *"Cần có ít nhất một sản phẩm"*. |
| AC4 | Error 🔧 | **Given** kế hoạch còn *Đang lập* / *Chờ duyệt*; **When** Quản đốc phát lệnh từ kế hoạch đó; **Then** từ chối: *"Chỉ phát lệnh từ kế hoạch đã duyệt"*. |
| AC5 | Happy | **Given** lệnh `LS-0021` phát từ kế hoạch, *Chưa thực hiện*; **When** Quản đốc bấm **Sửa**, đổi ngày yêu cầu, tổ, ghi chú và lưu; **Then** lệnh được cập nhật; sản phẩm và số lượng **giữ đúng theo kế hoạch** (gửi danh sách sản phẩm khác bị từ chối). |
| AC6 | Happy | **Given** lệnh độc lập (đơn gấp) *Chưa thực hiện*, chưa có phiếu QC; **When** đổi sản phẩm / số lượng; **Then** dòng sản phẩm được thay toàn bộ, số đã làm = 0. |
| AC7 | Error | **Given** lệnh đã báo tiến độ (*Đang thực hiện*); **When** sửa lệnh; **Then** báo *"Lệnh LS-0021 đã bắt đầu thực hiện — chỉ sửa được lệnh chưa thực hiện"*, lệnh không đổi. |

### US-QD-05 · Cập nhật tiến độ sản xuất
*Use case: UC09 · API: `PATCH /api/lenhsx/:id/tiendo`, `PATCH /api/lenhsx/:id/trangthai`*

> **Là** Quản đốc, **tôi muốn** ghi số lượng tổ đã làm được của từng lệnh,
> **để** theo dõi tiến độ và báo cho QC biết khi nào có hàng để nghiệm thu.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** lệnh yêu cầu 30 cái, trạng thái *Chưa thực hiện*; **When** Quản đốc nhập đã làm 12; **Then** lệnh chuyển *Đang thực hiện*. |
| AC2 | Happy | **Given** lệnh đang thực hiện; **When** nhập đã làm đủ 30; **Then** lệnh chuyển **Chờ QC** — **không** tự hoàn thành; lệnh chỉ hoàn thành khi QC kết luận đủ (đạt + huỷ ≥ đã làm). |
| AC3 | Error | **Given** lệnh *Chờ QC*, QC mới kết luận 20/30; **When** Quản đốc tự bấm **Hoàn thành**; **Then** từ chối: *"Chưa thể hoàn thành: còn hàng chưa có kết luận QC. Hãy nhập phiếu kiểm định đầu ra cho lệnh này."* |
| AC4 | Error | **Given** lệnh đã *Hoàn thành* hoặc *Đã huỷ*; **When** cập nhật tiến độ; **Then** báo *"Không thể cập nhật lệnh đã hoàn thành hoặc bị hủy"*. |
| AC5 | Error 🔧 | **Given** lệnh yêu cầu 30; **When** nhập đã làm là số âm hoặc lớn hơn 30; **Then** báo *"Số lượng đã làm phải từ 0 đến số lượng yêu cầu"*, không lưu (bản đang chạy **âm thầm cắt về 30**, người dùng không biết). |

### US-QD-06 · Đề nghị xuất NVL và trả lại NVL lỗi
*Use case: UC12 · API: `POST /api/phieudenghi`, `PUT /api/phieudenghi/:id`, `DELETE /api/phieudenghi/:id` (xoá — thêm 04/11/2026)*

> **Là** Quản đốc, **tôi muốn** lập phiếu đề nghị xuất NVL cho tổ, và khi tổ phát hiện NVL lỗi thì lập phiếu trả lại gắn với đúng phiếu đã xuất,
> **để** kho biết xuất gì cho ai, và hàng lỗi không bị nhập lẫn vào hàng tốt.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** tổ *May 1* cần 50 m vải; **When** Quản đốc lập phiếu *Xuất NVL*, chọn bộ phận, kho xuất, thêm dòng hàng, bấm **Lưu**; **Then** phiếu có mã `PDNX-xxxx`, trạng thái *Chờ duyệt*, chưa động tới tồn kho. |
| AC2 | Happy | **Given** phiếu `PDNX-0012` đã xuất 50 m vải (*Hoàn thành*); **When** lập phiếu *Trả lại SX* chọn phiếu gốc `PDNX-0012`, trả 8 m, ghi lý do *"Vải loang màu"*; **Then** phiếu `PDTL-xxxx` *Chờ duyệt* được tạo, nối với phiếu gốc. |
| AC3 | Error | **Given** màn hình lập phiếu; **When** lưu phiếu không có dòng hàng nào; **Then** báo *"Danh sách hàng không được để trống"*. |
| AC4 | Error | **Given** phiếu trả lại; **When** để trống lý do; **Then** báo *"Phiếu trả lại phải ghi lý do / mô tả lỗi"*. |
| AC5 | Error | **Given** `PDNX-0012` đã xuất 50 m, đã/đang trả 45 m; **When** lập phiếu trả thêm 8 m; **Then** từ chối: *"[VT-001] Vải simili: trả 8 vượt số còn trả được 5 (đã xuất 50, đã/đang trả 45)"*. |
| AC6 | Error | **Given** phiếu gốc chưa hoàn tất xuất kho; **When** lập phiếu trả lại từ phiếu đó; **Then** báo *"Phiếu PDNX-0012 chưa hoàn tất xuất kho — chưa có hàng để trả lại"*. |
| AC7 | Happy | **Given** Quản đốc vừa lập nhầm `PDNX-0020`, phiếu còn *Chờ duyệt*; **When** bấm **Xoá**; **Then** phiếu và dòng hàng bị xoá hẳn, tồn kho không đổi; mã `PDNX-0020` **không cấp lại** cho phiếu sau. |
| AC8 | Error | **Given** phiếu đã được duyệt (hoặc đã bị từ chối); **When** xoá; **Then** báo *"Phiếu PDNX-0020 không còn chờ duyệt — phiếu đã duyệt / từ chối giữ lại làm chứng từ, không xoá được"*. |
| AC9 | Error | **Given** phiếu do Quản đốc lập; **When** Thủ kho bấm xoá; **Then** từ chối *"Chỉ người lập phiếu hoặc Quản trị được xoá phiếu đề nghị"* — Thủ kho bỏ phiếu bằng **Từ chối** (có ghi lý do). |

---

### US-QD-07 · Nạp định mức BOM từ file Excel
*Use case: UC05 · API: `POST /api/bom/import` · thêm 16/11/2026*

> **Là** Quản đốc, **tôi muốn** nạp định mức của nhiều sản phẩm từ một file Excel (mỗi dòng một vật tư), **để** đưa nhanh bộ định mức
> đang quản lý bằng Excel vào hệ thống mà vẫn được kiểm tra đủ như khi khai báo từng định mức.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** file có 3 dòng: thành phẩm *TP1* gồm phôi *BTP1* × 1 và vải × 1,2 (hao hụt 5 %), phôi *BTP1* gồm keo × 2,5; **When** nạp; **Then** tạo 2 định mức, báo *"Đã thêm 2 định mức mới, thay thế 0 định mức."*; bóc tách 10 *TP1* ra đúng **12,6** vải và **25** keo. |
| AC2 | Happy | **Given** *BTP1* đã có định mức; **When** nạp file có 2 dòng cùng *BTP1* – keo (1 và 0,5, cùng hao hụt); **Then** định mức cũ bị **thay thế toàn bộ**, hai dòng cùng vật tư **cộng dồn** thành 1,5. |
| AC3 | Error | **Given** file có dòng mã vật tư không tồn tại, dòng sản phẩm là *Vật tư*, dòng số lượng 0, dòng sản phẩm tự chứa chính nó; **When** nạp; **Then** báo *"File có 4 dòng lỗi — chưa ghi định mức nào. Hãy sửa file rồi nạp lại."* kèm số dòng và lý do; số dòng định mức trong CSDL không đổi. |
| AC4 | Error | **Given** *TP1* đang chứa *BTP1*; **When** nạp file khai *BTP1* chứa *TP1*; **Then** báo dòng đó *"Định mức tạo vòng lặp: …"*, định mức cũ của *BTP1* còn nguyên. |
| AC5 | Error | **Given** Thủ kho hoặc QC; **When** gọi API nạp định mức; **Then** **403**. |

---

## Tác nhân: Thủ kho (`THU_KHO`)

### US-TK-01 · Nhập mua có đơn giá — tính giá vốn bình quân
*Use case: UC11 · API: `POST /api/phieunhapxuat` (loại `NHAP_MUA`)*

> **Là** Thủ kho, **tôi muốn** lập phiếu nhập mua ghi rõ số lượng và đơn giá từng dòng,
> **để** hệ thống tự cộng tồn và tính lại **giá vốn bình quân gia quyền** — có giá vốn thì mới tính được giá thành.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** *VT-001* đang tồn 100 cái, giá vốn bình quân 10.000 đ (giá trị 1.000.000 đ); **When** nhập mua 50 cái giá 13.000 đ; **Then** tồn = **150**, giá trị = **1.650.000 đ**, giá vốn bình quân = **11.000 đ**; thẻ kho ghi 1 dòng *Nhập* tồn trước 100 → tồn sau 150, đơn giá vốn 13.000. |
| AC2 | Happy | **Given** phiếu có 3 dòng hàng; **When** bấm **Lưu**; **Then** cả 3 dòng cùng được ghi trong **một giao dịch** (transaction) — tồn kho, thẻ kho và phiếu khớp nhau; mã phiếu tự sinh. |
| AC3 | Error | **Given** phiếu nhập mua; **When** một dòng để đơn giá 0 hoặc trống; **Then** báo *"Phiếu nhập mua bắt buộc nhập đơn giá lớn hơn 0"*, không ghi dòng nào. |
| AC4 | Error | **Given** phiếu; **When** số lượng ≤ 0 hoặc danh sách hàng trống; **Then** báo *"Số lượng phải lớn hơn 0"* / *"Danh sách hàng hóa không được để trống"*. |

### US-TK-02 · Xuất kho trực tiếp
*Use case: UC11 · API: `POST /api/phieunhapxuat` (loại `XUAT_SAN_XUAT`, `XUAT_BAN`, `XUAT_KHAC`)*

> **Là** Thủ kho, **tôi muốn** lập phiếu xuất kho và hệ thống tự trừ tồn theo giá vốn hiện hành,
> **để** tồn kho trên máy luôn khớp với hàng thật trên kệ.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** *VT-001* tồn 150 cái, giá vốn bình quân 11.000 đ; **When** xuất 30 cái; **Then** tồn = **120**, giá trị = **1.320.000 đ**, giá vốn bình quân **giữ nguyên 11.000 đ**; thẻ kho ghi dòng *Xuất* thành tiền 330.000 đ. |
| AC2 | Happy | **Given** tồn còn 120; **When** xuất hết 120; **Then** tồn = 0 và giá trị tồn = **0 đ tròn** (không đọng số lẻ do làm tròn). |
| AC3 | Error | **Given** phiếu xuất 3 dòng, dòng thứ 2 *VT-002* chỉ còn 5 mà cần 8; **When** bấm **Lưu**; **Then** báo *"Hàng hoá [VT-002] … không đủ tồn kho (Hiện có: 5, Cần: 8)"* và **huỷ toàn bộ** — dòng 1 cũng không bị trừ. |
| AC4 | Error | **Given** Thủ kho lập phiếu; **When** chọn loại phiếu do hệ thống tự sinh (*Nhập trả lại*, *Giải phóng cách ly*, *Xuất huỷ*, *Xuất trả NCC*); **Then** báo *"Loại phiếu không hợp lệ"* — các loại này chỉ sinh ra từ phiếu đề nghị / phiếu QC. |

### US-TK-03 · Duyệt / từ chối phiếu đề nghị
*Use case: UC13 · API: `PUT /api/phieudenghi/:id/duyet`, `PUT /api/phieudenghi/:id/tuchoi`*

> **Là** Thủ kho, **tôi muốn** xem phiếu đề nghị, ghi số thực xuất từng dòng rồi duyệt, hoặc từ chối kèm lý do,
> **để** chỉ xuất đúng lượng kho thực có và có người chịu trách nhiệm cho mỗi phiếu.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** `PDNX-0015` *Chờ duyệt* đề nghị 50 m vải, kho chỉ cắt được 45 m; **When** Thủ kho ghi thực xuất 45 rồi bấm **Duyệt**; **Then** phiếu *Đã duyệt*, ghi người duyệt + ngày duyệt; **tồn kho chưa đổi** (chỉ đổi khi hoàn tất). |
| AC2 | Happy | **Given** phiếu *Chờ duyệt*; **When** bấm **Từ chối**, ghi lý do; **Then** phiếu *Từ chối*, không bao giờ động tới kho, không tính vào hạn mức trả lại / xuất bù. |
| AC3 | Error | **Given** phiếu đã *Đã duyệt* hoặc *Hoàn thành*; **When** bấm **Duyệt** lần nữa; **Then** báo *"Phiếu không ở trạng thái chờ duyệt"*. |
| AC4 | Error | **Given** phiếu đã *Hoàn thành*; **When** bấm **Từ chối**; **Then** báo *"Không thể từ chối phiếu đã hoàn thành"*. |
| AC5 | Error 🔧 | **Given** người đăng nhập là *QA/QC* hoặc *Quản đốc*; **When** gọi chức năng duyệt / từ chối / hoàn tất (kể cả gọi thẳng API); **Then** 403. |

### US-TK-04 · Hoàn tất phiếu đề nghị — ghi kho
*Use case: UC13 · API: `PUT /api/phieudenghi/:id/hoantat`*

> **Là** Thủ kho, **tôi muốn** bấm *Hoàn tất* sau khi giao hàng để hệ thống tự trừ / cộng kho và in phiếu A4,
> **để** không phải lập thêm phiếu kho bằng tay cho mỗi phiếu đề nghị.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** `PDNX-0015` *Đã duyệt*, thực xuất 45 m; **When** bấm **Hoàn tất**; **Then** trong **một transaction**: trừ 45 m theo giá vốn bình quân, ghi thẻ kho, tự sinh phiếu kho tham chiếu `PDNX-0015` → phiếu *Hoàn thành*, in được A4 (đầu phiếu lấy từ cấu hình công ty, ≥ 10 dòng, 4 ô ký). |
| AC2 | Happy | **Given** dòng chưa ghi thực xuất (= 0); **When** hoàn tất; **Then** dùng **số đề nghị** của dòng đó. |
| AC3 | Error | **Given** phiếu 3 dòng, dòng 3 thiếu tồn; **When** hoàn tất; **Then** báo *"Hàng hoá [VT-003] … không đủ tồn kho (Hiện có: …, Cần: …)"*, **rollback toàn bộ**, phiếu vẫn *Đã duyệt*. |
| AC4 | Error | **Given** phiếu *Chờ duyệt* / đã *Hoàn thành*; **When** hoàn tất; **Then** báo *"Chỉ hoàn tất được phiếu đã duyệt"* / *"Phiếu đã hoàn tất"* — bấm hai lần không trừ kho hai lần. |
| AC5 | Error 🔧 | **Given** phiếu đã *Đã duyệt*; **When** người lập sửa số lượng; **Then** từ chối: *"Chỉ sửa được phiếu đang chờ duyệt"* (bản đang chạy cho sửa cả phiếu đã duyệt → số đã duyệt bị thay mà không ai duyệt lại). |

### US-TK-05 · Nhận hàng trả lại vào khu cách ly và xuất bù
*Use case: UC12, UC13 · API: `PUT /api/phieudenghi/:id/hoantat` (loại `TRA_LAI_SX`), `POST /api/phieudenghi` (xuất bù), `GET /api/phieudenghi/:id/theo-doi`*

> **Là** Thủ kho, **tôi muốn** nhận NVL lỗi tổ trả lại vào **khu cách ly** (tách khỏi hàng tốt) rồi xuất bù hàng tốt cho tổ,
> **để** tổ không phải chờ QC mới có hàng làm tiếp, mà hàng lỗi cũng không bị xuất nhầm.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** `PDTL-0003` trả 8 m vải từ `PDNX-0012` (xuất lúc giá 11.000 đ) đã duyệt; **When** hoàn tất; **Then** **tồn cách ly** +8 m theo **đúng giá lúc xuất gốc** 11.000 đ, tồn thường **không đổi**, giá vốn bình quân của tồn thường **không bị pha**. |
| AC2 | Happy | **Given** `PDTL-0003` đã hoàn tất; **When** lập phiếu xuất bù 8 m gắn `PDTL-0003`; **Then** được lập ngay, **không cần chờ QC** kết luận. |
| AC3 | Happy | **Given** mở theo dõi `PDTL-0003`; **When** xem; **Then** thấy đã trả / đã xuất bù / QC đạt – huỷ – trả NCC / còn chờ QC và các phiếu kho sinh ra. |
| AC4 | Error | **Given** `PDTL-0003` đã trả 8, đã xuất bù 5; **When** lập phiếu xuất bù thêm 4; **Then** từ chối: *"[VT-001] Vải simili: xuất bù 4 vượt số còn bù được 3 (đã trả 8, đã/đang bù 5)"*. |
| AC5 | Error | **Given** `PDTL-0003` chưa hoàn tất; **When** lập phiếu xuất bù; **Then** báo *"Phiếu PDTL-0003 chưa hoàn tất nhập hàng trả lại — chưa xuất bù được"*. |
| AC6 | Error | **Given** hai phiếu trả lại cùng phiếu gốc được duyệt song song, tổng vượt số đã xuất; **When** hoàn tất phiếu thứ hai; **Then** hạn mức được **kiểm lại ngay trong transaction** → từ chối phiếu thứ hai. |

---

### US-TK-06 · Kiểm kê — điều chỉnh tồn kho
*Use case: UC09 · API: `POST /api/tonkho/kiem-ke` · thêm 16/11/2026*

> **Là** Thủ kho, **tôi muốn** nhập số đếm thực tế của từng mã (sửa một mã trên màn hình hoặc nạp cả file Excel kiểm kê), **để** tồn trên
> hệ thống khớp kho thật — mà mỗi lần tồn thay đổi vẫn có phiếu và thẻ kho giải thích, không ai sửa thẳng con số.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** *VT-001* chưa có tồn; **When** Thủ kho nhập số thực tế **10**, lý do *Tồn đầu kỳ*; **Then** hệ thống sinh phiếu *Nhập khác* `PN-xxxx` 10 đơn vị, thẻ kho ghi **0 → 10** với diễn giải `Kiểm kê: Tồn đầu kỳ`. |
| AC2 | Happy | **Given** tồn *VT-001* = 10, *VT-002* = 8, *BTP-01* = 3; **When** nạp file kiểm kê 12,5 / 6 / 3; **Then** **một** phiếu *Nhập khác* (+2,5) và **một** phiếu *Xuất khác* (−2); *BTP-01* trùng số nên không sinh dòng nào; báo số mã tăng 1, giảm 1, không đổi 1. |
| AC3 | Happy | **Given** *VT-002* tồn 6; **When** Quản trị bấm **Xoá tồn** (đưa về 0), lý do *Hàng hỏng, loại bỏ*; **Then** sinh phiếu *Xuất khác* đúng 6; thẻ kho liên hoàn 0 → 8 → 6 → 0. |
| AC4 | Happy | **Given** tồn *VT-001* = 12,5; **When** nhập số thực tế 12,5; **Then** báo *"Số thực tế trùng với tồn trên hệ thống — không có gì để điều chỉnh."*, không sinh phiếu. |
| AC5 | Error | **Given** màn hình điều chỉnh; **When** để trống lý do; **Then** báo *"Phải ghi lý do điều chỉnh tồn kho"*. File có mã không tồn tại, số âm hoặc mã lặp lại → *"Có 3 dòng lỗi — chưa điều chỉnh dòng nào. Hãy sửa rồi nạp lại."*, tồn không đổi. |
| AC6 | Error | **Given** Quản đốc hoặc QC; **When** gọi API điều chỉnh tồn; **Then** **403**. |

---

## Tác nhân: Nhân viên QA/QC (`QA_QC`)

### US-QC-01 · Kiểm tra chất lượng đầu vào
*Use case: UC10 · API: `POST /api/qaqc` (loại `DAU_VAO`)*

> **Là** nhân viên QC, **tôi muốn** ghi kết quả kiểm NVL nhập về theo hình thức kiểm toàn bộ hoặc kiểm xác suất,
> **để** có số liệu đánh giá nhà cung cấp và biết lô nào chỉ được kiểm mẫu.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** lô 500 cái nẹp vừa nhập; **When** QC chọn *Kiểm xác suất*, cỡ lô 500, kiểm mẫu 50: đạt 48, sửa lại 0, huỷ 2, kết luận *Duyệt một phần*; **Then** phiếu được lưu, số lỗi tự tính = 2 (không nhập tay). |
| AC2 | Happy | **Given** phiếu mới lập, chưa kiểm xong; **When** lưu với kết quả *Chờ kiểm tra*; **Then** được phép để trống số đạt / lỗi. |
| AC3 | Error | **Given** phiếu kết luận *Đạt*; **When** dòng có kiểm 50 mà đạt 45 + sửa lại 0 + huỷ 2; **Then** báo *"Dòng 1: đạt (45) + sửa lại (0) + huỷ (2) phải bằng số kiểm tra (50)"*. |
| AC4 | Error | **Given** kiểm xác suất; **When** cỡ lô 30 < số mẫu 50; **Then** báo *"Dòng 1: cỡ lô (30) phải lớn hơn hoặc bằng số mẫu kiểm (50)"*. |
| AC5 | Error | **Given** phiếu *đầu vào*; **When** gắn một lệnh sản xuất; **Then** báo *"Chỉ phiếu kiểm ĐẦU RA mới gắn được với lệnh sản xuất"* (CSDL cũng chặn bằng ràng buộc CHECK). |

### US-QC-02 · Kiểm hàng xuất kho cho sản xuất
*Use case: UC10 · API: `POST /api/qaqc` (loại `XUAT_KHO`)*

> **Là** nhân viên QC, **tôi muốn** kiểm xác suất NVL trước khi giao cho tổ, gắn với đúng phiếu đề nghị xuất,
> **để** sau này đối chiếu được tỷ lệ lỗi lọt qua kiểm xác suất với số hàng tổ trả lại.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** `PDNX-0015` đã duyệt; **When** QC lập phiếu *Kiểm hàng xuất kho* chọn `PDNX-0015`, kiểm mẫu 10/45 m, kết luận *Đạt*; **Then** phiếu được lưu, gắn `PDNX-0015`; **tồn kho không đổi** (phiếu này không động kho). |
| AC2 | Error | **Given** phiếu *Kiểm hàng xuất kho*; **When** không chọn phiếu đề nghị nào; **Then** báo *"Phiếu kiểm hàng xuất kho phải chọn phiếu Xuất NVL"*. |
| AC3 | Error | **Given** chọn một phiếu không phải loại Xuất NVL, hoặc phiếu còn *Chờ duyệt*; **When** lưu; **Then** báo *"Phiếu được kiểm phải là phiếu Xuất NVL"* / *"Phiếu PDNX-0016 chưa được duyệt xuất"*. |

### US-QC-03 · Nghiệm thu lệnh sản xuất (QC đầu ra)
*Use case: UC10 · API: `POST /api/qaqc`, `PUT /api/qaqc/:id` (loại `DAU_RA`)*

> **Là** nhân viên QC, **tôi muốn** ghi kết quả kiểm thành phẩm của từng lệnh: đạt, trả tổ sửa lại, hay huỷ,
> **để** lệnh chỉ được đóng khi toàn bộ hàng đã có kết luận cuối — không phải cứ tổ báo đủ số là xong.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** lệnh `LS-0020` đã làm 30, *Chờ QC*; **When** QC lập phiếu đầu ra gắn `LS-0020`: đạt 25, sửa lại 3, huỷ 2, kết luận *Duyệt một phần*; **Then** lệnh ghi đạt 25 / huỷ 2 / sửa lại 3, **vẫn Chờ QC** vì 25 + 2 < 30. |
| AC2 | Happy | **Given** tiếp AC1, tổ sửa xong 3 cái; **When** QC lập phiếu kiểm lại 3: đạt 3, kết luận *Đạt*; **Then** lệnh đạt 28 + huỷ 2 = 30 → **tự chuyển Hoàn thành**. Hàng sửa lại được kiểm hai lần nhưng **chỉ tính một lần** vào đạt / huỷ. |
| AC3 | Error | **Given** phiếu kết luận; **When** đạt + sửa lại + huỷ ≠ số kiểm tra; **Then** báo *"Dòng 1: đạt (…) + sửa lại (…) + huỷ (…) phải bằng số kiểm tra (…)"*. |
| AC4 | Error | **Given** lệnh không tồn tại; **When** gắn vào phiếu; **Then** báo *"Không tìm thấy lệnh sản xuất được tham chiếu"*. |
| AC5 | Error 🔧 | **Given** QC lưu nháp phiếu (*Chờ kiểm tra*) đã gõ sẵn đạt 30; **When** lưu; **Then** lệnh **không đổi** — chỉ phiếu **đã kết luận** mới được cộng vào lệnh (bản đang chạy cộng cả phiếu nháp → lệnh có thể tự đóng khi QC chưa kết luận). |

### US-QC-04 · Xử lý NVL lỗi trả lại
*Use case: UC10 · API: `POST /api/qaqc`, `PUT /api/qaqc/:id` (loại `HANG_TRA_LAI`)*

> **Là** nhân viên QC, **tôi muốn** kết luận hàng trong khu cách ly theo 4 hướng: đạt (dùng lại), sửa lại, trả nhà cung cấp, huỷ,
> **để** kho tự xử lý đúng: hàng đạt về lại tồn thường, hàng hỏng ra khỏi kho có chứng từ.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** `PDTL-0003` đã nhập 8 m vào cách ly; **When** QC kết luận: đạt 3, trả NCC 4 (chọn nhà cung cấp *Cty Vải ABC*), huỷ 1; **Then** trong **một transaction** hệ thống sinh 3 phiếu kho: *Giải phóng cách ly* (`PCL-xxxx`, 3 m về tồn thường), *Xuất trả NCC* 4 m, *Xuất huỷ* 1 m; tồn cách ly về 0; phiếu QC bị **khoá**. |
| AC2 | Happy | **Given** QC chưa chắc chắn; **When** dồn hết vào *sửa lại*; **Then** **không sinh phiếu kho nào**, hàng vẫn nằm cách ly, chờ phiếu kiểm lại (mặc định giao diện chọn hướng này để lỡ bấm lưu cũng không xả hàng lỗi). |
| AC3 | Error | **Given** có số lượng *trả NCC*; **When** lưu mà chưa chọn nhà cung cấp; **Then** báo *"Có hàng trả nhà cung cấp — phải chọn nhà cung cấp"*. |
| AC4 | Error | **Given** `PDTL-0003` còn chờ QC 5 m; **When** QC kiểm 6 m; **Then** báo *"[VT-001] Vải simili: kiểm 6 vượt số đang chờ xử lý 5"*. |
| AC5 | Error | **Given** phiếu QC đã ghi kho; **When** sửa số lượng; **Then** báo *"Phiếu đã ghi kho (đã sinh phiếu nhập/xuất) — chỉ sửa được ghi chú. Sai sót thì lập phiếu kho điều chỉnh."* |
| AC6 | Error | **Given** phiếu kiểm *đầu vào* / *đầu ra*; **When** ghi số *trả NCC*; **Then** báo *"Dòng 1: chỉ phiếu xử lý hàng trả lại mới ghi được trả nhà cung cấp"*. |

### US-QC-05 · Lưu nháp, sửa và xoá phiếu kiểm định
*Use case: UC10 · API: `PUT /api/qaqc/:id`, `DELETE /api/qaqc/:id` · thêm 04/11/2026*

> **Là** nhân viên QC, **tôi muốn** lưu nháp phiếu đang kiểm dở, sửa phiếu khi gõ nhầm, và xoá phiếu nháp không dùng nữa,
> **để** chỉ những phiếu đã kết luận mới được tính vào lệnh / kho, còn phiếu ghi tạm không làm lệch số nào.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** lệnh `LS-0030` đã làm 10, *Chờ QC*; QC bấm **Lưu nháp** phiếu đầu ra gắn lệnh (*Chờ kiểm tra*) → lệnh chưa đổi; **When** mở phiếu, bấm **Sửa**, ghi đạt 10 và **Lưu phiếu**; **Then** phiếu thành *Đạt*, lúc này mới cộng vào lệnh → lệnh **tự Hoàn thành**. |
| AC2 | Happy | **Given** phiếu nháp `QC-0041`; **When** bấm **Xoá**; **Then** phiếu và các dòng kiểm bị xoá hẳn; số đạt / huỷ của lệnh và tồn kho không đổi. |
| AC3 | Error | **Given** phiếu `QC-0042` đã kết luận; **When** xoá; **Then** báo *"Phiếu QC-0042 đã kết luận — chỉ xoá được phiếu nháp (Chờ kiểm tra)"*, phiếu vẫn còn. |
| AC4 | Error | **Given** lệnh của phiếu đã *Hoàn thành*; **When** sửa số đạt / huỷ của phiếu; **Then** báo *"Lệnh LS-0030 đã hoàn thành — không thêm / sửa kết quả QC được nữa"* (phiếu đã ghi kho thì chỉ sửa được ghi chú — US-QC-04 AC5). |

---

## Tác nhân: Tổ trưởng (`TO_TRUONG`)

> Thêm ngày 02/11/2026 theo trả lời câu hỏi mở 3: *tổ trưởng được lập phiếu đề nghị*. SV chốt thêm: tổ trưởng **không** báo tiến độ
> (số đã làm vẫn do Quản đốc xác nhận), menu chỉ có *Tiến độ tổ* và *Phiếu đề nghị*. Mọi việc chỉ trong phạm vi **tổ của tài khoản**.

### US-TT-01 · Lập phiếu đề nghị xuất NVL / trả lại hàng lỗi cho tổ mình
*Use case: UC12 · API: `POST /api/phieudenghi`*

> **Là** tổ trưởng, **tôi muốn** tự lập phiếu đề nghị xuất NVL và phiếu trả lại NVL lỗi cho tổ mình,
> **để** không phải chờ Quản đốc lập thay — tổ biết rõ nhất mình cần gì và hàng nào lỗi.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** tổ trưởng *Tổ May bọc* đăng nhập; **When** lập phiếu *Xuất NVL* 30 m vải, **không chọn bộ phận**; **Then** phiếu `PDNX-xxxx` *Chờ duyệt*, bộ phận = *Tổ May bọc* (tổ của tài khoản), người tạo = tổ trưởng; chưa động kho. |
| AC2 | Happy | **Given** phiếu xuất NVL của tổ đã hoàn tất; **When** lập phiếu *Trả lại SX* 5 m, ghi lý do; **Then** `PDTL-xxxx` *Chờ duyệt* nối phiếu gốc (hạn mức như US-QD-06); sau khi Thủ kho hoàn tất, tổ trưởng lập được phiếu **xuất bù** gắn phiếu trả lại. |
| AC3 | Error | **Given** tổ trưởng; **When** lập phiếu *xuất bán*, *điều chuyển* hoặc *nhập NVL* (kể cả gọi thẳng API); **Then** 403 *"Tổ trưởng chỉ lập phiếu xuất NVL hoặc trả lại hàng lỗi"*, không lưu. |
| AC4 | Error | **Given** tổ trưởng *Tổ May bọc*; **When** chọn bộ phận là *Tổ Composite*; **Then** 403 *"Tổ trưởng chỉ lập phiếu cho tổ của mình"* — không âm thầm đổi về tổ mình, không lưu. |
| AC5 | Error | **Given** phiếu xuất NVL của *Tổ Composite* đã hoàn tất; **When** tổ trưởng *Tổ May bọc* lập phiếu trả lại từ phiếu đó; **Then** 403 *"Phiếu liên kết thuộc tổ khác — tổ trưởng chỉ trả lại / xuất bù hàng của tổ mình"*. |
| AC6 | Error | **Given** phiếu của tổ mình đang *Chờ duyệt*; **When** tổ trưởng gọi duyệt / từ chối / hoàn tất; **Then** 403 — người lập không tự duyệt, phiếu giữ nguyên *Chờ duyệt*. |

### US-TT-02 · Theo dõi phiếu đề nghị của tổ mình
*Use case: UC12 · API: `GET /api/phieudenghi`, `GET /api/phieudenghi/:id`, `GET /api/phieudenghi/:id/theo-doi`, `PUT /api/phieudenghi/:id`*

> **Là** tổ trưởng, **tôi muốn** xem các phiếu của tổ đã được duyệt / xuất chưa, hàng trả lại đã trả được bao nhiêu và sửa phiếu còn chờ duyệt,
> **để** biết khi nào nhận được vật tư mà không phải hỏi kho.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** tổ có phiếu do tổ trưởng và do Quản đốc lập; tổ khác cũng có phiếu; **When** tổ trưởng mở danh sách phiếu đề nghị; **Then** chỉ thấy phiếu có bộ phận = tổ mình (kể cả phiếu Quản đốc lập cho tổ); tìm theo tên tổ khác → rỗng. |
| AC2 | Happy | **Given** phiếu của tổ đang *Chờ duyệt*; **When** sửa số lượng; **Then** lưu được. Theo dõi phiếu xuất của tổ → thấy đã xuất / đã trả / còn trả được theo từng mã. |
| AC3 | Error | **Given** phiếu của tổ khác; **When** xem chi tiết, theo dõi hoặc sửa (kể cả gọi thẳng API bằng id); **Then** 403 *"Tổ trưởng chỉ xem và sửa được phiếu của tổ mình"*. Phiếu xuất bán của tổ mình (Quản đốc lập) → xem được nhưng sửa bị 403 *"Tổ trưởng chỉ sửa phiếu xuất NVL hoặc trả lại hàng lỗi"*. |
| AC4 | Error | **Given** tổ trưởng; **When** gọi API ngoài phạm vi (tồn kho, trang chủ chung, lệnh, kế hoạch, BOM, QC, đối tác, phiếu kho, tài khoản); **Then** 403. Danh sách hàng hoá (để chọn hàng cho phiếu) vẫn đọc được nhưng **không có giá vốn**. |

### US-TT-03 · Xem tiến độ sản xuất của tổ mình
*Use case: UC15 · API: `GET /api/dashboard/tien-do-to`*

> **Là** tổ trưởng, **tôi muốn** xem các lệnh đang mở của tổ: đã làm bao nhiêu, QC đã đạt bao nhiêu, lệnh nào quá hạn,
> **để** sắp xếp người làm cho kịp hạn mà không phải hỏi Quản đốc.

| AC | Loại | Given – When – Then |
|---|---|---|
| AC1 | Happy | **Given** lệnh của tổ yêu cầu 20, đã làm 12, QC đạt 8 / huỷ 1 / sửa lại 1; **When** mở *Tiến độ tổ*; **Then** thấy lệnh đó với từng sản phẩm: yêu cầu / đã làm / đạt / huỷ / đang sửa lại, **đã làm 60 % · QC đạt 40 %**; 4 thẻ số: lệnh đang làm, chờ QC, hoàn thành trong tháng, phiếu chờ duyệt; lệnh của tổ khác không có. |
| AC2 | Happy | **Given** lệnh có hạn đã qua; phiếu trả lại của tổ đã nhập 3 m vào cách ly, chưa QC; **When** xem trang; **Then** lệnh được đánh dấu **quá hạn**; phiếu trả lại hiện *"còn 3 chờ QC"*. |
| AC3 | Error | **Given** tổ trưởng *Tổ May bọc*; **When** gọi API kèm `?toSanXuatId=` của tổ khác; **Then** máy chủ **bỏ qua** tham số, vẫn chỉ trả *Tổ May bọc* — không xem được tổ khác. |
| AC4 | Error | **Given** tổ trưởng; **When** gọi báo tiến độ, đổi trạng thái hoặc xem chi tiết lệnh; **Then** 403 — số đã làm không đổi (tổ trưởng chỉ xem, SV chốt). |
| AC5 | Error | **Given** Quản đốc / Quản trị xem tiến độ một tổ; **When** không chọn tổ / tổ không tồn tại / vai trò Thủ kho, QA/QC gọi API; **Then** lần lượt *"Vui lòng chọn tổ sản xuất"* (400), *"Không tìm thấy tổ sản xuất"* (404), 403. |

---

## Khác biệt so với bản đang chạy (phát hiện khi viết AC)

| # | Story | Bản đang chạy (MongoDB) | Bản đồ án (SQL Server) |
|---|---|---|---|
| 1 | US-QD-03 AC5 | ⚠️ **Lỗ hổng phân quyền:** `POST /api/khsx` nhận `trangThai: 'DA_DUYET'` (validator cho phép), `PUT /api/khsx/:id` gán thẳng `trangThai` từ body → Quản đốc **tự duyệt** kế hoạch của mình bằng cách gọi API, dù giao diện chỉ hiện nút Duyệt cho Admin | Quản đốc chỉ gửi được `DANG_LAP` / `CHO_DUYET`; duyệt chỉ qua route của Admin |
| 2 | US-TK-03 AC5 | ⚠️ **Lỗ hổng phân quyền:** route phiếu đề nghị chỉ kiểm *đã đăng nhập* → QA/QC gọi thẳng API duyệt / hoàn tất được (đã ghi ở M0 mục 4.1) | `authorizeRoles('ADMIN','THU_KHO')` cho duyệt / từ chối / hoàn tất |
| 3 | US-QC-03 AC5 | ⚠️ `dongBoKetQuaQC` cộng **mọi** phiếu đầu ra, kể cả phiếu nháp *Chờ kiểm tra* → lệnh có thể tự *Hoàn thành* khi QC chưa kết luận | Chỉ cộng phiếu `ketQua` ∈ {DAT, KHONG_DAT, DUYET_MOT_PHAN} |
| 4 | US-TK-04 AC5 | Sửa được phiếu đề nghị đã duyệt (chỉ chặn *Hoàn thành*) → số đã duyệt bị thay mà không ai duyệt lại | Chỉ sửa khi *Chờ duyệt* |
| 5 | US-QD-03 AC6, US-QD-04, US-QD-06 | Mã phiếu / kế hoạch / lệnh sinh bằng `đếm số bản ghi + 1` → xoá một bản ghi rồi tạo mới sẽ **trùng mã** → lỗi 500 | Sinh mã từ `IDENTITY` / `SEQUENCE` của SQL Server |
| 6 | US-AD-03 AC4 | Đổi trạng thái kế hoạch không kiểm trạng thái hiện tại (đi ngược được: *Hoàn thành* → *Đã duyệt*) | Chỉ cho chuyển theo sơ đồ trạng thái |
| 7 | US-QD-01 AC5 | Lưu BOM không kiểm vòng lặp; chỉ phát hiện lúc bóc tách (ghi log) | Kiểm vòng lặp lúc lưu bằng CTE đệ quy (đã có trong `sql/bom_mrp.sql`) |
| 8 | US-QD-04 AC4 | Phát lệnh không kiểm kế hoạch đã duyệt | Chặn ở backend |
| 9 | US-QD-05 AC5 | Số đã làm vượt yêu cầu bị cắt âm thầm; số âm không bị chặn ở backend (CSDL SQL có `CHECK >= 0`) | Báo lỗi rõ ràng |
| 10 | US-AD-04 AC5 | Import giá vốn bỏ qua dòng lỗi không báo; parser CSV tách bằng dấu phẩy thô, lệch cột khi có ngoặc kép | Báo từng dòng lỗi; parser CSV đúng chuẩn |
| 11 | US-AD-05 AC4 | Xoá kho / tổ không kiểm đang được dùng | Chặn bằng khoá ngoại; cho *ngừng sử dụng* (`trangThai`) |
| 12 | US-CH-03 AC4 | Báo cáo NXT không kiểm khoảng ngày | Kiểm *từ ngày ≤ đến ngày* |
| 13 | US-CH-01 AC4 | Thông báo chặn đăng nhập viết không dấu | Viết có dấu |
| 14 | US-TK-04 (phát hiện ở Bước 5) | Phiếu đề nghị **nhập NVL** hoàn tất thành phiếu nhập mua **đơn giá 0**, kế thừa giá bình quân — trái quy tắc nhập mua bắt buộc đơn giá | Thêm ô đơn giá cho phiếu nhập NVL, Thủ kho điền khi duyệt (B5 — F5.3, S2) |

> Mục 1–3 là lỗi **có thật ở app xưởng đang dùng** — đã báo riêng để vá trong thư mục `Xưởng GT`, không phụ thuộc đồ án.

## Câu hỏi mở (cần hỏi xưởng / GVHD)

> **Trong khi chờ trả lời**, `SRS.md` (Phần 0, mục 0.5) chốt **phương án mặc định tạm** cho từng câu để code không bị chặn —
> trả lời khác thì sửa đúng chỗ được chỉ ra ở đó.

1. **Phát lệnh có "giải phóng" vật tư đã giữ chỗ không?** Code hiện tại: phát lệnh từ kế hoạch → kế hoạch chuyển ngay *Hoàn thành*
   → vật tư thôi bị giữ chỗ, dù **chưa xuất kho**. Kế hoạch khác lập lúc đó sẽ thấy tồn khả dụng cao hơn thực tế.
   Phương án: giữ chỗ tới khi phiếu xuất NVL của lệnh hoàn tất.
2. **Có cho làm vượt số yêu cầu không?** (US-QD-05 AC5) — nếu xưởng hay làm dư để bù hàng lỗi thì nên cho vượt và ghi nhận, thay vì chặn.
3. **Ai được lập phiếu đề nghị?** Hiện Quản trị, Quản đốc, Thủ kho đều lập được. Tổ trưởng có cần tài khoản riêng không, hay Quản đốc lập thay?
   ✅ *Trả lời 02/11:* tổ trưởng **được** lập phiếu đề nghị (không báo tiến độ) → thêm tác nhân Tổ trưởng, US-TT-01…03.
   Câu 1, 2 trả lời **không** (giữ mặc định tạm) — xem `SRS.md` mục 0.5.
4. **Phạm vi đồ án:** 31 story / 155 AC *(lúc hỏi: 23 / 107)* là toàn bộ hệ thống. Nếu thời gian không đủ, đề xuất ưu tiên demo trọn luồng
   **US-QD-02 → QD-03 → AD-03 → QD-04 → QD-05 → QC-03** (kế hoạch → lệnh → nghiệm thu) và **US-TK-01 → TK-02 → TK-04** (kho + giá vốn).
