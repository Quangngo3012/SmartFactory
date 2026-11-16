# M0 — Phân tích & thiết kế hệ thống

> Nội dung cho **chương Phân tích – Thiết kế** của báo cáo. Ảnh sơ đồ ở `diagrams/out/*.png` (chèn vào Word),
> nguồn để sửa ở `diagrams/*.mmd` + `diagrams/usecase.js` — cách xuất lại xem [`diagrams/README.md`](diagrams/README.md).
> Phân quyền lấy từ code thật (`backend/routes/*.js`), không suy đoán.

---

## 1. Khảo sát hiện trạng (tóm tắt)

Xưởng sản xuất lưng ghế composite bọc simili, đệm PU… của Công ty TNHH Gia Thái. Trước khi có hệ thống:

| Vấn đề | Hậu quả |
|---|---|
| Định mức NVL (BOM) nằm rải rác trong file Excel | Không tính được tổng nhu cầu khi nhiều đơn chạy song song |
| Tồn kho ghi tay, cập nhật trễ | Cùng một lượng vật tư bị "hứa" cho nhiều kế hoạch — tới lúc xuất mới biết thiếu |
| Hàng lỗi trả lại nhập chung với hàng tốt | Không biết lô nào lỗi, không truy được phiếu xuất gốc |
| Phiếu nhập không ghi đơn giá | Không tính được giá vốn tồn kho, giá thành |
| Nghiệm thu QC tách rời lệnh sản xuất | Tổ SX báo đủ số là coi như xong, dù QC chưa đạt |

## 2. Yêu cầu

### 2.1 Yêu cầu chức năng
| Nhóm | Chức năng chính | Module |
|---|---|---|
| Hệ thống | Đăng nhập, đổi mật khẩu, quản lý tài khoản, phân quyền 5 vai trò (tổ trưởng chỉ thấy dữ liệu tổ mình), cấu hình công ty | M2, M3 |
| Danh mục | Hàng hoá (vật tư / bán thành phẩm / thành phẩm), đối tác, kho, tổ sản xuất, import giá vốn CSV | M3 |
| Sản xuất | BOM đa cấp có hao hụt; lập – duyệt kế hoạch; bóc tách nhu cầu theo **tồn khả dụng**; tổng hợp nhu cầu toàn xưởng; lệnh sản xuất | M4, M5 |
| Chất lượng | Kiểm tra đầu vào, kiểm hàng xuất kho, nghiệm thu lệnh SX (đạt / sửa lại / huỷ), xử lý hàng trả lại | M5 |
| Kho | Phiếu nhập/xuất, thẻ kho, giá vốn bình quân gia quyền liên hoàn, tồn cách ly, phiếu đề nghị (tạo → duyệt → hoàn tất), in A4 | M6 |
| Báo cáo | Nhập – xuất – tồn theo kỳ, dashboard, xuất CSV | M6 |

### 2.2 Yêu cầu phi chức năng
| Tiêu chí | Cách đáp ứng |
|---|---|
| Bảo mật | JWT; mật khẩu băm bcrypt; phân quyền ở **backend** (không chỉ ẩn menu); Helmet, CORS, rate-limit đăng nhập; truy vấn tham số hoá chống SQL Injection |
| Toàn vẹn dữ liệu | Transaction cho mọi thao tác ghi kho; 44 khoá ngoại + 48 ràng buộc CHECK ở CSDL (xem `DATABASE.md` mục 2) |
| Chính xác số liệu | Số lượng `DECIMAL(18,4)`, tiền `DECIMAL(18,2)`; làm tròn nhu cầu vật tư **một lần** ở cuối |
| Dễ dùng | Giao diện web tiếng Việt, chạy trên trình duyệt, in phiếu khổ A4 |
| Truy vết | Thẻ kho ghi mọi biến động (tồn trước / tồn sau / người thực hiện); phiếu trả lại nối phiếu xuất gốc |

## 3. Tác nhân

| Tác nhân | Vai trò hệ thống | Mô tả |
|---|---|---|
| Quản trị hệ thống | `ADMIN` | Quản lý tài khoản, cấu hình, danh mục; duyệt kế hoạch; được làm mọi chức năng |
| Quản đốc | `QUAN_DOC` | Lập BOM, kế hoạch, lệnh sản xuất; cập nhật tiến độ; đề nghị xuất NVL |
| Thủ kho | `THU_KHO` | Nhập/xuất kho; duyệt & hoàn tất phiếu đề nghị; quản lý đối tác; báo cáo kho |
| Nhân viên QA/QC | `QA_QC` | Kiểm tra chất lượng đầu vào / xuất kho / đầu ra; xử lý hàng lỗi trả lại |
| Tổ trưởng *(v6, Q3)* | `TO_TRUONG` | Lập / theo dõi phiếu đề nghị xuất NVL, trả lại hàng lỗi **của tổ mình**; xem tiến độ lệnh của tổ. Không báo tiến độ, không xem tồn kho / kế hoạch / QC |

## 4. Biểu đồ use-case

| Hình | File ảnh |
|---|---|
| Use-case tổng quát | `diagrams/out/uc-0-tong-quat.png` |
| Use-case Quản trị hệ thống | `diagrams/out/uc-1-quan-tri.png` |
| Use-case Quản đốc | `diagrams/out/uc-2-quan-doc.png` |
| Use-case Thủ kho | `diagrams/out/uc-3-thu-kho.png` |
| Use-case Nhân viên QA/QC | `diagrams/out/uc-4-qa-qc.png` |
| Use-case Tổ trưởng | `diagrams/out/uc-5-to-truong.png` |

### 4.1 Ma trận phân quyền (theo `backend/routes`)

> Bảng này **là dữ liệu kiểm thử**: `backend/tests/k7.maTranPhanQuyen.test.js` đọc thẳng bảng dưới đây, gắn từng route
> của app vào một mã P.., rồi gọi route đó bằng cả 5 vai trò — vai trò không có ✓ phải nhận **403**, vai trò có ✓ không được nhận 403.
> Thêm route mà quên gắn mã, hoặc sửa bảng mà quên sửa backend (hay ngược lại) → kiểm thử đỏ (chỉ số K7, M8).

| Mã | Chức năng | ADMIN | QUAN_DOC | THU_KHO | QA_QC | TO_TRUONG |
|---|---|:-:|:-:|:-:|:-:|:-:|
| P01 | Đổi mật khẩu, cập nhật họ tên của chính mình | ✓ | ✓ | ✓ | ✓ | ✓ |
| P02 | Tài khoản người dùng (tạo, sửa, khoá, xoá) | ✓ | | | | |
| P03 | Xem hàng hoá (danh sách để chọn) | ✓ | ✓ | ✓ | ✓ | ✓ *(không kèm giá vốn)* |
| P04 | Thêm/sửa/xoá hàng hoá, import giá vốn, import danh mục từ Excel | ✓ | | | | |
| P05 | Xem kho, tổ sản xuất, thông tin công ty | ✓ | ✓ | ✓ | ✓ | ✓ |
| P06 | Kho, tổ sản xuất, cấu hình công ty, thông tin hệ thống | ✓ | | | | |
| P07 | Xem tồn kho, báo cáo, dashboard, BOM, đối tác | ✓ | ✓ | ✓ | ✓ | |
| P08 | Thêm/sửa đối tác | ✓ | | ✓ | | |
| P09 | Xoá đối tác | ✓ | | | | |
| P10 | Thêm/sửa BOM, import BOM từ Excel | ✓ | ✓ | | | |
| P11 | Xoá BOM | ✓ | | | | |
| P12 | Xem kế hoạch sản xuất | ✓ | ✓ | ✓ | ✓ | |
| P13 | Lập / sửa / xoá kế hoạch, bóc tách | ✓ | ✓ | | | |
| P14 | Duyệt kế hoạch (đổi trạng thái) | ✓ | | | | |
| P15 | Tổng hợp nhu cầu vật tư *(mở rộng — chưa làm, không có route)* | ✓ | ✓ | ✓ | | |
| P16 | Phát lệnh, sửa lệnh chưa thực hiện, cập nhật tiến độ, đổi trạng thái lệnh | ✓ | ✓ | | | |
| P17 | Xem danh sách lệnh SX | ✓ | ✓ | ✓ | ✓ | |
| P18 | Xem chi tiết lệnh SX | ✓ | ✓ | ✓ | | |
| P19 | Xoá lệnh SX | ✓ | | | | |
| P20 | Xem tiến độ tổ (F6.4) | ✓ | ✓ | | | ✓ *(tổ mình)* |
| P21 | Xem phiếu nhập/xuất kho | ✓ | ✓ | ✓ | | |
| P22 | Phiếu nhập/xuất kho (tạo) | ✓ | | ✓ | | |
| P23 | Phiếu kiểm tra chất lượng (lập, lưu nháp, sửa, xoá phiếu nháp) | ✓ | | | ✓ | |
| P24 | Lập / sửa / xoá phiếu đề nghị chờ duyệt *(xoá: chỉ người lập hoặc Quản trị)* | ✓ | ✓ | ✓ | | ✓ *(xuất NVL / trả lại, tổ mình)* |
| P25 | Xem / theo dõi phiếu đề nghị | ✓ | ✓ | ✓ | ✓ | ✓ *(tổ mình)* |
| P26 | Duyệt / từ chối / hoàn tất phiếu đề nghị | ✓ | | ✓ | | |
| P27 | Huỷ phiếu nhập/xuất kho lập sai bằng phiếu đảo *(v7)* | ✓ | | | | |
| P28 | Kiểm kê / điều chỉnh tồn kho (sinh phiếu nhập khác / xuất khác), kể cả nạp file Excel *(16/11)* | ✓ | | ✓ | | |

*Đăng nhập* (`POST /api/auth/login`) là route công khai duy nhất — không nằm trong bảng; mọi route khác chưa đăng nhập → **401**.

> **Quyền cố định theo vai trò (SV chốt 04/11/2026):** Quản trị phân quyền bằng cách **gán vai trò** cho tài khoản (Nhân sự → cấp / sửa tài khoản,
> tổ trưởng chọn thêm tổ); **không** có màn hình tick từng quyền cho từng người hay tự tạo vai trò mới. Lý do: xưởng có 5 vai trò ổn định;
> quyền chỉnh tay dễ cấp nhầm, và quyền cố định thì chứng minh được bằng kiểm thử — bảng này là dữ liệu của test K7, gọi đủ mọi route × 5 vai trò.

> **Tổ trưởng (v6):** phân quyền theo vai trò ở route **chưa đủ** — hai tổ trưởng cùng vai trò nhưng khác tổ. Phạm vi "tổ mình"
> kiểm thêm theo **dòng dữ liệu** trong controller (`phieuDeNghiController`: lọc danh sách, chặn xem / sửa / xoá / liên kết phiếu tổ khác;
> `getTienDoTo`: bỏ qua tổ trình duyệt gửi lên). Các API "mọi vai trò xem" trước đây chỉ có `protect` nay thêm `vanPhong` (4 vai trò cũ) —
> nếu không, thêm vai trò mới là nó tự được xem tồn kho, BOM, đối tác…

> ⚠️ **Phát hiện khi phân tích:** ở bản đang chạy, route phiếu đề nghị (`phieuDeNghiRoutes.js`) chỉ kiểm tra
> **đã đăng nhập**, không kiểm vai trò — giao diện ẩn menu nhưng tài khoản QA/QC vẫn gọi thẳng API duyệt/hoàn tất
> được. Bảng trên là phân quyền **đúng nghiệp vụ**; bản đồ án sẽ chặn bằng `authorizeRoles` ở backend.

### 4.2 Danh sách use case

| Mã | Use case | Tác nhân |
|---|---|---|
| UC01 | Đăng nhập, đổi mật khẩu | Tất cả |
| UC02 | Quản lý tài khoản & phân quyền | Quản trị |
| UC03 | Cấu hình hệ thống (công ty, kho, tổ SX) | Quản trị |
| UC04 | Quản lý hàng hoá, import giá vốn | Quản trị |
| UC05 | Quản lý đối tác | Quản trị, Thủ kho |
| UC06 | Quản lý định mức BOM đa cấp | Quản trị, Quản đốc |
| UC07 | Lập kế hoạch & bóc tách nhu cầu vật tư | Quản trị, Quản đốc |
| UC08 | Duyệt kế hoạch sản xuất | Quản trị |
| UC09 | Phát lệnh & cập nhật tiến độ sản xuất | Quản trị, Quản đốc |
| UC10 | Kiểm tra chất lượng / nghiệm thu lệnh SX | Quản trị, QA/QC |
| UC11 | Nhập / xuất kho | Quản trị, Thủ kho |
| UC12 | Lập phiếu đề nghị xuất / nhập / trả lại | Quản trị, Quản đốc, Thủ kho, Tổ trưởng *(xuất NVL / trả lại của tổ mình)* |
| UC13 | Duyệt & hoàn tất phiếu đề nghị | Quản trị, Thủ kho |
| UC14 | Tra cứu tồn kho, báo cáo nhập – xuất – tồn | Quản trị, Quản đốc, Thủ kho, QA/QC |
| UC15 | Theo dõi tiến độ tổ *(v6)* | Tổ trưởng *(tổ mình)*, Quản đốc, Quản trị |

## 5. Đặc tả use case quan trọng

### UC01 — Đăng nhập
| Mục | Nội dung |
|---|---|
| Tác nhân | Tất cả người dùng |
| Tiền điều kiện | Có tài khoản, trạng thái `HoatDong` |
| Luồng chính | 1. Nhập email + mật khẩu → 2. Hệ thống tìm tài khoản theo email, so mật khẩu với bản băm bcrypt → 3. Cấp JWT (hạn 30 ngày) kèm họ tên, vai trò → 4. Giao diện lưu token, hiện menu theo vai trò |
| Ngoại lệ | Sai email/mật khẩu → thông báo chung *"Email hoặc mật khẩu không hợp lệ"* (không tiết lộ email có tồn tại) · Tài khoản `TamKhoa` → từ chối · Quá 100 lần / 15 phút → chặn tạm |
| Hậu điều kiện | Mọi request sau gửi `Authorization: Bearer <JWT>`; gặp 401 → giao diện tự đăng xuất |

### UC07 — Lập kế hoạch & bóc tách nhu cầu vật tư
| Mục | Nội dung |
|---|---|
| Tác nhân | Quản đốc (Quản trị) |
| Tiền điều kiện | Thành phẩm đã có BOM đang hiệu lực |
| Luồng chính | 1. Chọn tổ SX, thành phẩm, số lượng; chọn chế độ *chỉ cấp 1* / *nổ hết* → 2. Hệ thống bóc tách BOM đệ quy, nhân hao hụt, cộng dồn vật tư dùng chung → 3. Làm tròn một lần theo ĐVT → 4. Tính *đã cam kết* (Σ nhu cầu **cùng cấp** của các KH đang mở), *tồn khả dụng*, *cần mua* → 5. Quản đốc lưu nháp hoặc gửi duyệt → 6. Hệ thống lưu KH + tự bóc tách nhu cầu **cả hai cấp** |
| Ngoại lệ | BOM vòng tròn → dừng nhánh lặp, ghi cảnh báo · Chưa chọn thành phẩm → báo lỗi |
| Hậu điều kiện | KH ở trạng thái `DANG_LAP` / `CHO_DUYET`; khi được duyệt, vật tư của KH bị giữ chỗ cho các KH sau |
| Quy tắc | `tồn khả dụng = tồn − đã cam kết` · `cần mua = max(0, cần − tồn khả dụng)` · làm tròn **không** nằm trong đệ quy |
| Sơ đồ | `diagrams/out/hd-1-ke-hoach-mrp.png` |

### UC10 — Nghiệm thu lệnh sản xuất (QC đầu ra)
| Mục | Nội dung |
|---|---|
| Tác nhân | Nhân viên QA/QC |
| Tiền điều kiện | Lệnh ở trạng thái `CHO_QC` (tổ SX đã báo đủ số) |
| Luồng chính | 1. Lập phiếu kiểm tra loại **ĐẦU RA**, gắn lệnh SX → 2. Nhập từng dòng: đạt / sửa lại / huỷ → 3. Kết luận phiếu → 4. Hệ thống cộng số đạt, số huỷ vào lệnh → 5. Nếu `đạt + huỷ ≥ đã làm` → lệnh `HOAN_THANH` |
| Ngoại lệ | `đạt + sửa lại + huỷ ≠ số kiểm tra` → từ chối · Gắn lệnh vào phiếu không phải ĐẦU RA → từ chối (cả CSDL lẫn backend) · Còn hàng sửa lại → lệnh chưa đóng, chờ kiểm lại |
| Quy tắc | Mỗi sản phẩm chỉ có 2 kết cục cuối: đạt hoặc huỷ; "sửa lại" là trạng thái tạm (chống đếm trùng khi kiểm nhiều lần) |
| Sơ đồ | `diagrams/out/hd-2-lenh-sx-qc.png` |

### UC13 — Duyệt & hoàn tất phiếu đề nghị xuất kho
| Mục | Nội dung |
|---|---|
| Tác nhân | Thủ kho (Quản trị) |
| Tiền điều kiện | Phiếu `CHO_DUYET` |
| Luồng chính | 1. Xem phiếu → 2. Duyệt: điền số thực xuất từng dòng → `DA_DUYET` → 3. Giao hàng, bấm Hoàn tất → 4. Hệ thống mở **transaction**: với từng dòng kiểm đủ tồn, trừ tồn theo giá vốn bình quân, ghi thẻ kho → 5. Sinh phiếu kho, commit → `HOAN_THANH` → 6. In phiếu A4 |
| Ngoại lệ | Từ chối → `TU_CHOI` · Một dòng thiếu tồn → **rollback toàn bộ**, không dòng nào bị trừ |
| Hậu điều kiện | Tồn kho + thẻ kho khớp nhau (CSDL còn chặn thêm: tồn không âm, `tồn sau = tồn trước ± số lượng`) |
| Sơ đồ | `diagrams/out/hd-3-phieu-de-nghi.png` |

## 6. Sơ đồ hoạt động (luồng nghiệp vụ)

Màu ô = người thực hiện: xanh dương Quản đốc · cam Thủ kho · xanh lá QA/QC · tím Quản trị · xám Hệ thống.

| Hình | Luồng | File |
|---|---|---|
| HĐ1 | Lập kế hoạch & bóc tách nhu cầu vật tư (MRP) | `diagrams/out/hd-1-ke-hoach-mrp.png` |
| HĐ2 | Lệnh sản xuất & vòng nghiệm thu chất lượng | `diagrams/out/hd-2-lenh-sx-qc.png` |
| HĐ3 | Phiếu đề nghị xuất kho (tạo → duyệt → hoàn tất) | `diagrams/out/hd-3-phieu-de-nghi.png` |
| HĐ4 | Nhập mua & giá vốn bình quân gia quyền liên hoàn | `diagrams/out/hd-4-nhap-mua-gia-von.png` |
| HĐ5 | NVL lỗi trả lại → tồn cách ly → QC xử lý → xuất bù | `diagrams/out/hd-5-hang-loi-tra-lai.png` |

## 7. Thiết kế cơ sở dữ liệu

| Hình / tài liệu | File |
|---|---|
| Sơ đồ quan hệ tổng quát (23 bảng) | `diagrams/out/erd-0-tong-quat.png` |
| ERD Danh mục & Người dùng | `diagrams/out/erd-1-danh-muc.png` |
| ERD Định mức BOM & Kế hoạch | `diagrams/out/erd-2-bom-ke-hoach.png` |
| ERD Lệnh sản xuất & QC | `diagrams/out/erd-3-lenh-sx-qc.png` |
| ERD Kho, Nhập – Xuất & Phiếu đề nghị | `diagrams/out/erd-4-kho.png` |
| Từ điển dữ liệu (mô tả từng cột, ràng buộc) | [`M0-tu-dien-du-lieu.md`](M0-tu-dien-du-lieu.md) |
| Giải thích thiết kế, chuẩn hoá, ràng buộc | [`DATABASE.md`](DATABASE.md) |

ERD và từ điển dữ liệu **sinh tự động** từ CSDL SQL Server thật (`node DATN/diagrams/gen-erd.mjs`) → luôn khớp `schema.sql`.

## 8. Kiến trúc hệ thống

`diagrams/out/kt-kien-truc.png` — client–server 3 lớp:
- **Trình bày:** React 19 SPA, lưu JWT, tự đăng xuất khi 401.
- **Nghiệp vụ:** Express 5 — middleware bảo mật → routes → controllers → services nghiệp vụ (MRP, giá vốn, ghi kho, hàng trả lại, đồng bộ QC) → Sequelize ORM.
- **Dữ liệu:** SQL Server 2019 — ràng buộc toàn vẹn ở CSDL + hàm SQL bóc tách BOM (CTE đệ quy).

Lý do chọn công nghệ: xem [`TECH_STACK.md`](TECH_STACK.md).

## 9. Checklist cho chương báo cáo
- [x] Biểu đồ use-case tổng quát + 4 tác nhân, ma trận phân quyền
- [x] Đặc tả 4 use case quan trọng (UC01, UC07, UC10, UC13)
- [x] 5 sơ đồ hoạt động
- [x] ERD tổng quát + 4 ERD phân hệ + từ điển dữ liệu
- [x] Sơ đồ kiến trúc
- [ ] Sơ đồ tuần tự (sequence) cho 1–2 luồng kỹ thuật (đăng nhập JWT, hoàn tất phiếu có transaction) — *tuỳ GVHD yêu cầu*
- [ ] Chụp ảnh giao diện (làm ở M8 khi bản SQL chạy)
