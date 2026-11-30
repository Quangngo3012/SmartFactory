# Hướng dẫn cài đặt & chạy thử — SmartFactory (bản đồ án SQL Server)

> Dành cho hội đồng / người chấm dựng lại hệ thống trên một máy Windows mới.
> Làm lần lượt từ mục 1 đến mục 6, khoảng 20–30 phút (chưa tính thời gian tải SQL Server).
> Mọi lệnh `npm` chạy trong **PowerShell**, tại thư mục ghi ở đầu mỗi khối lệnh.

---

## 1. Yêu cầu

| Thành phần | Phiên bản | Ghi chú |
|---|---|---|
| Windows | 10 / 11 | Các script CSDL viết bằng PowerShell 5.1 có sẵn trong Windows |
| Node.js | ≥ 20 (đã chạy trên 24.15) | Kèm `npm` |
| SQL Server | 2019 Express trở lên, tên instance **`SQLEXPRESS`** | Bản 2019 gốc (15.0.2000.5) vẫn chạy được; nên cài Cumulative Update mới nhất |
| Quyền | Tài khoản Windows đang đăng nhập là **sysadmin** của `.\SQLEXPRESS` | Người cài SQL Server Express mặc định đã có quyền này |

**Không cần** `sqlcmd`, ODBC Driver hay SQL Server Management Studio (SSMS): mọi file `.sql` được chạy bằng
`DATN/sql/chay-sql.ps1` (dùng thư viện SqlClient có sẵn trong Windows).

## 2. Cấu hình SQL Server (làm một lần)

Backend (Sequelize + driver `tedious`) kết nối qua **TCP cổng 1433** bằng **login SQL** — nên cần bật hai thứ mà bản Express mặc định tắt.

### 2.1. Bật TCP/IP, cổng tĩnh 1433

1. Mở **SQL Server Configuration Manager** → *SQL Server Network Configuration* → *Protocols for SQLEXPRESS*.
2. Chuột phải **TCP/IP** → *Enable*.
3. Mở TCP/IP → tab *IP Addresses* → kéo xuống **IPAll**: *TCP Dynamic Ports* để **trống**, *TCP Port* = **1433**.
4. *SQL Server Services* → chuột phải **SQL Server (SQLEXPRESS)** → *Restart*.

### 2.2. Bật chế độ đăng nhập hỗn hợp (Windows + SQL Server)

- Có SSMS: chuột phải tên máy chủ → *Properties* → *Security* → chọn **SQL Server and Windows Authentication mode** → OK → khởi động lại dịch vụ như bước 2.1.4.
- Không có SSMS: mở **PowerShell bằng quyền Administrator**, chạy (SQL Server 2019 là `MSSQL15`, 2022 là `MSSQL16`):

```powershell
$k = 'HKLM:\SOFTWARE\Microsoft\Microsoft SQL Server\MSSQL15.SQLEXPRESS\MSSQLServer'
Set-ItemProperty $k LoginMode 2                                   # 2 = hỗn hợp
Set-ItemProperty "$k\SuperSocketNetLib\Tcp" Enabled 1             # bật TCP/IP (thay cho mục 2.1)
Set-ItemProperty "$k\SuperSocketNetLib\Tcp\IPAll" TcpPort '1433'
Set-ItemProperty "$k\SuperSocketNetLib\Tcp\IPAll" TcpDynamicPorts ''
Restart-Service 'MSSQL$SQLEXPRESS' -Force
```

**Kiểm tra:** `Test-NetConnection localhost -Port 1433` → `TcpTestSucceeded : True`.

## 3. Cài thư viện

```powershell
cd <thư mục dự án>\backend
npm install
cd ..\frontend
npm install
```

## 4. Tạo CSDL

```powershell
cd <thư mục dự án>\backend
npm run db:login     # tạo backend/.env, login SQL smartfactory_app (mật khẩu + JWT_SECRET sinh ngẫu nhiên, không in ra màn hình)
npm run db:demo      # tạo CSDL SmartFactory: schema.sql → bom_mrp.sql → sample_data.sql, cấp quyền cho smartfactory_app
```

- `db:login` chạy lại được nhiều lần: đã có mật khẩu trong `.env` thì giữ nguyên, chỉ đồng bộ lại login và quyền.
- Login `smartfactory_app` chỉ có quyền **đọc + ghi dữ liệu + gọi hàm / thủ tục** — không tạo / sửa / xoá bảng được (M1 mục 2).
- ⚠️ `db:demo` **xoá và tạo lại** CSDL `SmartFactory` — dùng cả khi muốn đưa dữ liệu demo về ban đầu sau buổi thử.

Kết quả mong đợi ở cuối `db:demo`: dòng `== Đã cấp quyền đọc/ghi/EXECUTE trên SmartFactory cho login smartfactory_app` và `== Xong`.

**Dữ liệu thật của xưởng (chỉ trên máy SV — máy có app thật Xưởng GT):** thay dữ liệu mẫu bằng danh mục, BOM, tồn kho thật (828 mã, 160 BOM, 480 mã còn tồn).

Cần sẵn bản trích `DATN/chuyen-du-lieu/snapshot/mongo.json` (không lên git; script trích đã gỡ khỏi repo — M8 mục 8).

```powershell
cd backend; npm run db:demo:that            # sinh SQL từ snapshot → xoá + tạo lại SmartFactory → tự đối chiếu → dựng chứng từ demo qua API
node ../DATN/chuyen-du-lieu/doi-chieu.mjs   # so bóc tách mọi thành phẩm + tồn từng mã với dữ liệu Mongo gốc — mong đợi "lệch 0"
```
Quy tắc chuyển và kết quả: M8 mục 8. Muốn quay về dữ liệu mẫu: `npm run db:demo`.

## 5. Chạy kiểm thử (khuyến nghị — kiểm tra máy đã cài đúng)

```powershell
cd <thư mục dự án>\backend
npm test               # tạo CSDL SmartFactory_Test rồi chạy toàn bộ ca kiểm thử API → cuối báo "ℹ fail 0"
npm run db:kiemthu     # ràng buộc CSDL + thuật toán bóc tách (test_schema.sql) → "đạt 52/52 ca"
```

Hai lệnh sinh tài liệu kiểm thử cho báo cáo (không bắt buộc):

| Lệnh | Sinh ra | Thời gian |
|---|---|---|
| `npm run test:baocao` | `DATN/M8-bang-ca-kiem-thu.md` — bảng ca kiểm thử theo từng AC + ràng buộc CSDL | ~1 phút |
| `npm run test:hieunang` | `DATN/M8-do-hieu-nang.md` — đo hiệu năng trên CSDL riêng `SmartFactory_HieuNang_Test` cỡ dữ liệu thật | vài phút |
| *(máy đã cài bản trước 04/11)* `powershell -File ../DATN/sql/chay-sql.ps1 -CSDL SmartFactory nang-cap-v7.sql` | Nâng CSDL demo đang dùng lên schema v7 (phiếu đảo) **không mất dữ liệu**; cài mới bằng `db:demo` thì không cần | vài giây |
| `npm run chup:anh` | `DATN/anh-giao-dien/` — đi lại 4 luồng B4, 37 ảnh + `README.md` (cần Microsoft Edge — có sẵn trên Windows 10/11; dùng cổng 5098, 5176, 9233) | ~2 phút |

Kiểm thử **không bao giờ** chạy trên CSDL chính: `config/db.js` từ chối mọi tên CSDL không kết thúc bằng `_Test`.

## 6. Chạy hệ thống

### 6.1. Chế độ phát triển (2 cửa sổ PowerShell)

```powershell
cd <thư mục dự án>\backend
npm run dev            # API ở http://localhost:5002 — log in dòng "Backend QLSX (SQL Server) chạy ở cổng 5002 — CSDL SmartFactory ..."
```

```powershell
cd <thư mục dự án>\frontend
npm run dev            # giao diện ở http://localhost:5175
```

### 6.2. Chạy bản build (gần với triển khai thật)

1. Trong `backend/.env` đổi `NODE_ENV=production` (ẩn chi tiết lỗi kỹ thuật khỏi người dùng), rồi `npm start` trong `backend`.
2. Trong `frontend`: `npm run build` (ra thư mục `dist/`) rồi `npm run preview` → http://localhost:5175.

Địa chỉ API mà giao diện gọi tới lấy từ `frontend/.env` (`VITE_API_URL`, mẫu ở `frontend/.env.example`). Không có biến này
thì chạy dev mặc định gọi `http://localhost:5002`, còn bản build gọi cùng nguồn `/api/...` (dùng khi backend phục vụ luôn giao
diện — bản Docker, mục 6.4). Đổi cổng frontend thì phải sửa thêm `CORS_ORIGINS` trong `backend/.env` cho khớp.

### 6.3. Tài khoản demo

Mật khẩu chung của 5 tài khoản ghi ở phần chú thích đầu file `DATN/sql/sample_data.sql`.

| Email | Vai trò | Thấy gì sau khi đăng nhập |
|---|---|---|
| `admin@demo.local` | Quản trị (`ADMIN`) | Toàn bộ menu, gồm Người dùng, Danh mục, Cài đặt |
| `quandoc@demo.local` | Quản đốc (`QUAN_DOC`) | BOM, Kế hoạch – Lệnh SX, Phiếu đề nghị, Tiến độ tổ |
| `thukho@demo.local` | Thủ kho (`THU_KHO`) | Kho (phiếu nhập / xuất), duyệt – hoàn tất phiếu đề nghị, tồn kho |
| `qc@demo.local` | QA/QC (`QA_QC`) | Kiểm tra chất lượng, xem lệnh SX, tồn kho |
| `totruong@demo.local` | Tổ trưởng *Tổ May bọc* (`TO_TRUONG`) | Chỉ *Tiến độ tổ* + *Phiếu đề nghị* của tổ mình |

Triển khai thật: Quản trị đổi mật khẩu từng tài khoản ngay sau lần đăng nhập đầu (*Người dùng → Sửa*).

### 6.4. Triển khai lên máy chủ (Docker / Dokploy)

[`Dockerfile`](../Dockerfile) ở gốc repo build một image gồm giao diện + API; SQL Server chạy ở container riêng.
Bước tạo CSDL trên Linux dùng `backend/scripts/khoi-tao-csdl.js` (thay cho các script PowerShell ở mục 4).
Các bước chi tiết: [TRIEN-KHAI-DOKPLOY.md](TRIEN-KHAI-DOKPLOY.md).

## 7. Sự cố thường gặp

| Hiện tượng | Nguyên nhân | Cách xử lý |
|---|---|---|
| Backend báo `ConnectionError ... ECONNREFUSED 127.0.0.1:1433` | Chưa bật TCP/IP hoặc chưa khởi động lại dịch vụ | Làm lại mục 2.1, kiểm tra bằng `Test-NetConnection` |
| `Login failed for user 'smartfactory_app'` | Chưa bật đăng nhập hỗn hợp, hoặc mật khẩu trong `.env` bị sửa tay | Mục 2.2; rồi chạy lại `npm run db:login` (đồng bộ mật khẩu) |
| `npm run db:...` báo không mở được kết nối tới `.\SQLEXPRESS` | Tài khoản Windows không phải sysadmin, hoặc instance khác tên | Chạy PowerShell bằng tài khoản đã cài SQL Server; instance khác tên thì thêm `-May <tên>` khi gọi `chay-sql.ps1` |
| `Từ chối xoá 'SmartFactory'...` | `chay-sql.ps1 -TaoLai` không tự xoá CSDL không phải `*_Test` | Dùng `npm run db:demo` (đã kèm `-ChacChan`) |
| Giao diện báo lỗi mạng / CORS | Frontend không chạy ở cổng 5175, hoặc backend chưa chạy | Kiểm tra cổng 5175 / 5002, `CORS_ORIGINS` trong `backend/.env` |
| `Port 5175 is already in use` | Cổng đang bị chương trình khác dùng (`strictPort`) | Tắt chương trình đó, hoặc đổi cổng ở `vite.config.js` + `CORS_ORIGINS` |
| Vừa đăng nhập đã bị đá ra trang đăng nhập | `JWT_SECRET` vừa đổi → phiên cũ hết hiệu lực | Đăng nhập lại (hành vi đúng — US-CH-01 AC5) |
| Tiếng Việt trong bảng kết quả `chay-sql.ps1` bị lỗi font | Cửa sổ console dùng font không có dấu | Dùng Windows Terminal; kết quả trong CSDL vẫn đúng |

## 8. Cấu trúc thư mục bàn giao

```
SmartFactory/
├── backend/            Node.js + Express 5 + Sequelize (cổng 5002)
│   ├── tests/          ca kiểm thử API (node:test + supertest), tests/hieuNang/ đo hiệu năng
│   └── .env.example    mẫu cấu hình — .env thật do "npm run db:login" sinh, không đưa lên Git
├── frontend/           React 19 + Vite (cổng 5175)
└── DATN/               hồ sơ đồ án
    ├── sql/            schema.sql · bom_mrp.sql · sample_data.sql · test_schema.sql · chay-sql.ps1 · tao-login.ps1
    ├── kiem-thu/       công cụ sinh bảng ca kiểm thử + kết quả JSON của lần chạy gần nhất
    ├── B1…B5, SRS.md   phân tích 6 bước
    └── M0…M9           thiết kế và từng module
```
