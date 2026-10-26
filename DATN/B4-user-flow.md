# Bước 4 — Sơ đồ luồng người dùng (User Flow)

> Theo khung *"6 bước triển khai dự án phần mềm"* của GVHD: tối thiểu **2 luồng** — (1) đăng nhập / xác thực,
> (2) chức năng cốt lõi — vẽ đúng 4 ký hiệu, có **điểm rẽ nhánh** và **vòng lặp lỗi**.
> Nguồn Mermaid ở `diagrams/uf-*.mmd`, ảnh ở `diagrams/out/uf-*.png` (cách xuất lại: `diagrams/README.md`).

## Ký hiệu

| Ký hiệu | Ý nghĩa | Trong sơ đồ |
|---|---|---|
| **Hình oval** | Bắt đầu / Kết thúc | Nền đen chữ trắng |
| **Hình chữ nhật** | Màn hình / tác vụ | Xanh nhạt = **màn hình**; trắng viền xanh = **người dùng thao tác**; xám = **hệ thống xử lý**; đỏ nhạt = **báo lỗi** |
| **Hình thoi** | Điểm quyết định (Đúng / Sai) | Vàng |
| **Mũi tên** | Hướng đi | Có nhãn ở nhánh rẽ |

Mọi ô **báo lỗi** đều có mũi tên **quay lại bước nhập** (vòng lặp lỗi) hoặc dẫn tới một điểm kết thúc rõ ràng —
không có nhánh nào làm hệ thống "đứng im".

## Danh sách luồng

| Hình | Luồng | Story | Vòng lặp lỗi | File |
|---|---|---|---|---|
| UF1a | **Đăng nhập** *(luồng bắt buộc 1)* | US-CH-01 AC1–AC4 | Sai định dạng → nhập lại · Sai email/mật khẩu → nhập lại | `out/uf-1a-dang-nhap.png` |
| UF1b | Duy trì phiên làm việc & đăng xuất | US-CH-01 AC5 | Vào trang sai vai trò → về trang chính · Gặp 401 → tự đăng xuất về UF1a | `out/uf-1b-phien-lam-viec.png` |
| UF2 | **Lập kế hoạch sản xuất & bóc tách vật tư** *(luồng cốt lõi 2)* | US-QD-02, QD-03, AD-03 | Chưa chọn thành phẩm → chọn lại · Chưa chọn tổ → chọn lại · Quản trị trả về → sửa lại | `out/uf-2-ke-hoach-san-xuat.png` |
| UF3 | Nghiệm thu lệnh sản xuất qua QC | US-QD-05, QC-03 | Số đã làm sai → nhập lại · Tổng QC lệch → nhập lại · Còn hàng sửa lại → kiểm lại | `out/uf-3-nghiem-thu-qc.png` |

### Vì sao luồng 1 không có "Đăng ký / OTP" như ví dụ của GVHD?
Phần mềm dùng **nội bộ xưởng**: tài khoản do **Quản trị cấp** và gán vai trò (US-AD-01), nhân viên không tự đăng ký.
Vì vậy luồng xác thực tập trung vào những rủi ro thật của hệ thống nội bộ: **sai mật khẩu**, **dò mật khẩu**
(chặn sau 100 lần / 15 phút), **tài khoản đã khoá** (nhân viên nghỉ việc) và **phiên hết hạn / bị khoá giữa chừng** (UF1b).

### Vì sao chọn "Lập kế hoạch & bóc tách" làm luồng cốt lõi?
Đây là chức năng **chỉ hệ thống này có** và là lý do xưởng cần phần mềm: Excel không làm được bóc tách BOM đa cấp
theo **tồn khả dụng** (trừ phần đã hứa cho kế hoạch khác). Luồng đi qua **2 tác nhân** (Quản đốc lập → Quản trị duyệt),
thể hiện nguyên tắc *người lập không tự duyệt* ở Bước 2.

## Quan hệ với sơ đồ hoạt động HĐ1–HĐ5 (M0)

| | User Flow (Bước 4) | Sơ đồ hoạt động HĐ1–HĐ5 (M0 mục 6) |
|---|---|---|
| Góc nhìn | **Người dùng**: thấy màn hình nào, bấm gì, gặp lỗi gì | **Nghiệp vụ**: ai làm bước nào, dữ liệu đi đâu |
| Mức chi tiết | Thông báo lỗi nguyên văn, vòng lặp nhập lại | Giao dịch (transaction), commit / rollback, giá vốn |
| Dùng cho | Thiết kế giao diện, kiểm thử theo AC | Thiết kế backend, CSDL |

Hai bộ sơ đồ **bổ sung** cho nhau. Các luồng nghiệp vụ còn lại (phiếu đề nghị, nhập mua & giá vốn, hàng lỗi trả lại)
đã có ở HĐ3–HĐ5, không vẽ lại dạng user flow để tránh trùng lặp.
