# Ảnh giao diện — QLSX Xưởng GT (bản SQL Server)

> Sinh bởi `DATN/kiem-thu/chup-giao-dien.mjs` lúc **2026-11-04 03:32:26 (UTC)** — **không chụp tay**.
> Chạy lại: `npm run chup:anh` trong `backend` (CSDL riêng `QLSX_XuongGT_Anh_Test` tạo lại từ dữ liệu mẫu, Edge headless 1600×900).
> Kịch bản: `DATN/kiem-thu/chup-giao-dien.kichban.mjs` — thao tác như người dùng (bấm theo chữ trên nút, nhập vào ô theo nhãn).

## UF1a — Đăng nhập và menu theo vai trò

**01-dang-nhap.png** — Trang đăng nhập

![Trang đăng nhập](01-dang-nhap.png)

**02-dang-nhap-sai.png** — Sai mật khẩu — báo lỗi chung, không nói rõ sai email hay mật khẩu

![Sai mật khẩu — báo lỗi chung, không nói rõ sai email hay mật khẩu](02-dang-nhap-sai.png)

**03-menu-quan-tri.png** — Quản trị — trang chủ và menu đầy đủ 12 mục

![Quản trị — trang chủ và menu đầy đủ 12 mục](03-menu-quan-tri.png)

**04-menu-thu-kho.png** — Thủ kho — kho, phiếu đề nghị, danh mục đối tác

![Thủ kho — kho, phiếu đề nghị, danh mục đối tác](04-menu-thu-kho.png)

**05-menu-quan-doc.png** — Quản đốc — BOM, sản xuất, tiến độ tổ

![Quản đốc — BOM, sản xuất, tiến độ tổ](05-menu-quan-doc.png)

**06-menu-qc.png** — QA/QC — kiểm định, xem tồn và sản xuất

![QA/QC — kiểm định, xem tồn và sản xuất](06-menu-qc.png)

**07-menu-to-truong.png** — Tổ trưởng — chỉ phiếu đề nghị và tiến độ của tổ mình

![Tổ trưởng — chỉ phiếu đề nghị và tiến độ của tổ mình](07-menu-to-truong.png)

## UF1b — Phiên làm việc

**08-doi-mat-khau.png** — Đổi mật khẩu của chính mình (Cài đặt → Tài khoản)

![Đổi mật khẩu của chính mình (Cài đặt → Tài khoản)](08-doi-mat-khau.png)

**09-bi-khoa-giua-phien.png** — Bị khoá giữa phiên → tự đăng xuất; đăng nhập lại bị từ chối

![Bị khoá giữa phiên → tự đăng xuất; đăng nhập lại bị từ chối](09-bi-khoa-giua-phien.png)

## UF2 — Lập kế hoạch, bóc tách vật tư, duyệt

**10-ke-hoach-danh-sach.png** — Danh sách kế hoạch sản xuất (Quản đốc)

![Danh sách kế hoạch sản xuất (Quản đốc)](10-ke-hoach-danh-sach.png)

**11-boc-tach-nvl.png** — Bóc tách 60 lưng ghế 135 tới NVL gốc — trừ phần kế hoạch khác đã giữ chỗ, đỏ = cần mua

![Bóc tách 60 lưng ghế 135 tới NVL gốc — trừ phần kế hoạch khác đã giữ chỗ, đỏ = cần mua](11-boc-tach-nvl.png)

**12-boc-tach-cap-1.png** — Cùng kế hoạch, chỉ bóc cấp 1 — phôi composite là mục cần làm thêm

![Cùng kế hoạch, chỉ bóc cấp 1 — phôi composite là mục cần làm thêm](12-boc-tach-cap-1.png)

**13-ke-hoach-cho-duyet.png** — Lưu kế hoạch → trạng thái Chờ duyệt

![Lưu kế hoạch → trạng thái Chờ duyệt](13-ke-hoach-cho-duyet.png)

**14-ke-hoach-da-duyet.png** — Quản trị duyệt KHSX-001 — vật tư của kế hoạch chuyển sang "đã cam kết"

![Quản trị duyệt KHSX-001 — vật tư của kế hoạch chuyển sang "đã cam kết"](14-ke-hoach-da-duyet.png)

## UF3 — Phát lệnh, báo tiến độ, QC nghiệm thu

**15-phat-lenh.png** — Phát lệnh từ kế hoạch KHSX-001 — sản phẩm lấy nguyên từ kế hoạch

![Phát lệnh từ kế hoạch KHSX-001 — sản phẩm lấy nguyên từ kế hoạch](15-phat-lenh.png)

**16-bao-tien-do.png** — Quản đốc ghi số tổ đã làm đủ

![Quản đốc ghi số tổ đã làm đủ](16-bao-tien-do.png)

**17-lenh-cho-qc.png** — Làm đủ số → lệnh sang Chờ QC (không tự Hoàn thành)

![Làm đủ số → lệnh sang Chờ QC (không tự Hoàn thành)](17-lenh-cho-qc.png)

**18-qc-dau-ra.png** — Phiếu QC đầu ra gắn lệnh LS-0001: đạt 58, huỷ 2

![Phiếu QC đầu ra gắn lệnh LS-0001: đạt 58, huỷ 2](18-qc-dau-ra.png)

**19-qc-danh-sach.png** — Danh sách phiếu kiểm định

![Danh sách phiếu kiểm định](19-qc-danh-sach.png)

**20-lenh-hoan-thanh.png** — QC kết luận hết số đã làm → lệnh tự Hoàn thành, ghi rõ đạt / huỷ

![QC kết luận hết số đã làm → lệnh tự Hoàn thành, ghi rõ đạt / huỷ](20-lenh-hoan-thanh.png)

## Bổ sung — Quản trị và danh mục

**21-tai-khoan.png** — Danh sách tài khoản (Quản trị)

![Danh sách tài khoản (Quản trị)](21-tai-khoan.png)

**22-tai-khoan-sua.png** — Sửa tài khoản / đặt lại mật khẩu

![Sửa tài khoản / đặt lại mật khẩu](22-tai-khoan-sua.png)

**23-hang-hoa.png** — Danh mục hàng hoá

![Danh mục hàng hoá](23-hang-hoa.png)

**24-bom-da-cap.png** — Định mức BOM nhiều cấp — lưng ghế 90 → phôi composite → NVL

![Định mức BOM nhiều cấp — lưng ghế 90 → phôi composite → NVL](24-bom-da-cap.png)

**25-thong-tin-he-thong.png** — Cài đặt → Thông tin hệ thống

![Cài đặt → Thông tin hệ thống](25-thong-tin-he-thong.png)

**26-danh-muc-thu-kho.png** — Thủ kho quản lý đối tác — không có tab Tổ, không có nút xoá

![Thủ kho quản lý đối tác — không có tab Tổ, không có nút xoá](26-danh-muc-thu-kho.png)

## Bổ sung — Phiếu đề nghị và kho

**27-phieu-de-nghi-form.png** — Tổ trưởng lập phiếu đề nghị — bộ phận khoá theo tổ của mình

![Tổ trưởng lập phiếu đề nghị — bộ phận khoá theo tổ của mình](27-phieu-de-nghi-form.png)

**28-phieu-de-nghi-to-truong.png** — Tổ trưởng chỉ thấy phiếu của tổ mình

![Tổ trưởng chỉ thấy phiếu của tổ mình](28-phieu-de-nghi-to-truong.png)

**29-phieu-de-nghi-chi-tiet.png** — Thủ kho mở PDNX-0001 — ghi thực xuất rồi duyệt

![Thủ kho mở PDNX-0001 — ghi thực xuất rồi duyệt](29-phieu-de-nghi-chi-tiet.png)

**30-phieu-de-nghi-hoan-tat.png** — Hoàn tất → trừ kho trong một giao dịch, sinh phiếu kho

![Hoàn tất → trừ kho trong một giao dịch, sinh phiếu kho](30-phieu-de-nghi-hoan-tat.png)

**31-phieu-de-nghi-in-a4.png** — Bản in A4 của PDNX-0001

![Bản in A4 của PDNX-0001](31-phieu-de-nghi-in-a4.png)

**32-ton-kho.png** — Tồn kho hiện tại — số lượng, giá vốn bình quân, giá trị tồn

![Tồn kho hiện tại — số lượng, giá vốn bình quân, giá trị tồn](32-ton-kho.png)

**33-the-kho.png** — Thẻ kho Mouse 8ly — tồn trước / sau từng giao dịch

![Thẻ kho Mouse 8ly — tồn trước / sau từng giao dịch](33-the-kho.png)

**34-bao-cao-nxt.png** — Báo cáo nhập – xuất – tồn theo kỳ

![Báo cáo nhập – xuất – tồn theo kỳ](34-bao-cao-nxt.png)

**35-phieu-kho.png** — Danh sách phiếu nhập – xuất kho (gồm phiếu sinh từ phiếu đề nghị)

![Danh sách phiếu nhập – xuất kho (gồm phiếu sinh từ phiếu đề nghị)](35-phieu-kho.png)

## Bổ sung — Trang chủ và tiến độ tổ

**36-trang-chu.png** — Trang chủ sau các luồng — KPI kế hoạch, tỷ lệ đạt QC, cảnh báo kho

![Trang chủ sau các luồng — KPI kế hoạch, tỷ lệ đạt QC, cảnh báo kho](36-trang-chu.png)

**37-tien-do-to.png** — Tổ trưởng xem tiến độ lệnh và phiếu của tổ mình

![Tổ trưởng xem tiến độ lệnh và phiếu của tổ mình](37-tien-do-to.png)

## Bổ sung — Sửa / xoá chứng từ

**38-qc-luu-nhap.png** — Lưu nháp QC-002 (Chờ kiểm tra) — chưa cộng vào lệnh / kho, có nút Sửa và Xoá

![Lưu nháp QC-002 (Chờ kiểm tra) — chưa cộng vào lệnh / kho, có nút Sửa và Xoá](38-qc-luu-nhap.png)

**39-qc-sua-nhap.png** — Sửa phiếu nháp QC-002 rồi kết luận

![Sửa phiếu nháp QC-002 rồi kết luận](39-qc-sua-nhap.png)

**40-qc-da-ket-luan.png** — Phiếu đã kết luận — không còn nút Xoá (chỉ phiếu nháp xoá được)

![Phiếu đã kết luận — không còn nút Xoá (chỉ phiếu nháp xoá được)](40-qc-da-ket-luan.png)

**41-phieu-de-nghi-xoa.png** — Người lập mở PDNX-0002 còn Chờ duyệt — có nút Xoá

![Người lập mở PDNX-0002 còn Chờ duyệt — có nút Xoá](41-phieu-de-nghi-xoa.png)

**42-phieu-de-nghi-da-xoa.png** — Đã xoá PDNX-0002 — chưa duyệt nên chưa động kho

![Đã xoá PDNX-0002 — chưa duyệt nên chưa động kho](42-phieu-de-nghi-da-xoa.png)

**43-sua-lenh.png** — Sửa lệnh độc lập LS-0002 khi còn Chưa thực hiện — đổi hạn và số lượng

![Sửa lệnh độc lập LS-0002 khi còn Chưa thực hiện — đổi hạn và số lượng](43-sua-lenh.png)

**44-huy-phieu-kho.png** — Quản trị mở PN-0001 (nhập sai giá 52.000) — nút Huỷ phiếu

![Quản trị mở PN-0001 (nhập sai giá 52.000) — nút Huỷ phiếu](44-huy-phieu-kho.png)

**45-huy-phieu-kho-ds.png** — Phiếu gốc ghi "Đã huỷ → PX-…", phiếu xuất đảo ghi "Đảo của PN-…" — sổ không xoá dòng nào

![Phiếu gốc ghi "Đã huỷ → PX-…", phiếu xuất đảo ghi "Đảo của PN-…" — sổ không xoá dòng nào](45-huy-phieu-kho-ds.png)

**46-huy-phieu-the-kho.png** — Thẻ kho simili vàng: nhập 20 × 52.000 rồi xuất đảo đúng 20 × 52.000 — tồn và giá trị về như cũ

![Thẻ kho simili vàng: nhập 20 × 52.000 rồi xuất đảo đúng 20 × 52.000 — tồn và giá trị về như cũ](46-huy-phieu-the-kho.png)
